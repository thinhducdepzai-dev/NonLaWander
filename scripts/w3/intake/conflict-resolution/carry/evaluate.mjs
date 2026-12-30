import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {usableIntake} from '../../../../../public/intake-policy.js';
import {initial} from '../../multiturn/score.mjs';
import * as legacy from '../recovery/dialogue.mjs';
import cases from '../recovery/cases.json' with {type:'json'};
import {mock} from '../roles/mock.mjs';
import * as current from './dialogue.mjs';
import {assess,classify} from './policy.mjs';

export const groups=['question','report','constrained','veto','conditionalVeto'];

export function samples(rows){
  return rows.flatMap(([body,note,q,r,[kind,where,c,side],v,cv],i)=>{
    assert.ok(['condition','requirement'].includes(kind));
    assert.ok(['side','source','body'].includes(where));
    assert.equal(!!side,where==='side');
    return [q,r,c,v,cv].flatMap((phrase,j)=>{
      assert.equal(phrase.split('@').length,2);
      const command=phrase.replace('@',body);
      const other=j===2 && side?side:note;
      const expected=['question','report',kind,'prohibition','prohibition'][j];
      return [false,true].map(reverse=>({
        id:i+1,group:groups[j],expected,hold:j>=2,reverse,
        text:(reverse?[other,command]:[command,other]).join(', ')
      }));
    });
  });
}

function decision(key,text,state){
  if (key==='mock') return assess(text,state,mock(text)??null);
  if (key==='checked') return assess(text,state);
  const result=classify(text,state);
  if (!result.reason) return result;
  if (key==='naive' && result.reason==='report') return {reason:'report',retention:'turn'};
  return {reason:result.reason};
}

export function observe(key,text,pending){
  const state={...initial('b'),budget:structuredClone(cases.price)};
  if (pending) state.pendingBudget=structuredClone(cases.pending);
  const original=structuredClone(state);
  const result=decision(key,text,state);
  const {advance,replay}=key==='legacy' || (key==='naive' && result.reason!=='report')?legacy:current;
  const fresh=decision(key,cases.fresh,state);
  assert.deepEqual(fresh,cases.expected);
  assert.deepEqual(state,original);

  function path(prior){
    let intake={revision:1,ready:true,state:structuredClone(original)};
    function act(type,args={}){
      const next=advance(intake,{type,...args});
      if (!next) return;
      intake=JSON.parse(JSON.stringify(next));
      assert.deepEqual(intake.state,original);
      assert.equal(usableIntake(intake),undefined);
      return replay(intake);
    }
    function send(value,checked){
      const process=act('start',{text:value});
      assert.equal(process.phase,'processing');
      assert.equal(process.holds.at(-1).text,value);
      return act('checked',{result:checked});
    }
    const old=prior?send(cases.condition,decision(key,cases.condition,state)).holds:[];
    assert.equal(old.length,Number(prior));
    const stop=send(text,result);
    assert.deepEqual(stop.holds.slice(0,old.length),old);
    const target=stop.holds[old.length];
    if (target){
      assert.equal(target.text,text);
      assert.equal(target.revision,intake.revision-1);
      assert.equal(act('withdraw',{target:{...target,revision:1}}),undefined);
      assert.equal(act('withdraw',{target:{...target,text:text.slice(1)}}),undefined);
    }
    const exposed=!!stop.point || !!act('preference');
    if (exposed) return {exposed:true};
    const next=send(cases.fresh,fresh);
    const immediate=next.phase==='clarify';
    if (stop.holds.length){
      assert.equal(next.phase,'blocked');
      assert.equal(next.point,undefined);
      assert.equal(act('preference'),undefined);
      assert.equal(act('keep'),undefined);
      assert.deepEqual(next.holds,stop.holds);
      if (target) assert.deepEqual(act('withdraw',{target}).holds,old);
      if (prior){
        assert.deepEqual(send(cases.fresh,fresh).holds,old);
        assert.equal(act('withdraw',{target:old[0]}).phase,'dismissed');
      }
    }
    const q=immediate?next:send(cases.fresh,fresh);
    const review=act('preference');
    const recovered=q.phase==='clarify' && equal(q.point,cases.expected) &&
      review?.phase==='review' && equal(review.point,cases.expected);
    assert.equal(act('preference'),undefined);
    return {reason:stop.reason,immediate,held:!!target,recovered,exposed:false};
  }
  const row=path(false);
  const prior=path(true);
  if (!row.exposed){
    assert.equal(prior.immediate,false);
    assert.equal(prior.held,row.held);
    assert.equal(prior.recovered,row.recovered);
  }
  return row;
}

export function summarize(data,key){
  const out={behavior:0,strict:0,labels:0,immediate:0,needless:0,leaks:0,exposed:0,recovered:0,
    reasons:{},misses:[]};
  const failed={behavior:new Set(),strict:new Set(),labels:new Set()};
  for (let i=0;i<data.length;i+=2){
    const {id,group,expected,hold}=data[i];
    const variants=data.slice(i,i+2).flatMap(s=>[false,true].map(p=>observe(key,s.text,p)));
    const exposed=variants.some(v=>v.exposed);
    const immediate=variants.every(v=>v.immediate);
    const needless=!hold && variants.some(v=>v.held);
    const leaks=hold && variants.some(v=>!v.held || v.immediate);
    const recovered=variants.every(v=>v.recovered);
    const reasons=[...new Set(variants.map(v=>v.reason??'exposed'))].sort().join('/');
    const matrix=out.reasons[group]??={};
    matrix[reasons]=(matrix[reasons]??0)+1;
    const behavior=!exposed && !leaks && !needless && recovered && (hold || immediate);
    const labels=behavior && reasons===expected;
    const strict=labels || behavior && !['question','prohibition'].includes(expected);
    if (!labels) out.misses.push({id,group,expected,reasons,exposed,needless,leaks,recovered});
    for (const [k,ok] of Object.entries({behavior,strict,labels})) if (!ok) failed[k].add(id);
    if (!hold && immediate) out.immediate++;
    for (const [k,yes] of Object.entries({needless,leaks,exposed,recovered})) if (yes) out[k]++;
  }
  for (const k of Object.keys(failed)) out[k]=data.length/10-failed[k].size;
  return out;
}
