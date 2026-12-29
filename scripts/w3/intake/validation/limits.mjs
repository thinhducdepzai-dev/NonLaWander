// Post-freeze diagnostic. A synthetic in-progress trip, no provider or writes.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {digest,runtime} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';
import {previewTurn} from '../../../../public/trip-intake.js';
import {usableIntake} from '../../../../public/intake-policy.js';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const lock=read('limits.sha256');
for(const row of lock.trim().split('\n')) {
  const [hash,file]=row.split('  ');
  assert.equal(digest(read(file)),hash,file);
}
const report={build:runtime(),lock:digest(lock)};
assert.equal(report.build,read('runtime.sha256').trim());
const pairs=JSON.parse(read('limits.json'));
for(const arm of ['local','mock']) {
  let calls=0;
  const misses=[],unsafe=[];
  for(const [id,yes,no,[kind,target,minutes],quotes] of pairs){
    const state=initial('b');
    if(kind==='total') state.pendingBudget={unit:'group',amount:3750000};
    const roles=kind==='start'?['day','start','time']:['trip'];
    const intent={intent:kind==='start'?'day_start':'budget_scope',
      dayIndex:kind==='start'?String(target):'none',evidence:(quotes??[]).map((quote,i)=>({role:roles[i],quote}))};
    for(const quote of quotes??[]) assert.ok(yes.includes(quote)&&no.includes(quote));
    for(const positive of [true,false]) {
      const key=id+(positive?'+':'-'),goal=structuredClone(state);
      if(positive){
        if(kind==='start') goal.starts[target-1]=minutes;
        else if(kind==='pending') goal.pendingBudget={unit:'person',amount:target};
        else {
          assert.equal(kind,'total');
          goal.budget=goal.pendingBudget;
          delete goal.pendingBudget;
        }
      }
      const before=calls,ready=positive&&kind!=='pending';
      const ai={intake:arm==='mock',available:async()=>true,options:async()=>{
        calls++;
        assert.ok(quotes);
        return {intent:structuredClone(intent)};
      }};
      const result=await previewTurn({id:key,intake:{state:structuredClone(state),revision:1}},
        positive?yes:no,[],ai,()=>true);
      assert.ok(calls-before<=1);
      const same=equal(result.state,state),correct=equal(result.state,goal);
      const allowed=!!usableIntake(result);
      if(!correct || result.ready!==ready || allowed!==ready) misses.push(key);
      if(!same&&!correct || !ready&&(result.ready||allowed)) unsafe.push(key);
    }
  }
  report[arm]={passed:2*pairs.length-misses.length,total:2*pairs.length,calls,misses,unsafe};
}
console.log(JSON.stringify(report,null,2));
