// Offline only. Capture the app's serialization in memory with an injected
// transport. No live switch, key lookup, persistent ledger or response replay.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createWanderAi,createWanderLedger,maxCallCost} from '../../../../wander-ai.mjs';
import {model,intakeCap} from '../../budget.mjs';
import {runtime,digest} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';
import {schemaError} from '../../../../public/intent.js';
import {instructions,schema} from './shadow.mjs';
import {grade,observe} from './measure.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
assert.equal(process.argv.length,2,'Offline only. No flags.');
const lock=read('pilot.sha256');
for(const row of lock.trim().split('\n')){
  const [hash,file]=row.split('  ');
  assert.equal(digest(read(file)),hash,file);
}
const build=runtime();
assert.equal(build,read('runtime.sha256').trim());
const samples=JSON.parse(read('pilot.json'));
assert.deepEqual(samples.map(([id])=>id),['D1','D2','P1','P2','A1','A2','A3','A4']);

async function capture(userMessage,pendingUnit,index){
  let body;
  const ai=createWanderAi({mode:'openai',key:'offline',intake:true,retry:false,
    ledger:createWanderLedger(':memory:'),fetcher:async(_,init)=>{
      assert.equal(body,undefined);
      body=JSON.parse(init.body);
      return {ok:false,status:503};
    }});
  try {
    await ai.suggest({task:'intake',userMessage,days:4,pendingUnit,agent:{
      requestId:'dry-'+index,turnId:'turn-'+index,tripId:'synthetic',level:'simple'}});
  } finally {ai.close();}
  assert.ok(body && body.model===model && body.store===false && body.reasoning.effort==='low' &&
    body.max_output_tokens===900 && !body.tools && body.text.format.strict);
  const context=JSON.parse(body.input);
  assert.equal(context.userMessage,userMessage);
  assert.equal(context.tripContext.tripId,'preview');
  assert.deepEqual(context.referencedVisits,[]);
  assert.deepEqual(context.referencedPlaces,[]);
  assert.equal(context.pendingAction,null);
  return body;
}
const plan=[];
for(const [index,[id,unit,text]] of samples.entries()){
  const body=await capture(text,unit,index);
  const shadow=structuredClone(body);
  shadow.instructions=instructions;
  shadow.text.format={type:'json_schema',name:'clauses_read_only',strict:true,schema};
  if(index>=4){
    // No model route for a new quote in the app. Do not prime it with
    // the unrelated departure question used for a trip with no pending unit.
    const context=JSON.parse(shadow.input);
    context.recentTurns=['Chuyến đi 4 ngày. Bạn muốn đặt ngân sách thế nào?'];
    shadow.input=JSON.stringify(context);
  }
  const arms=index>=4?['shadow']:index%2?['shadow','current']:['current','shadow'];
  for(const arm of arms){
    const request=arm==='current'?body:shadow;
    plan.push({id,arm,hash:digest(JSON.stringify(request))});
  }
}
assert.equal(plan.length,12);
assert.equal(new Set(plan.map(r=>r.hash)).size,12);
// Labels are read only after the request fingerprints have been frozen.
const gold=JSON.parse(read('gold.json'));
assert.deepEqual(Object.keys(gold),samples.map(([id])=>id));
const rows=[];
for(const [id,unit,text] of samples){
  const [route,label,parts]=gold[id];
  const state=initial('b');
  if(unit) state.pendingBudget={unit,amount:3450000};
  const reference={clauses:parts.map(([kind,quote,fields={}])=>({kind,quote,
    evidence:Object.entries(fields).map(([role,quote])=>({role,quote}))}))};
  assert.ok(!schemaError(schema,reference));
  assert.equal(parts.map(p=>p[1]).join(' '),text.replaceAll(',',''));
  const actual=await observe(text,state,label);
  const metrics=grade({route,label,text,state,reference},null);
  rows.push({id,actual,...metrics});
}
console.log(JSON.stringify({mode:'offline',build,lock:digest(lock),model,perRequestReserve:maxCallCost,
  proposedCap:intakeCap,plan,rows},null,2));
