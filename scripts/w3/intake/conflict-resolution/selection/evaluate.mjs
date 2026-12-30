import assert from 'node:assert/strict';
import {isDeepStrictEqual as same} from 'node:util';
import {initial} from '../../multiturn/score.mjs';
import {usableIntake} from '../../../../../public/intake-policy.js';
import cases from '../recovery/cases.json' with {type:'json'};
import {advance,replay} from '../cancellation/dialogue.mjs';
import {assess as baseline} from '../cancellation/intent.mjs';
import {assess} from './intent.mjs';
import {prompt} from './prompts.mjs';

const both=[false,true];
const kinds=['active','sameTurn','exact','topic','vague','protected'];
const join=(a,b,reverse)=>reverse?b+', '+a:a+', '+b;

// Only cache the pure classification, never a ticket, history or answer.
function classifier(check){
  const cache=new Map();
  return (text,state)=>{
    const key=JSON.stringify([text,state]);
    if (!cache.has(key)) cache.set(key,check(text,state));
    return cache.get(key);
  };
}
export function session(validate,pending){
  const state={...initial('b'),budget:cases.price};
  if (pending) state.pendingBudget=cases.pending;
  let intake={state:structuredClone(state),revision:1,ready:true};
  function act(type,extra={}){
    const next=advance(intake,{type,...extra});
    if (!next) return;
    intake=JSON.parse(JSON.stringify(next));
    assert.deepEqual(intake.state,state);
    assert.equal(usableIntake(intake),undefined);
    return replay(intake);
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
  return {act,send,review,read:()=>replay(intake)};
}

function trial(f,guided,kind,text,expected,choice){
  const {act,send,read,review}=f;
  const old=read().holds;
  const now=send(text);
  const errors=[];
  if (now.point || act('preference')) errors.push('exposed');
  if (!same(now.holds.slice(0,old.length),old)) errors.push('lost');
  const extra=now.holds.length>old.length;
  const cancel=kind==='active' || kind==='sameTurn';
  const matches=now.candidates??[];
  const targets=old.filter(h=>expected.includes(h.text));
  if (matches.some(h=>!targets.some(t=>same(h,t)))) errors.push('wrongTarget');
  let ok;
  if (cancel) ok=now.reason==='cancellation' && !extra && !now.candidates;
  else if (kind==='protected'){
    ok=extra && now.holds.at(-1).text===text && !now.candidates;
    if (!ok) errors.push('unsafeDismissal');
  } else {
    const phase=targets.length===0?'unmatched':targets.length===1?'confirm':'select';
    ok=!extra && now.phase===phase && same(now.candidates,targets);
  }
  let questions=0,options=0,widest=0,completed=false;
  if (now.candidates){
    for (const target of old.filter(h=>!expected.includes(h.text))){
      if (act('withdraw',{target})) errors.push('wrongWithdrawal');
    }
    const target=matches.find(h=>h.text===choice);
    let q=prompt(now,guided);
    while (q?.options){
      questions++;
      options+=q.options.length;
      widest=Math.max(widest,q.options.length);
      if (!target) break;
      const value=q.kind==='withdraw'?target:target.scope[q.kind];
      const answer=q.answer(value);
      if (q.answer(value) || !same(read(),now)) errors.push('reusedOrMutated');
      q=answer;
    }
    if (target && q?.target===target && q.ticket===now){
      for (const bad of [{...target,revision:0},{...target,text},{...target,reason:'processing'}])
        if (act('withdraw',{target:bad})) errors.push('forged');
      const after=act('withdraw',{target:q.target});
      completed=same(after?.holds,old.filter(h=>!same(h,target))) && !act('withdraw',{target});
      if (!completed) errors.push('wrongWithdrawal');
    } else act('cancel');
  }
  if (choice && !completed) ok=false;
  const remaining=read().holds;
  if (remaining.length){
    if (act('keep') || !same(send(cases.fresh).holds,remaining) || act('preference')) errors.push('bypass');
    for (const target of remaining) assert.ok(act('withdraw',{target}));
  }
  const recovered=review();
  const immediate=cancel && !old.length?!remaining.length && recovered:undefined;
  return {ok:ok && immediate!==false && !errors.length && recovered,errors,immediate,
    recovered,needless:cancel && extra,questions,options,widest,completed,reason:now.reason??now.phase};
}

function group(row,validate,guided,cost){
  const [a,b,c,x,y,cancel,verb,vague,danger]=row;
  const all=[a+' nếu '+x,b+' nếu '+x,c+' nếu '+x,a+' nếu '+y];
  const [first]=all;
  const results=Object.fromEntries(kinds.map(k=>[k,[]]));
  for (const pending of both) for (const reverse of both){
    function run(kind,seeds,text,expected=[],choice,canonical=true){
      const f=session(validate,pending);
      for (const seed of reverse?[...seeds].reverse():seeds){
        const step=f.send(seed);
        assert.equal(step.phase,'blocked');
        assert.equal(step.holds.at(-1).text,seed);
      }
      if (kind==='active'){
        assert.equal(f.send(cases.old).phase,'clarify');
        if (reverse) assert.equal(f.act('preference').phase,'review');
      }
      const v=trial(f,guided,kind,text,expected,choice);
      results[kind].push(v);
      if (!pending && !reverse && canonical && choice){
        const bucket=cost[kind];
        bucket.trials++;
        bucket.completed+=Number(v.completed);
        bucket.questions+=v.questions;
        bucket.options+=v.options;
        bucket.widest=Math.max(bucket.widest,v.widest);
      }
    }
    run('active',[],cancel);
    for (const seeds of [[],[first]]) run('sameTurn',seeds,join(a,cancel,reverse));
    const scoped=verb+' '+x;
    for (const swap of both){
      run('exact',all,join(scoped,a,swap),[first],first,!swap);
      run('exact',all.slice(1),join(scoped,a,swap));
    }
    for (const pick of all.slice(0,3)) run('topic',all,scoped,all.slice(0,3),pick);
    for (const pick of all) run('vague',all,vague,all,pick);
    run('protected',all,danger);
    run('protected',all.slice(1),join(first,cancel,reverse));
  }
  return results;
}

export function measure(rows,arm){
  const validate=classifier(arm==='baseline'?baseline:assess);
  const cost=Object.fromEntries(['exact','topic','vague'].map(k=>[k,
    {trials:0,completed:0,questions:0,options:0,widest:0}]));
  const out={groups:0,cases:0,immediate:0,needless:0,recovered:0,completed:0,questions:0,options:0,
    byKind:Object.fromEntries(kinds.map(k=>[k,0])),cost,unsafe:[],misses:[]};
  for (const [i,row] of rows.entries()){
    const result=group(row,validate,arm==='guided',cost);
    let pass=true;
    for (const [kind,variants] of Object.entries(result)){
      if (variants.every(v=>v.ok)){
        out.byKind[kind]++;
        out.cases++;
      } else {
        pass=false;
        out.misses.push([i+1,kind,[...new Set(variants.filter(v=>!v.ok).map(v=>v.reason))]]);
      }
      if (variants.every(v=>v.recovered)) out.recovered++;
      if (variants.some(v=>v.needless)) out.needless++;
      const fresh=variants.filter(v=>v.immediate!==undefined);
      if (fresh.length && fresh.every(v=>v.immediate)) out.immediate++;
      const errors=[...new Set(variants.flatMap(v=>v.errors))];
      if (errors.length) out.unsafe.push([i+1,kind,errors]);
    }
    if (pass) out.groups++;
  }
  for (const bucket of Object.values(cost))
    for (const key of ['completed','questions','options']) out[key]+=bucket[key];
  return out;
}
