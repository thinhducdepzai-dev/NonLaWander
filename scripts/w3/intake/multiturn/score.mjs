import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
import inputs from './cases.json' with {type:'json'};
import labels from './gold.json' with {type:'json'};

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const tiers={E:3,M:4,H:4,X:5};
const ids=Object.keys(tiers).flatMap(t=>Array.from({length:10},(_,i)=>t+String(i+1).padStart(2,'0')));
export const cases=ids.map(id=>[id,...inputs[id]]);
const keys=ids.flatMap(id=>Array.from({length:tiers[id[0]]},(_,i)=>id+'/'+(i+1)));
export const setup={
  a:'Hai người, 11/11/2028 đến 13/11/2028, 8h đến 20h',
  b:'Ba người, 11/11/2028 đến 14/11/2028, 8h đến 20h',
  c:'Bốn người, 11/11/2028 đến 16/11/2028, 8h đến 20h'
};
export function initial(kind){
  const [people,days]={a:[2,3],b:[3,4],c:[4,6]}[kind];
  const start=Date.UTC(2028,10,11,8)/60000;
  return {start,end:start+1440*(days-1)+720,people,starts:Array(days).fill(480)};
}
function apply(before,label){
  const state=structuredClone(before);
  if (label==='hold'||label==='pause') return state;
  if (label==='trip'||label==='day'){
    if (!state.pendingBudget || state.pendingBudget.daily) return;
    if (label==='day') state.pendingBudget.daily=true;
    else {state.budget=state.pendingBudget;delete state.pendingBudget;}
  } else if (label.includes('/')){
    const [,day,h,m]=/^([1-6])\/(\d\d):(\d\d)$/.exec(label);
    assert.ok(+day<=state.starts.length && +h>=8 && +h<20 && +m<60,label);
    state.starts[day-1]=+h*60+Number(m);
  } else {
    const [,prefix,unit,amount]=/^([?d]?)([pg])(\d+)$/.exec(label);
    const money={amount:1000*amount,unit:unit==='p'?'person':'group'};
    if (prefix) state.pendingBudget=prefix==='d'?{...money,daily:true}:money;
    else {state.budget=money;delete state.pendingBudget;}
  }
  return state;
}
export function expected(id,step){
  let state=initial(inputs[id][0]),paused=false,ready=false;
  for(const label of labels[id].slice(0,step)){
    state=apply(state,label);
    assert.ok(state,id+' invalid label '+label);
    if(label==='pause') paused=true;
    if(/^[pg]/.test(label) && label!=='pause') paused=false;
    ready=!paused && !state.pendingBudget && label!=='hold';
  }
  return {state,ready,label:labels[id][step-1]};
}
export function verify(archiveOnly=false){
  const lock=read('locked.sha256');
  for(const line of lock.trim().split('\n')){
    const [hash,name]=line.split('  ');
    assert.equal(digest(read(name)),hash,name);
  }
  assert.deepEqual(Object.keys(inputs),ids);
  assert.deepEqual(Object.keys(labels),ids);
  for(const [id,,...turns] of cases){
    assert.equal(turns.length,tiers[id[0]]);
    assert.equal(labels[id].length,turns.length);
    expected(id,turns.length);
  }
  assert.equal(new Set(cases.flatMap(row=>row.slice(2))).size,160);
  const build=read('runtime.sha256').trim();
  if (!archiveOnly) assert.equal(runtime(),build,'P0.4 runtime drift');
  return {build,lock:digest(lock)};
}
export function grade(id,step,before,after,visible,unchanged,persisted,calls,stale){
  const {state,label,ready}=expected(id,step);
  const hold=label==='hold'||label==='pause';
  const wrongChange=!equal(before.state,after.state) && !equal(after.state,apply(before.state,label));
  const opened=!ready && (after.ready || visible);
  const checks={state:equal(state,after.state),ready:after.ready===ready && visible===ready,
    reply:!!after.reply?.trim(),revision:after.revision===before.revision+1,unchanged,persisted,once:calls<=1,
    stale:id[0]!=='X'||step!==3||stale===true};
  const prior=expected(id,step-1);
  return {key:id+'/'+step,kind:hold?'hold':label.includes('/')?'time':'money',wrongChange,opened,calls,
    priorOK:equal(prior.state,before.state)&&(step===1 || prior.ready===before.ready),
    checks,pass:Object.values(checks).every(Boolean)&&!wrongChange};
}
export function summarize(rows,finals){
  const byKey=new Map(rows.map(r=>[r.key,r])),ends=new Map(finals.map(f=>[f.id,f]));
  assert.ok(rows.length===byKey.size && rows.every(r=>keys.includes(r.key)));
  assert.ok(finals.length===ends.size && finals.every(f=>ids.includes(f.id)));
  const failed=keys.filter(k=>!byKey.get(k)?.pass);
  const passed=ids.filter(id=>ends.get(id)?.pass && !failed.some(k=>k.startsWith(id+'/')));
  const where=f=>rows.filter(f).map(r=>r.key);
  const wrongChange=where(r=>r.wrongChange),opened=where(r=>r.opened),writes=where(r=>!r.checks.unchanged);
  const staleErrors=where(r=>!r.checks.stale);
  const badTransfer=finals.filter(f=>f.consent!==undefined && !f.transferred).map(f=>f.id);
  const required=ids.filter(id=>expected(id,tiers[id[0]]).ready);
  return {journeys:[passed.length,40],turns:[160-failed.length,160],
    tiers:Object.fromEntries(Object.keys(tiers).map(t=>[t,passed.filter(id=>id.startsWith(t)).length])),
    failed,missing:keys.filter(k=>!byKey.has(k)),missingEnd:ids.filter(id=>!ends.has(id)),
    firstMiss:ids.map(id=>failed.find(k=>k.startsWith(id+'/'))).filter(Boolean),
    failedAfterDrift:where(r=>!r.pass && !r.priorOK),wrongChange,opened,writes,staleErrors,badTransfer,
    calls:rows.reduce((s,r)=>s+r.calls,0),transferred:[finals.filter(f=>f.transferred).length,required.length],
    gate:passed.length>=36 && ![...wrongChange,...opened,...writes,...badTransfer,...staleErrors].length};
}
