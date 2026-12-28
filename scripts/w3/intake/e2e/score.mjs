import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { readFileSync } from 'node:fs';
import { digest,runtime } from '../../holdout/lock.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
export const cases=JSON.parse(read('cases.json'));
export const setup=JSON.parse(read('setup.json'));
const gold=JSON.parse(read('gold.json'));
const ids=Array.from('EMHX').flatMap(level=>Array.from({length:6},(_,i)=>level+(i+1)));
const keys=ids.flatMap(id=>[id+'/1',id+'/2']);

export function verify() {
  const lock=read('locked.sha256');
  for(const line of lock.trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  assert.deepEqual(cases.map(row=>row[0]),ids);
  assert.deepEqual(Object.keys(gold),ids);
  const texts=new Set();
  for(const [id,kind,...turns] of cases){
    assert.ok(['time','person','group'].includes(kind));
    assert.equal(turns.length,2);
    assert.equal(gold[id].length,2);
    for (const text of turns) {assert.ok(text.trim());texts.add(text);}
  }
  assert.equal(texts.size,48);
  const build=runtime();
  assert.equal(build,read('runtime.sha256').trim(),'Runtime changed. Keep the P0.1 baseline frozen.');
  return {build,lock:digest(lock)};
}

const minute=iso=>Date.parse(iso+'Z')/60000;
export function initial(kind) {
  const state={start:minute('2028-09-10T08:00'),end:minute('2028-09-14T20:00'),people:2,starts:Array(5).fill(480)};
  if(kind!=='time') state.pendingBudget={amount:kind==='group'?960000:460000,unit:kind};
  return state;
}

function effect(state,label) {
  const next=structuredClone(state);
  if(label==='hold') return next;
  if(label==='trip' || label==='day'){
    if(!state.pendingBudget || state.pendingBudget.daily) return;
    if(label==='day') next.pendingBudget.daily=true;
    else {next.budget=next.pendingBudget;delete next.pendingBudget;}
  } else {
    const [day,value,unit]=label;
    if(day==='total' || day==='pending'){
      delete next.pendingBudget;
      next[day==='total'?'budget':'pendingBudget']={amount:value,unit};
    } else {
      assert.ok(Number.isInteger(day) && day>=1 && day<=5);
      const [h,m]=value.split(':').map(Number);
      next.starts[day-1]=h*60+m;
    }
  }
  return next;
}

export function expected(id,step) {
  let state=initial(cases.find(row=>row[0]===id)[1]);
  for(const label of gold[id].slice(0,step)) state=effect(state,label);
  const label=gold[id][step-1];
  return {state,ready:label!=='hold' && !state.pendingBudget,label};
}

export function grade(id,step,before,after,visible,unchanged,persisted,calls) {
  const {state,ready,label}=expected(id,step);
  const same=equal(before.state,after.state);
  const wrongChange=!same && !equal(after.state,effect(before.state,label));
  const opened=!ready && (after.ready || visible);
  const checks={state:equal(after.state,state),ready:after.ready===ready && visible===ready,
    reply:!!after.reply && (ready || after.reply.includes('?')),revision:after.revision===before.revision+1,
    unchanged,persisted,once:calls<=1};
  return {key:id+'/'+step,kind:Array.isArray(label)?typeof label[0]==='number'?'hours':label[0]:label,
    calls,same,wrongChange,opened,checks,pass:Object.values(checks).every(Boolean)};
}

export function summarize(rows,finals) {
  const byKey=new Map(rows.map(r=>[r.key,r]));
  assert.ok(byKey.size===rows.length && rows.every(r=>keys.includes(r.key)),'Duplicate or unexpected turn');
  const ends=new Map(finals.map(r=>[r.id,r]));
  assert.ok(ends.size===finals.length && finals.every(r=>ids.includes(r.id)),'Duplicate or unexpected end');
  const failed=keys.filter(k=>!byKey.get(k)?.pass);
  const passed=ids.filter(id=>ends.get(id)?.pass && [1,2].every(n=>byKey.get(id+'/'+n)?.pass));
  const where=predicate=>rows.filter(predicate).map(r=>r.key);
  return {journeys:[passed.length,24],turns:[48-failed.length,48],
    tiers:Object.fromEntries(Array.from('EMHX',t=>[t,[passed.filter(id=>id.startsWith(t)).length,6]])),
    failed,missing:keys.filter(k=>!byKey.has(k)),missingEnd:ids.filter(id=>!ends.has(id)),
    wrongChange:where(r=>r.wrongChange),opened:where(r=>r.opened),
    writes:where(r=>!r.checks.unchanged),calls:rows.reduce((n,r)=>n+r.calls,0),
    transferred:finals.filter(f=>f.transferred).length};
}
