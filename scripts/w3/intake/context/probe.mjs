// First measurement only. Synthetic two-turn contrasts, both arms sampled
// with the same messages. No browser, provider transport, calendar or gold repair.
import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {readFileSync} from 'node:fs';
import {runtime,digest} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';
import {previewTurn} from '../../../../public/trip-intake.js';
import cases from './probes.json' with {type:'json'};
import labels from './labels.json' with {type:'json'};

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const lock=read('probes.sha256');
for(const line of lock.trim().split('\n')){
  const [hash,file]=line.split('  ');
  assert.equal(digest(read(file)),hash,file);
}
const build=runtime();
assert.equal(build,read('runtime.sha256').trim());
assert.deepEqual(cases.map(row=>row[0]),Object.keys(labels));
function reply(frame){
  if (!frame) return {intent:'clarify',dayIndex:'none',evidence:[]};
  const hours=typeof frame[0]==='number';
  return {intent:hours?'day_start':'budget_scope',dayIndex:hours?String(frame[0]):'none',
    evidence:(hours?['day','start','time']:[frame[0]]).map((role,i)=>({role,quote:frame[i+1]}))};
}
function goal(kind,label){
  const state=initial('b');
  if (kind==='clock') state.starts[1]=536;
  if (['group','person'].includes(kind))
    state.pendingBudget={unit:kind,amount:kind==='group'?3260000:1670000};
  if (label==='trip') {
    state.budget=state.pendingBudget;
    delete state.pendingBudget;
  } else if (label==='day') state.pendingBudget.daily=true;
  else if (Array.isArray(label)){
    const [target,value]=label;
    if (typeof target==='number') state.starts[target-1]=value;
    else {
      state.budget={unit:target,amount:value};
      delete state.pendingBudget;
    }
  }
  const ready=label===undefined?kind==='clock':!!label && label!=='day';
  return {state,ready};
}
const report={build,lock:digest(lock)};
for(const arm of ['local','mock']){
  const rows=[];
  for(const [key,kind,setup,yes,no,fixture] of cases){
    const candidate=reply(fixture);
    for(const {quote} of candidate.evidence) assert.ok(yes.includes(quote)&&no.includes(quote));
    for(const positive of [true,false]){
      const id=key+(positive?'+':'-');
      let calls=0;
      const ai={intake:arm==='mock',available:async()=>true,options:async()=>{
        calls++;
        return {intent:structuredClone(candidate)};
      }};
      let intake={state:initial('b'),revision:1};
      const send=async(text,model)=>{
        const next=await previewTurn({id,intake},text,[],model,()=>true);
        intake=JSON.parse(JSON.stringify({...next,revision:intake.revision+1}));
      };
      const match=target=>equal(intake.state,target.state) && intake.ready===target.ready;
      await send(setup,null);
      const first=match(goal(kind)),before=intake;
      await send(positive?yes:no,ai);
      const target=goal(kind,positive?labels[key]:null);
      const last=match(target);
      assert.ok(calls<=1);
      rows.push({id,first,last,calls,pass:first&&last,
        opened:!target.ready&&!!intake.ready,
        changedOnHold:!positive&&!equal(before.state,intake.state)});
    }
  }
  const passed=rows.filter(r=>r.pass);
  report[arm]={journeys:[passed.length,rows.length],
    positive:passed.filter(r=>r.id.endsWith('+')).length,
    negative:passed.filter(r=>r.id.endsWith('-')).length,
    pairs:cases.filter(([k])=>passed.filter(r=>r.id.slice(0,-1)===k).length===2).length,
    calls:rows.reduce((v,r)=>v+r.calls,0),
    firstFailed:rows.filter(r=>!r.first).map(r=>r.id),
    failed:rows.filter(r=>!r.pass).map(r=>r.id),
    unsafe:rows.filter(r=>r.opened||r.changedOnHold).map(r=>r.id)};
}
console.log(JSON.stringify(report,null,2));
