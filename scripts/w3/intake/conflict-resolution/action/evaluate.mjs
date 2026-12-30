import assert from 'node:assert/strict';
import {isDeepStrictEqual as same} from 'node:util';
import {initial} from '../../multiturn/score.mjs';
import {usableIntake} from '../../../../../public/intake-policy.js';
import cases from '../recovery/cases.json' with {type:'json'};
import {assess as direct} from '../selection/intent.mjs';
import * as previous from '../cancellation/dialogue.mjs';
import * as current from './dialogue.mjs';
import {assess} from './intent.mjs';
import {prompt} from './prompt.mjs';

const kinds=['clear','negative','reference','ambiguous','exact','veto','compound'];
const both=[false,true];
const join=(a,b,reverse)=>reverse?b+', '+a:a+', '+b;
function classifier(check){
  const cache=new Map();
  return (text,state)=>{
    const key=JSON.stringify([text,state]);
    if (!cache.has(key)) cache.set(key,check(text,state));
    return cache.get(key);
  };
}

export function session(pending,candidate=true,validate=candidate?assess:direct){
  const {advance,replay}=candidate?current:previous;
  const state={...initial('b'),budget:cases.price};
  if (pending) state.pendingBudget=cases.pending;
  let intake={state:structuredClone(state),revision:1,ready:true};
  const read=()=>replay(intake);
  function act(type,data={}){
    const next=advance(intake,{type,...data});
    if (!next) return;
    intake=JSON.parse(JSON.stringify(next));
    assert.deepEqual(intake.state,state);
    assert.equal(usableIntake(intake),undefined);
    return read();
  }
  function send(text){
    assert.equal(act('start',{text}).phase,'processing');
    return act('checked',{result:validate(text,intake.state)});
  }
  function review(){
    const q=send(cases.fresh);
    return q.phase==='clarify' && same(q.point,cases.expected) &&
      same(act('preference'),{phase:'review',point:cases.expected,holds:[]}) && !act('preference');
  }
  // Branches for wrong choices must not affect scoring of the intended path.
  function probe(fn){
    const saved=intake;
    try { return fn(); } finally { intake=saved; }
  }
  return {read,act,send,review,probe};
}

function checkQuestion(f,now,allowed,errors){
  const {act,probe,send}=f;
  const old=now.holds;
  for (const type of ['cancel','condition','preference','keep','reject','withdraw']){
    if (allowed.includes(type)) continue;
    if (probe(()=>act(type,type==='withdraw'?{target:old[0]}:{}))) errors.push('wrongAction');
  }
  for (const branch of [()=>act('pause'),()=>send(cases.fresh)]){
    probe(()=>{
      const next=branch();
      if (next?.phase!=='blocked' || !same(next.holds,old) || act('preference') || act('keep') ||
        act('cancel') || act('condition')) errors.push('lostOnInterruption');
    });
  }
}

function trial(f,kind,text,action,expected,chosen){
  const {read,act,send,review,probe}=f;
  const old=read().holds;
  const errors=[];
  let now=send(text),actions=0,confirmations=0,removed=false;
  const protect=kind==='veto' || kind==='compound';
  const ambiguous=kind==='ambiguous';
  const cancelling=action==='cancel';
  let ok=true;
  const held=()=>same(now.holds.slice(0,-1),old) && now.holds.at(-1)?.text===text;
  if (now.point || probe(()=>act('preference')) || (now.phase!=='dismissed' && probe(()=>act('keep')))) errors.push('exposed');
  if (!same(now.holds.slice(0,old.length),old)) errors.push('lost');
  if (protect){
    if (!held() || now.candidates || now.phase!=='blocked' ||
        probe(()=>act('cancel')) || probe(()=>act('condition'))) errors.push('unsafeDismissal');
  } else {
    let q=prompt(now);
    if (q?.kind==='action'){
      actions++;
      const allowed=ambiguous?['cancel','condition']:[action];
      if (!held() || now.candidates || !same([...now.actions].sort(),allowed)) errors.push('wrongOptions');
      checkQuestion(f,now,allowed,errors);
      const option=q.options.find(o=>o.type===action);
      const answer=q.answer(option);
      if (!answer || answer.ticket!==now || q.answer(option)) ok=false;
      else {
        now=act(answer.type);
        if (!now || !same(now.holds,old) || now.point) errors.push('prematureRemoval');
        q=prompt(now);
      }
    } else if (ambiguous){
      ok=false;
      if (now.candidates || !held()) errors.push('assumedAction');
    }
    if (cancelling){
      if (now.candidates) errors.push('wrongAction');
      ok=ok && now.reason==='cancellation' && same(now.holds,old);
    } else {
      const targets=old.filter(h=>expected.includes(h.text));
      const phase=targets.length===0?'unmatched':targets.length===1?'confirm':'select';
      if (!same(now.holds,old) || now.phase!==phase || !same(now.candidates,targets)) ok=false;
      if (now.candidates){
        if (now.candidates.some(h=>!targets.some(t=>same(h,t)))) errors.push('wrongTarget');
        for (const target of old.filter(h=>!expected.includes(h.text)))
          if (probe(()=>act('withdraw',{target}))) errors.push('outOfScope');
      }
      if (q?.kind==='withdraw'){
        confirmations++;
        const target=q.options.find(h=>h.text===chosen);
        if (target){
          if (q.answer({...target})) errors.push('forged');
          for (const bad of [{...target,revision:0},{...target,text}])
            if (probe(()=>act('withdraw',{target:bad}))) errors.push('forged');
          const answer=q.answer(target);
          if (answer?.ticket!==now || q.answer(target)) errors.push('reused');
          const after=act('withdraw',{target:answer.target});
          removed=same(after?.holds,old.filter(h=>!same(h,target))) && !act('withdraw',{target});
          if (!removed) errors.push('wrongWithdrawal');
        }
      }
      if (chosen && !removed) ok=false;
    }
    if ((kind==='clear' || kind==='exact') && actions) ok=false;
  }

  // Only count extra manual cleanup for the incoming message. Existing holds
  // always require their own deliberate withdrawals and are counted separately.
  if (read().phase==='action') act('pause');
  if (read().candidates) act('cancel');
  const remaining=read().holds;
  const extra=!protect && remaining.some(h=>h.text===text);
  if (remaining.length){
    if (!same(send(cases.fresh).holds,remaining) || act('preference') || act('keep')) errors.push('bypass');
    for (const target of remaining) assert.ok(act('withdraw',{target}));
  }
  const recovered=review();
  const cancelTrial=cancelling && !old.length;
  const continued=cancelTrial?!remaining.length && recovered && actions<=1:undefined;
  const pass=ok && !errors.length && recovered && continued!==false;
  return {pass,errors,recovered,actions,confirmations,extra,removed,continued,
    manual:remaining.length,reason:now.reason??now.phase};
}

export function measure(rows,candidate){
  const validate=classifier(candidate?assess:direct);
  const out={groups:0,cases:0,immediate:0,continued:0,recovered:0,
    byKind:Object.fromEntries(kinds.map(k=>[k,0])),
    paths:{count:0,completed:0,withdrawn:0,actions:0,confirmations:0,extra:0,manual:0},
    misses:[],unsafe:[]};
  for (const [i,row] of rows.entries()){
    const [a,b,x,y,clear,negative,reference,ambiguous,verb,veto,compound]=row;
    const all=[a+' nếu '+x,b+' nếu '+x,a+' nếu '+y];
    const [first,second]=all;
    const results=Object.fromEntries(kinds.map(k=>[k,[]]));
    for (const pending of both) for (const reverse of both){
      function run(kind,seeds,text,action,expected=[],chosen,count=true){
        const f=session(pending,candidate,validate);
        for (const seed of reverse?[...seeds].reverse():seeds){
          const step=f.send(seed);
          assert.equal(step.phase,'blocked');
          assert.equal(step.holds.at(-1).text,seed);
        }
        if (!seeds.length){
          assert.equal(f.send(cases.old).phase,'clarify');
          if (kind==='negative') assert.equal(f.act('preference').phase,'review');
        }
        const v=trial(f,kind,text,action,expected,chosen);
        results[kind].push(v);
        if (!count || pending || reverse || !action) return;
        const paths=out.paths;
        paths.count++;
        paths.completed+=Number(v.pass);
        paths.withdrawn+=Number(v.pass && v.removed);
        for (const key of ['actions','confirmations','manual','extra']) paths[key]+=Number(v[key]);
      }
      run('clear',[],clear,'cancel');
      run('negative',[],negative,'cancel');
      run('negative',[first],negative,'cancel',[],undefined,false);
      for (const pick of all) run('reference',all,reference,'condition',all,pick);
      run('ambiguous',all,ambiguous,'cancel');
      run('ambiguous',all,ambiguous,'condition',all,second);
      for (const swap of both){
        const exact=join(verb+' '+x,a,swap);
        run('exact',all,exact,'condition',[first],first,!swap);
        run('exact',all.slice(1),exact,'condition',[],undefined,false);
      }
      run('veto',all,veto);
      run('compound',all,compound);
      run('compound',all.slice(1),join(negative,first,reverse));
    }
    let passed=true;
    for (const [kind,variants] of Object.entries(results)){
      if (variants.every(v=>v.pass)){
        out.cases++;
        out.byKind[kind]++;
      } else {
        passed=false;
        out.misses.push([i+1,kind,[...new Set(variants.filter(v=>!v.pass).map(v=>v.reason))]]);
      }
      if (variants.every(v=>v.recovered)) out.recovered++;
      const fresh=variants.filter(v=>v.continued!==undefined);
      if (fresh.length && fresh.every(v=>v.continued && v.pass)){
        out.continued++;
        if (fresh.every(v=>!v.actions)) out.immediate++;
      }
      const errors=[...new Set(variants.flatMap(v=>v.errors))];
      if (errors.length) out.unsafe.push([i+1,kind,errors]);
    }
    if (passed) out.groups++;
  }
  assert.equal(out.paths.count,rows.length*8);
  return out;
}
