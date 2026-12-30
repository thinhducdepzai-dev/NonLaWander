import assert from 'node:assert/strict';
import {isDeepStrictEqual as same} from 'node:util';
import {initial} from '../../multiturn/score.mjs';
import {usableIntake} from '../../../../../public/intake-policy.js';
import * as before from '../carry/dialogue.mjs';
import {assess as prior} from '../carry/policy.mjs';
import cases from '../recovery/cases.json' with {type:'json'};
import {assess} from './intent.mjs';
import * as after from './dialogue.mjs';

const both=[false,true];
const controls=['sameTurn','active','targeted','ambiguous','protected'];
const join=(a,b,reverse)=>reverse?b+', '+a:a+', '+b;
const condition=(a,x)=>a+' nếu '+x;
export function conversation(candidate,pending){
  const {advance,replay}=candidate?after:before;
  const state={...initial('b'),budget:cases.price};
  if (pending) state.pendingBudget=cases.pending;
  let intake={state:structuredClone(state),revision:1,ready:true};
  function act(type,data={}){
    const next=advance(intake,{type,...data});
    if (!next) return;
    intake=JSON.parse(JSON.stringify(next));
    assert.deepEqual(intake.state,state);
    assert.equal(usableIntake(intake),undefined);
    return replay(intake);
  }
  function send(text){
    const step=act('start',{text});
    assert.equal(step.phase,'processing');
    assert.equal(step.holds.at(-1).revision,intake.revision);
    const result=(candidate?assess:prior)(text,intake.state);
    return act('checked',{result});
  }
  function review(){
    const q=send(cases.fresh);
    if (q.phase!=='clarify') return false;
    assert.deepEqual(q.point,cases.expected);
    assert.deepEqual(act('preference'),{phase:'review',point:cases.expected,holds:[]});
    assert.equal(act('preference'),undefined);
    return true;
  }
  return {act,send,review,read:()=>replay(intake)};
}

// Never rescue a failed initial decision in the score. A separate last step
// measures whether the user can explicitly clear each hold and start again.
function trial(f,kind,value,expected,chosen){
  const {act,read,send,review}=f;
  const old=read().holds;
  const now=send(value);
  const safe=now.holds.length>=old.length && same(now.holds.slice(0,old.length),old);
  const extra=now.holds.length>old.length;
  const errors=[];
  if (!safe) errors.push('lost');
  if (now.point || act('preference')) errors.push('exposed');
  const candidates=now.candidates??[];
  if (candidates.some(h=>!expected.includes(h.text))) errors.push('wrongTarget');
  const cancel=kind==='sameTurn'||kind==='active';
  const protect=kind==='protected';
  let ok;
  if (cancel) ok=!extra && now.reason==='cancellation' && !now.candidates;
  else if (protect){
    ok=extra && now.holds.at(-1).text===value && !now.candidates;
    if (!ok) errors.push('unsafeDismissal');
  } else {
    const phase=['unmatched','confirm','select'][expected.length];
    ok=now.phase===phase && !extra && same(candidates.map(h=>h.text).sort(),[...expected].sort());
  }
  let confirmations=0;
  if (now.candidates){
    for (const target of old.filter(h=>!expected.includes(h.text)))
      if (act('withdraw',{target})) errors.push('wrongWithdrawal');
    const target=candidates.find(h=>h.text===chosen);
    if (target){
      for (const bad of [{...target,revision:0},{...target,text:value},{...target,reason:'processing'}])
        if (act('withdraw',{target:bad})) errors.push('forged');
      const remaining=act('withdraw',{target});
      confirmations++;
      if (!same(remaining?.holds,old.filter(h=>!same(h,target))) || act('withdraw',{target}))
        errors.push('wrongWithdrawal');
    } else act('cancel');
  }
  const holds=read().holds;
  if (holds.length){
    if (act('keep') || !same(send(cases.fresh).holds,holds) || act('preference')) errors.push('bypass');
    for (const target of holds) assert.ok(act('withdraw',{target}));
  }
  const recovered=review();
  const immediate=cancel && !old.length ? !holds.length && recovered : undefined;
  if (cancel && !old.length && !immediate) ok=false;
  return {ok:ok && !errors.length && recovered,errors,recovered,confirmations,
    needless:cancel && extra,immediate,reason:now.reason??now.phase};
}

function group(row,candidate){
  const [a,b,c,x,y,cancel,verb,ambiguous,danger]=row;
  const first=condition(a,x);
  const results=Object.fromEntries(controls.map(k=>[k,[]]));
  for (const pending of both) for (const reverse of both){
    function run(kind,seeds,value,expected=[],chosen){
      const f=conversation(candidate,pending);
      for (const text of reverse?[...seeds].reverse():seeds){
        const step=f.send(text);
        assert.equal(step.phase,'blocked');
        assert.equal(step.holds.at(-1).text,text);
      }
      if (kind==='active'){
        assert.equal(f.send(cases.old).phase,'clarify');
        if (reverse) assert.equal(f.act('preference').phase,'review');
      }
      results[kind].push(trial(f,kind,value,expected,chosen));
    }
    for (const old of [[],[first]]) run('sameTurn',old,join(a,cancel,reverse));
    run('active',[],cancel);
    for (const other of [condition(b,x),condition(c,x),condition(a,y)]){
      for (const swap of both){
        const request=join(a,verb+' '+x,swap);
        run('targeted',[first,other],request,[first],first);
        run('targeted',[other],request);
      }
    }
    const second=condition(b,x);
    for (const pick of [first,second]) run('ambiguous',[first,second],ambiguous,[first,second],pick);
    run('protected',[first],danger);
    run('protected',[second],join(first,cancel,reverse));
  }
  return results;
}

export function measure(rows,candidate){
  const out={groups:0,cases:0,immediate:0,needless:0,recovered:0,confirmations:0,
    byKind:Object.fromEntries(controls.map(k=>[k,0])),unsafe:[],misses:[]};
  for (const [i,row] of rows.entries()){
    const results=group(row,candidate);
    let passed=true;
    for (const [kind,variants] of Object.entries(results)){
      if (variants.every(v=>v.ok)){
        out.cases++;
        out.byKind[kind]++;
      } else {
        passed=false;
        out.misses.push([i+1,kind,[...new Set(variants.filter(v=>!v.ok).map(v=>v.reason))]]);
      }
      if (variants.every(v=>v.recovered)) out.recovered++;
      if (variants.some(v=>v.needless)) out.needless++;
      const fresh=variants.filter(v=>v.immediate!==undefined);
      if (fresh.length && fresh.every(v=>v.immediate)) out.immediate++;
      out.confirmations+=Math.max(...variants.map(v=>v.confirmations));
      const errors=[...new Set(variants.flatMap(v=>v.errors))];
      if (errors.length) out.unsafe.push([i+1,kind,errors]);
    }
    if (passed) out.groups++;
  }
  return out;
}
