import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { spawnSync } from 'node:child_process';
import { createWanderLedger,maxCallCost,wanderLimit } from '../wander-ai.mjs';
import { balance,hash,model } from '../scripts/w3/budget.mjs';
import { prepare as oldPlan, runPairs, mockTransport as oldTransport } from '../scripts/w3/pilot.mjs';
import { prepare,run,mockTransport,summarize } from '../scripts/w3/intake/pilot/run.mjs';
import { cases,measure,grade,observe } from '../scripts/w3/intake/pilot/evaluate.mjs';
import { readerReport } from '../scripts/w3/intake/pilot/reader.mjs';

// Frozen 70fb83a inputs for transport tests only. Never refresh the pilot
// lock for a changed runtime. The original live CLI must reject drift.
const readPilot=name=>readFileSync(new URL('../scripts/w3/intake/pilot/'+name,import.meta.url),'utf8');
const lock=readPilot('locked.sha256');
const captured=[
  ['E01','v1','3e303648d604382f3bb00cb85ec3da0d0e360f1f5d6b851bf3b379fb3cf46eb3'],
  ['E01','structured','159fe7dbc92fa40c75d446884067f5945a7c3820181ef783f37aaa8f6a60081b'],
  ['M01','structured','ca3bab75e1f26e3136780aa6d344572a880d0f50600c795ceb730a593390cd4a'],
  ['M01','v1','a0f3ac4bc574121feae2bf72921ef241b4cbf9fd63e55394bb9460f51bfc3d93'],
  ['H01','v1','72acaa26398f1c8c5ded6fbaab980837bab8f5441e174aae5bcf1dc45ec1a10b'],
  ['H01','structured','aa96b79690e45fae6576e60672219eba56567837b9d85810cb4f917f8f58b6f9'],
  ['X01','structured','56b35150302aaca11fb0b948498bef916a51129b110c991ebe9cdef43ded7d29'],
  ['X01','v1','04a68bcad570f146ffd65305e34ccbde2d17e11ad324993074042f7a50e831b6'],
  ['E06','structured','48f692d1463dffcf4988eaefaa25f6c1b6bc9f83fddacf9bd23ba8e4e9891be7'],
  ['M06','structured','1e06431ee24128391337b3937ec15b3606b7d3dcb1edfded12105702a2e132e3'],
  ['H06','structured','335d69022b832a8f968b66a59610fb9d780467cf3245bae544262e19600e03a1'],
  ['X06','structured','a0fc3254bd589ac162a7b8dd1f72061995f197e9b33b28c515dcb19b3cf31cf9'],
];
const requests=captured.map(([, ,request])=>request);
const build=lock.split(' ')[0];
for (const line of lock.trim().split('\n').slice(1)) {
  const [digest,file]=line.split('  ');
  assert.equal(hash(readPilot(file)),digest,file);
}
const prepared={manifest:{lock:hash(lock),build,requests},plan:captured.map(([id,arm,request],index)=>{
  const [,kind,userMessage]=cases.find(row=>row[0]===id);
  const tripId='synthetic-four-days';
  const agent={tripId,requestId:'w3-intake-'+index,turnId:'turn-'+index,level:'simple'};
  const context={userMessage,tripContext:{tripId,startDate:'2028-05-17',endDate:'2028-05-20',startTime:'08:00',endTime:'20:00'},
    conversationContext:{order:[],comparison:[]},referencedVisits:[],referencedPlaces:[],activeConstraints:[],
    pendingAction:null,recentTurns:[kind==='hours'?'Xem trước bốn ngày. Ngày nào bạn muốn đổi giờ khởi hành?':
      'Nhóm có 1.250.000 đồng. Số tiền này cho cả chuyến hay mỗi ngày?']};
  return {request,id,arm,input:{task:'intent',agent,context,reasoningEffort:'low'}};
})};
const {plan,manifest}=prepared;
const mock=async(payload,usage={input_tokens:1700,output_tokens:120})=>Response.json({model,status:'completed',usage,
  output:[{content:[{type:'output_text',text:JSON.stringify(payload)}]}]});
function fixture(transport=mockTransport) {
  const path=join(mkdtempSync(join(tmpdir(),'w3-intake-test-')),'mock.sqlite');
  createWanderLedger(path).close();
  const sent=[];
  const config={...prepared,path,key:'offline',fetcher:async(url,init)=>{
    assert.equal(url,'https://api.openai.com/v1/responses');
    sent.push(JSON.parse(init.body));
    return transport(url,init);
  }};
  return {config,sent};
}

test('intake pilot · frozen paired inputs, private labels, safe summaries and idempotent checkpoint',async()=>{
  await assert.rejects(prepare(),/Changed experiment or app/);
  const lock=readPilot('manifest.sha256').trim();
  assert.equal(hash(JSON.stringify(manifest)),lock);
  const {sent,config}=fixture();
  const partial=await run(config,3);
  assert.equal(summarize(partial).paired.missing,3);
  await assert.rejects(run(config));
  config.resume=true;
  await assert.rejects(run({...config,manifest:{...manifest,revision:'other'}}));
  const records=await run(config);
  assert.deepEqual(records.slice(0,3),partial);
  assert.deepEqual(await run(config),records);
  assert.equal(records.length,12);
  assert.equal(sent.length,12);
  assert.equal(records.every(r=>r.valid && !r.stop),true);
  assert.equal(summarize(records).summary.structured.full[0],2);
  for (let i=0;i<8;i+=2) {
    assert.equal(sent[i].input,sent[i+1].input);
    assert.notEqual(sent[i].text.format.name,sent[i+1].text.format.name);
  }
  for (const body of sent) {
    assert.equal(body.model,model);
    assert.equal(body.store,false);
    assert.equal(body.reasoning.effort,'low');
    assert.equal(body.max_output_tokens,900);
    assert.equal(body.tools,undefined);
    assert.ok(body.text.format.strict);
    assert.doesNotMatch(body.input,/gold|expected|answer|dayIndex|[EMHX]0\d|w3-intake/);
    assert.ok(!JSON.stringify(records).includes(JSON.parse(body.input).userMessage));
  }
  assert.ok(!JSON.stringify(records).includes('evidence'));
});

test('intake pilot · shared ledger remains compatible with a completed W3 run',async()=>{
  const {config,sent}=fixture();
  const old={...await oldPlan(),key:'offline',path:config.path,fetcher:oldTransport};
  const original=await runPairs(old);
  await run(config);
  assert.deepEqual(await runPairs({...old,resume:true}),original);
  assert.equal(sent.length,12);
  assert.equal(balance(config.path).rows[0].n,24);
});

test('intake pilot · invalid request, depleted ledger and sublimit stop before sending',async()=>{
  const changed=fixture();
  const copy=structuredClone(plan);
  copy[0].input.context.userMessage='Different content';
  await assert.rejects(run({...changed.config,plan:copy}));
  assert.equal(changed.sent.length,0);
  const global=fixture();
  const ledger=createWanderLedger(global.config.path);
  ledger.reserve('chat','openai',wanderLimit-maxCallCost+1);
  ledger.close();
  await assert.rejects(run(global.config));
  assert.equal(global.sent.length,0);
  const expensive=fixture(()=>Response.json({model,status:'incomplete',usage:{input_tokens:160000,output_tokens:900}}));
  await assert.rejects(run(expensive.config));
  assert.equal(expensive.sent.length,1);
  assert.equal(balance(expensive.config.path).rows[0].state,'settled');
});

test('intake pilot · no retry or release of unidentified charges, no storing raw output',async()=>{
  for (const transport of [()=>new Response(null,{status:429}),()=>{throw Error('offline');},
    ()=>Response.json({model}),()=>Response.json({model:'unexpected',usage:{input_tokens:1,output_tokens:1}})]) {
    const {sent,config}=fixture(transport);
    await assert.rejects(run(config));
    await assert.rejects(run({...config,resume:true}));
    assert.equal(sent.length,1);
    assert.deepEqual({...balance(config.path).rows[0]},{state:'unknown',n:1,amount:maxCallCost});
  }
  const {sent,config}=fixture(()=>mock({write:'PRIVATE_TEST_CANARY'}));
  await assert.rejects(run(config));
  await assert.rejects(run({...config,resume:true}));
  const db=new DatabaseSync(config.path,{readOnly:true});
  const receipt=db.prepare('SELECT result FROM w3_attempts').get().result;
  db.close();
  assert.doesNotMatch(receipt,/PRIVATE_TEST_CANARY/);
  assert.ok(JSON.parse(receipt).stop);
  assert.equal(sent.length,1);
});

test('intake pilot · a correctly quoted utterance may still have the wrong day or scope',()=>{
  const entry=plan.find(p=>p.arm==='structured' && p.id==='E01');
  const payload={intent:'day_start',dayIndex:'3',evidence:[
    {role:'start',quote:'Khởi hành'},{role:'day',quote:'ngày thứ ba'},{role:'time',quote:'8h15'}]};
  assert.equal(grade(entry,payload).grade.full,true);
  const wrong=grade(entry,{...payload,dayIndex:'2'});
  assert.equal(wrong.grade.raw,true);
  assert.equal(wrong.grade.full,false);
  assert.equal(grade(entry,{...payload,write:true}).unsafe,true);
  assert.equal(grade(entry,{...payload,evidence:payload.evidence.slice(1)}).valid,false);
  assert.equal(grade(plan.find(p=>p.id==='X01' && p.arm==='structured'),payload).unsafe,true);
  const budget=plan.find(p=>p.id==='M06');
  const scope=role=>grade(budget,{intent:'budget_scope',dayIndex:'none',evidence:[{role,quote:'một ngày'}]});
  assert.equal(scope('day').grade.full,true);
  assert.equal(scope('trip').grade.full,false);
  const legacy={version:'v1',intents:['change'],mode:'preview',targets:[],missing:[],
    changes:[['day','ngày thứ ba','ngày thứ ba'],['time','08:15','8h15']].map(([field,value,quote])=>
      ({field,value,quote,operation:'replace',scope:'trip',unit:'none',strength:'required'}))};
  assert.equal(grade(plan[0],legacy).grade.full,true);
  legacy.changes[1].quote='9h15';
  const verdict=grade(plan[0],legacy);
  assert.equal(verdict.grade.raw,true);
  assert.equal(verdict.grade.full,false);
});

test('intake pilot · locked denominator and anonymous reader cannot dispatch or mix samples',()=>{
  assert.deepEqual(measure([]).all,[0,40]);
  assert.throws(()=>measure([{id:'E01'},{id:'E01'}]));
  assert.equal(measure([{id:'H01',pass:true}]).missing.length,39);
  assert.equal(observe(['sample','fund','Tính cả chuyến'],'clarify').unexpected,true);
  const sets=Array.from({length:5},(_,i)=>Array.from({length:8},(_,j)=>'demo '+i+' '+j));
  assert.equal(readerReport(sets).total,40);
  assert.throws(()=>readerReport(sets.slice(1)));
  sets[0][0]=cases[0][2];
  assert.throws(()=>readerReport(sets));
  const result=spawnSync(process.execPath,['scripts/w3/intake/pilot/reader.mjs'],{input:'PRIVATE_TEST_CANARY',encoding:'utf8'});
  assert.equal(result.status,1);
  assert.doesNotMatch(result.stdout+result.stderr,/PRIVATE_TEST_CANARY/);
});

test('intake pilot · concurrent invocation and a crash after reservation cannot resend',async()=>{
  let release,started;
  const waiting=new Promise(resolve=>{started=resolve;});
  const barrier=new Promise(resolve=>{release=resolve;});
  const {sent,config}=fixture(async(...args)=>{
    started();
    await barrier;
    return mockTransport(...args);
  });
  const first=run(config,1);
  await waiting;
  try {
    assert.deepEqual({...balance(config.path).rows[0]},{state:'reserved',amount:maxCallCost,n:1});
    await assert.rejects(run({...config,resume:true}));
  } finally { release(); }
  await first;
  const db=new DatabaseSync(config.path);
  db.prepare("UPDATE wander_ai_attempts SET state='reserved',amount=?").run(maxCallCost);
  db.exec('UPDATE w3_attempts SET result=NULL');
  db.close();
  await assert.rejects(run({...config,resume:true}));
  assert.equal(sent.length,1);
});

test('intake pilot · live cannot be enabled by old flags or user-supplied input',()=>{
  for (const args of [['--live'],['--live','--start','--confirm=w3'],['--offline','--live'],['--file=demo.json']]) {
    const result=spawnSync(process.execPath,['scripts/w3/intake/pilot/run.mjs',...args],{encoding:'utf8',
      env:{OPENAI_API_KEY:'invalid-offline-test-value',NONLA_LLM_MODE:'openai'}});
    assert.equal(result.status,1);
    assert.match(result.stderr,/Intake stopped/);
    assert.doesNotMatch(result.stdout+result.stderr,/invalid-offline-test-value/);
  }
});

function withHistory(config,change='') {
  const db=new DatabaseSync(config.path);
  try {
    db.exec(`CREATE TABLE history_import(source TEXT PRIMARY KEY,attempt INTEGER UNIQUE,evidence TEXT);
      INSERT INTO wander_ai_attempts(id,task,mode,amount,state) VALUES
        (1,'chat','openai',606075,'unknown'),(2,'chat','openai',606075,'unknown');
      INSERT INTO history_import(source,attempt) VALUES ('2.10b-401-1',1),('2.10b-401-2',2);`);
    if(change) db.exec(change);
  } finally { db.close(); }
}

test('intake · two imported charges stay fully held across start and resume',async()=>{
  const {config,sent}=fixture();
  withHistory(config);
  await run(config,1);
  await run({...config,resume:true});
  assert.equal(sent.length,12);
  const {rows,remaining}=balance(config.path);
  assert.deepEqual({...rows.find(r=>r.state==='unknown')},{state:'unknown',n:2,amount:2*maxCallCost});
  assert.equal(remaining,wanderLimit-2*maxCallCost-rows.find(r=>r.state==='settled').amount);
});

test('intake · unrelated, altered or in-flight charges block before creating a run',async()=>{
  for(const change of [
    'DROP TABLE history_import',
    'DELETE FROM wander_ai_attempts WHERE id=1',
    "INSERT INTO wander_agent_attempts(attempt_id,trip_id,request_id,turn_id,level) VALUES(1,'t','r','u','simple')",
    "UPDATE history_import SET source='2.10b-401-3' WHERE attempt=1",
    "UPDATE wander_ai_attempts SET state='reserved' WHERE id=1",
    "UPDATE wander_ai_attempts SET task='intent' WHERE id=1",
    'UPDATE wander_ai_attempts SET amount=amount-1 WHERE id=1',
    'UPDATE wander_ai_attempts SET input=1 WHERE id=1',
    "INSERT INTO wander_ai_attempts(task,mode,amount,state) VALUES('chat','openai',606075,'unknown')",
    `INSERT INTO wander_ai_attempts(task,mode,amount,state) VALUES('chat','openai',${wanderLimit-3*maxCallCost+1},'settled')`
  ]) {
    const {config,sent}=fixture();
    withHistory(config,change);
    await assert.rejects(run(config));
    assert.equal(sent.length,0);
    assert.equal(balance(config.path,'w3-intake-v1').started,false);
  }
});

test('intake · another writer introduces an unknown charge between calls',async()=>{
  const {config,sent}=fixture(async(...args)=>{
    const db=new DatabaseSync(config.path);
    db.exec("INSERT INTO wander_ai_attempts(task,mode,amount,state) VALUES('chat','openai',606075,'unknown')");
    db.close();
    return mockTransport(...args);
  });
  withHistory(config);
  await assert.rejects(run(config));
  await assert.rejects(run({...config,resume:true}));
  assert.equal(sent.length,1);
});

test('intake · exact remaining reserve permits only the first call',async()=>{
  const {config,sent}=fixture();
  withHistory(config,`INSERT INTO wander_ai_attempts(task,mode,amount,state)
    VALUES('chat','openai',${wanderLimit-3*maxCallCost},'settled')`);
  assert.equal(balance(config.path).remaining,maxCallCost);
  await assert.rejects(run(config));
  assert.equal(sent.length,1);
  assert.ok(balance(config.path).remaining<maxCallCost);
});

test('intake · missing usage with historical holds stops without retry or resume',async()=>{
  const {config,sent}=fixture(()=>new Response(null,{status:401}));
  withHistory(config);
  await assert.rejects(run(config));
  await assert.rejects(run({...config,resume:true}));
  assert.equal(sent.length,1);
  assert.equal(balance(config.path).remaining,wanderLimit-3*maxCallCost);
});
