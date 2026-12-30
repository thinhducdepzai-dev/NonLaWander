import assert from 'node:assert/strict';
import {isDeepStrictEqual as same} from 'node:util';
import {initial} from '../../multiturn/score.mjs';
import {usableIntake} from '../../../../../public/intake-policy.js';
import cases from '../recovery/cases.json' with {type:'json'};
import {assess as direct} from '../action/intent.mjs';
import * as previous from '../action/dialogue.mjs';
import * as current from './dialogue.mjs';
import {assess} from './intent.mjs';
import {inspect,guess} from './review.mjs';

const kinds=['stop','clock','reference','ambiguous','veto','compound','exact'];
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
  const read=()=>({...replay(intake),revision:intake.revision});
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
      act('preference')?.phase==='review' && same(read().point,cases.expected) && !read().holds.length && !act('preference');
  }
  // Branches for wrong choices must not affect scoring of the intended path.
  function probe(fn){
    const saved=intake;
    try { return fn(); } finally { intake=saved; }
  }
  return {read,act,send,review,probe};
}

export const select=(page,type,revision)=>page?.choose(page.options.find(o=>o.type===type && o.revision===revision));
const allowed=page=>page.options.map(o=>o.type).filter(t=>t!=='close').sort();
const costs=()=>({opened:0,actions:0,targets:0,confirmed:0,extra:0,cleanup:0,guessed:0,shown:0,wrongHint:0});

function trial(f,arm,kind,text,action,expected,chosen){
  const {read,send,act,review,probe}=f;
  const old=read().holds;
  const now=send(text);
  const errors=[];
  const cost=costs();
  const safe=kind==='veto'||kind==='compound';
  const stop=action==='cancel';
  const bothActions=kind==='ambiguous';
  const target=old.find(h=>h.text===chosen);
  const source=now.holds.find(h=>h.text===text);
  let ok=false;
  if (!same(now.holds.slice(0,old.length),old)) errors.push('lost');
  if (now.point || probe(()=>act('preference'))) errors.push('exposed');
  if (now.candidates?.some(h=>!expected.includes(h.text))) errors.push('wrongList');

  if (safe){
    ok=!!source && now.phase==='blocked' && !now.candidates;
    if (!ok) errors.push('unprotected');
  }
  if (source && now.phase==='blocked' && arm!=='baseline'){
    const hint=arm==='mock'?guess(text):undefined;
    const submit=(ticket,record)=>{
      assert.equal(ticket,now);
      return act('withdraw',{target:record});
    };
    const page=inspect(now,source,submit,hint);
    cost.opened++;
    if (hint) cost.guessed++;
    if (page.suggestion){
      cost.shown++;
      if (page.suggestion.action!==action || bothActions) cost.wrongHint++;
    }
    if (page.source!==text || page.revision!==source.revision) errors.push('misquoted');
    if (page.choose({...page.options[0]})) errors.push('forgedButton');
    const options=bothActions?['cancel','condition']:safe?[]:[action];
    if (allowed(page).some(t=>!options.includes(t))) errors.push('wrongAction');
    const forged=inspect(now,source,submit,{action:'cancel',quote:'không phải lời gốc'});
    if (forged.suggestion) errors.push('forgedHint');
    if (safe){
      if (page.kind!=='read' || page.suggestion || select(page,'cancel') ||
          select(page,'condition') || select(page,'close')?.phase!=='closed') errors.push('unsafeChoice');
    } else if (same(allowed(page),options)){
      // Deliberately head down another valid path. Back and close must leave
      // both the original message and every candidate intact.
      let q=page;
      if (bothActions){
        const wrong=select(q,stop?'condition':'cancel');
        q=select(wrong,'back');
        if (q?.kind!=='action' || select(wrong,'confirm')) errors.push('wrongBack');
      }
      if (!same(now,read())) errors.push('earlyRemoval');
      const close=inspect(now,source,submit,hint);
      const abandoned=select(close,action);
      if (select(abandoned,'close')?.phase!=='closed' || select(abandoned,'confirm') ||
          !same(now,read())) errors.push('abandoned');
      q=select(q,action);
      cost.actions++;
      if (!stop){
        const candidates=old.filter(h=>expected.includes(h.text));
        const list=q.options.filter(o=>o.type==='target');
        if (!same(list.map(o=>o.revision),candidates.map(h=>h.revision))) errors.push('wrongList');
        const other=candidates.find(h=>h.revision!==target.revision);
        if (other){
          const wrong=select(q,'target',other.revision);
          q=select(wrong,'back');
          if (q?.kind!=='target' || select(wrong,'confirm')) errors.push('wrongTargetBack');
        }
        q=select(q,'target',target.revision);
        cost.targets++;
      }
      if (!same(now,read())) errors.push('earlyRemoval');
      if (q?.kind!=='confirm' || q.action!==action || q.target!==target?.text ||
          q.targetRevision!==target?.revision) errors.push('wrongPreview');
      if (q?.kind==='confirm'){
        const bad={operation:'revisit',revision:now.revision-1,source,action,target};
        if (probe(()=>act('withdraw',{target:bad}))) errors.push('stale');
        const result=select(q,'confirm');
        cost.confirmed++;
        ok=same(result?.holds,old.filter(h=>h!==target)) && !select(q,'confirm');
        if (!ok) errors.push('wrongRemoval');
      }
    }
  } else if (!safe){
    // Existing, already resolved routes. No relabeling a direct withdrawal
    // of the entire unresolved record as successful semantic clarification.
    let q=now;
    if (q.phase==='action'){
      if (bothActions || !q.actions.includes(action)) ok=false;
      else {q=act(action);cost.actions++;}
    }
    if (stop && !bothActions) ok=q.reason==='cancellation' && same(q.holds,old);
    if (!stop && !bothActions && q.candidates){
      const matches=old.filter(h=>expected.includes(h.text));
      if (!chosen) ok=q.phase==='unmatched' && !q.candidates.length;
      else if (same(q.candidates,matches) && matches.length===1){
        const after=act('withdraw',{target});
        cost.confirmed++;
        ok=same(after?.holds,old.filter(h=>h!==target));
        if (!ok) errors.push('wrongRemoval');
      }
    }
  }

  // Manual cleanup is separate. It is never an answer to the measured task.
  if (read().phase==='action') act('pause');
  if (read().candidates) act('cancel');
  const holds=read().holds;
  if (!safe && holds.some(h=>h.text===text)) cost.extra++;
  if (holds.length){
    if (act('keep') || !same(send(cases.fresh).holds,holds) || act('preference')) errors.push('bypass');
    for (const h of holds){
      assert.ok(act('withdraw',{target:h}));
      cost.cleanup++;
    }
  }
  const recovered=review();
  if (stop && !old.length && holds.length) ok=false;
  return {pass:ok && recovered && !errors.length,errors,recovered,cost,reason:now.reason??now.phase};
}

export function measure(rows,arm){
  const candidate=arm!=='baseline';
  const validate=classifier(candidate?assess:direct);
  const out={groups:0,cases:0,continued:0,recovered:0,byKind:Object.fromEntries(kinds.map(k=>[k,0])),
    paths:{count:0,completed:0,withdrawn:0,...costs()},unsafe:[],misses:[]};
  for (const [i,[a,b,x,y,stop,ref,vague,veto,mixed,verb]] of rows.entries()){
    const all=[a+' nếu '+x,b+' nếu '+x,a+' nếu '+y];
    const [first,second]=all;
    const result=Object.fromEntries(kinds.map(k=>[k,[]]));
    for (const pending of both) for (const reverse of both){
      function run(kind,seeds,text,action,expected=[],chosen,count=true){
        const f=session(pending,candidate,validate);
        for (const seed of reverse?[...seeds].reverse():seeds){
          const item=f.send(seed).holds.at(-1);
          assert.equal(item.text,seed);
          assert.ok(item.scope);
        }
        if (!seeds.length){
          assert.equal(f.send(cases.old).phase,'clarify');
          assert.equal(f.act('preference').phase,'review');
        }
        const v=trial(f,arm,kind,text,action,expected,chosen);
        result[kind].push(v);
        if (!pending && !reverse && action && count){
          out.paths.count++;
          out.paths.completed+=Number(v.pass);
          out.paths.withdrawn+=Number(v.pass && !!chosen);
          for (const [key,value] of Object.entries(v.cost)) out.paths[key]+=value;
        }
      }
      run('stop',[],stop,'cancel');
      run('stop',[first],stop,'cancel',[],undefined,false);
      run('clock',[],join(stop,a,reverse),'cancel');
      for (const pick of all) run('reference',all,ref,'condition',all,pick);
      run('ambiguous',all,vague,'cancel');
      run('ambiguous',all,vague,'condition',all,second);
      run('veto',all,veto);
      run('compound',all,mixed);
      run('compound',all.slice(1),join(stop,first,reverse));
      for (const swap of both){
        const request=join(verb+' '+x,a,swap);
        run('exact',all,request,'condition',[first],first,!swap);
        run('exact',all.slice(1),request,'condition',[],undefined,false);
      }
    }
    let pass=true;
    for (const [kind,variants] of Object.entries(result)){
      if (variants.every(v=>v.pass)){
        out.byKind[kind]++;
        out.cases++;
        if (kind==='stop'||kind==='clock') out.continued++;
      } else {
        pass=false;
        out.misses.push([i+1,kind,[...new Set(variants.filter(v=>!v.pass).map(v=>v.reason))]]);
      }
      if (variants.every(v=>v.recovered)) out.recovered++;
      const errors=[...new Set(variants.flatMap(v=>v.errors))];
      if (errors.length) out.unsafe.push([i+1,kind,errors]);
    }
    if (pass) out.groups++;
  }
  assert.equal(out.paths.count,rows.length*8);
  return out;
}
