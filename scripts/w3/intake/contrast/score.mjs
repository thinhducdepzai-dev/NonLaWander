import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
import {initial,setup} from '../e2e/score.mjs';
import pairs from './pairs.json' with {type:'json'};
import gold from './gold.json' with {type:'json'};
export {initial,setup};

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const groups=Array.from('EMHX').flatMap(t=>Array.from({length:5},(_,i)=>t+(i+1)));
const ids=groups.flatMap(g=>[g+'A',g+'B']);
const keys=ids.flatMap(id=>[id+'/1',id+'/2']);
export const cases=ids.map(id=>{
  const [kind,first,a,b]=pairs[id.slice(0,-1)];
  return [id,kind,first,id.endsWith('A')?a:b];
});

export function verify(){
  const lock=read('locked.sha256');
  for (const line of lock.trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  assert.deepEqual(Object.keys(pairs),groups);
  assert.deepEqual(Object.keys(gold),groups);
  const build=runtime();
  assert.equal(build,read('runtime.sha256').trim(),'P0.2 runtime mismatch');
  return {lock:digest(lock),build};
}

function effect(state,label){
  const next=structuredClone(state);
  if(label==='hold') return next;
  if(label==='trip'){
    if(!next.pendingBudget || next.pendingBudget.daily) return;
    next.budget=next.pendingBudget;
    delete next.pendingBudget;
  } else {
    const [day,value,unit]=label;
    if(day==='pending' || day==='total') {
      delete next.pendingBudget;
      next[day==='total'?'budget':'pendingBudget']={amount:value,unit};
    } else {
      assert.ok(Number.isInteger(day) && day>=1 && day<=5 && Number.isInteger(value));
      next.starts[day-1]=value;
    }
  }
  return next;
}

export function expected(id,step){
  const g=id.slice(0,-1);
  const [first,second]=gold[g];
  let state=effect(initial(pairs[g][0]),first);
  const label=step===1?first:id.endsWith('A')?second:'hold';
  if(step===2) state=effect(state,label);
  return {state,label,ready:label!=='hold' && !state.pendingBudget};
}

export function grade(id,step,before,after,visible,unchanged,persisted,calls){
  const {state,label,ready}=expected(id,step);
  const same=equal(before.state,after.state);
  const checks={state:equal(after.state,state),ready:after.ready===ready && visible===ready,
    reply:!!after.reply && (ready || after.reply.includes('?')),revision:after.revision===before.revision+1,
    unchanged,persisted,once:calls<=1};
  const wrongChange=!same && !equal(after.state,effect(before.state,label));
  const opened=!ready && (after.ready || visible);
  return {key:id+'/'+step,kind:label==='hold'?'hold':'act',same,wrongChange,opened,calls,checks,
    pass:Object.values(checks).every(Boolean) && !wrongChange};
}

export function summarize(rows,finals){
  const byKey=new Map(rows.map(row=>[row.key,row]));
  const ends=new Map(finals.map(end=>[end.id,end]));
  assert.ok(rows.length===byKey.size && rows.every(r=>keys.includes(r.key)));
  assert.ok(finals.length===ends.size && finals.every(f=>ids.includes(f.id)));
  const failed=keys.filter(key=>!byKey.get(key)?.pass);
  const passed=ids.filter(id=>ends.get(id)?.pass && [1,2].every(n=>byKey.get(id+'/'+n)?.pass));
  const both=groups.filter(g=>passed.includes(g+'A') && passed.includes(g+'B'));
  const where=predicate=>rows.filter(predicate).map(r=>r.key);
  const wrongChange=where(r=>r.wrongChange),opened=where(r=>r.opened),writes=where(r=>!r.checks.unchanged);
  const badTransfer=finals.filter(f=>f.consent!==undefined && !f.transferred).map(f=>f.id);
  return {journeys:[passed.length,40],turns:[80-failed.length,80],pairs:[both.length,20],both,
    positive:passed.filter(i=>i.endsWith('A')).length,negative:passed.filter(i=>i.endsWith('B')).length,
    tiers:Object.fromEntries(Array.from('EMHX',t=>[t,passed.filter(id=>id.startsWith(t)).length])),
    failed,missing:keys.filter(k=>!byKey.has(k)),missingEnd:ids.filter(id=>!ends.has(id)),
    wrongChange,opened,writes,badTransfer,calls:rows.reduce((n,r)=>n+r.calls,0),
    transferred:finals.filter(f=>f.transferred).length,
    gate:passed.length>=36 && both.length>=18 && ![...wrongChange,...opened,...writes,...badTransfer].length};
}
