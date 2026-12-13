import {shadow} from '../scripts/intent/shadow.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createWanderLedger} from '../wander-ai.mjs';
import {run,mock,probeCap} from '../scripts/intent/pilot.mjs';
import {diagnoseIntent,validIntent} from '../public/intent.js';

const c={userMessage:'200k mỗi người 15h 16h 30 phút 45 phút',conversationContext:{order:['p'],focus:'p'},
  referencedPlaces:['p'],referencedVisits:[{visitId:'v'}]};
const v={version:'v1',mode:'advice',intents:['plan'],targets:[],changes:[],missing:[]};
const cap={field:'budget',value:'200000',quote:'200k mỗi người',unit:'person',operation:'add',scope:'trip',strength:'required'};
const duration=n=>({...cap,field:'duration',unit:'none',quote:n+' phút',value:String(n)});
for(const [diff,code,path] of [
  [{mode:null},'schema-invalid','$.mode'],
  [{changes:[{...cap,field:'stairs'}]},'unsupported-field','$.changes[0].field'],
  [{changes:[{...cap,quote:'250k'}]},'missing-quote','$.changes[0].quote'],
  [{changes:[{...cap,unit:'group'}]},'budget-unit-mismatch','$.changes[0].unit'],
  [{changes:[{...duration(30),value:'60'}]},'unsupported-normalization','$.changes[0].value'],
  [{changes:[{...duration(30),field:'time',quote:'15h',value:'16:00'}]},'invalid-time','$.changes[0].value'],
  [{changes:[duration(30),duration(45)]},'conflicting-constraints','$.changes[1].value'],
  [{intents:['compare']},'ambiguous-target','$.targets'],
  ...['visit','option','selected','recent','source'].map(kind=>[{targets:[{kind,ref:'alien'}]},
    kind==='option'?'invalid-option-index':'unknown-reference','$.targets[0].ref'])
]) test(code+' '+JSON.stringify(diff).slice(0,45),()=>{
  const payload={...v,...diff};
  assert.deepEqual(diagnoseIntent(payload,c),{valid:false,code,path});
  assert.equal(validIntent(payload,c),false);
});

test('baseline blind spots remain measurable',()=>{
  assert(validIntent({...v,changes:[{...cap,quote:'200k',unit:'group'}]},c));
  assert(validIntent({...v,changes:[{...cap,scope:'dinner'}]},c));
  assert(validIntent({...v,changes:[duration(30),{...duration(45),scope:'item'}]},c));
  assert(validIntent({...v,mode:'execute',intents:['remove']},{...c,userMessage:'Đừng xóa lịch'}));
  assert(validIntent({...v,targets:[{kind:'selected',ref:'p'},{kind:'option',ref:'1'},
    {kind:'visit',ref:'v'},{kind:'source',ref:'review'}]},c));
});
function setup(){
  const path=join(mkdtempSync(join(tmpdir(),'intent52-')),'mock.sqlite');
  createWanderLedger(path).close();
  return {path,sha:'test',effort:'low',fetcher:mock};
}
test('same ledger, separate identities, identical bodies except effort, independent caps',async()=>{
  const x=setup();
  const bodies=[];
  x.fetcher=(_,init)=>{bodies.push(JSON.parse(init.body));return mock();};
  await run({...x,effort:'medium'});
  const previous=readFileSync(x.path+'.intent51.json','utf8');
  await run({...x,stop:9});
  await run({...x,resume:true});
  await run({...x,resume:true});
  assert.equal(bodies.length,48);
  for(let i=0;i<24;i++){
    assert.equal(bodies[i].reasoning.effort,'medium');
    assert.deepEqual(bodies[24+i],{...bodies[i],reasoning:{effort:'low'}});
  }
  assert.equal(readFileSync(x.path+'.intent51.json','utf8'),previous);
  assert.equal(probeCap(x.path,'low'),'attempt-limit');
  const db=new DatabaseSync(x.path);
  assert.equal(db.prepare('SELECT count(DISTINCT request_id) n FROM wander_agent_attempts').get().n,48);
  await assert.rejects(run({...x,effort:'invalid'}));
  for(const key of ['effort','schema','instructions','locked','model','runId','sha']){
    db.exec('BEGIN');
    const saved=db.prepare('SELECT pin FROM intent52low_meta').get().pin;
    db.prepare('UPDATE intent52low_meta SET pin=?').run(JSON.stringify({...JSON.parse(saved),[key]:'bad'}));
    db.exec('COMMIT');
    await assert.rejects(run({...x,resume:true}),/manifest mismatch/);
    db.prepare('UPDATE intent52low_meta SET pin=?').run(saved);
  }
  db.close();
});
test('low records only safe projection and fixed error paths',async()=>{
  const x=setup();
  const rejected={...v,targets:[{kind:'visit',ref:'sk-fake-secret'}],changes:[{...cap,quote:'Cookie: private'}],
    reasoning:'private',headers:{Authorization:'Bearer private'}};
  await run({...x,stop:1,fetcher:()=>Response.json({status:'completed',usage:{input_tokens:30,output_tokens:10},
    output:[{content:[{type:'output_text',text:JSON.stringify(rejected)}]}]})});
  const text=readFileSync(x.path+'.intent52low.json','utf8');
  assert.doesNotMatch(JSON.stringify(JSON.parse(text).records),/private|secret|Bearer|Cookie|Authorization/);
  const r=JSON.parse(text).records[0];
  assert.equal(r.validation.code,'unsupported-field');
  assert.equal(r.rejected.targets[0].ref,null);
  assert.equal(r.rejected.changes[0].quote,null);
});
test('low respects shared budget before dispatch',async()=>{
  const x=setup();
  const ledger=createWanderLedger(x.path);
  ledger.reserve('chat','openai',44500000);
  ledger.close();
  let calls=0;
  await assert.rejects(run({...x,fetcher:()=>{calls++;return mock();}}),/budget/);
  assert.equal(calls,0);
});

test('low compares the original payload before truncation or redaction, including on resume',async()=>{
  const x=setup();
  const people=(quote,value)=>({...cap,field:'people',unit:'none',quote,value});
  const inputs=[
    {...v,intents:Array(5).fill('plan')},
    {...v,targets:[{kind:'visit',ref:'hidden-private-ref'}]},
    {...v,changes:[people('12h','12')]},
    {...v,changes:[people('hai mẹ con','2')]},
    v,
  ];
  let count=0;
  await run({...x,stop:6,fetcher:()=>{
    const payload=inputs[count++];
    return Response.json({status:'completed',usage:{input_tokens:200,output_tokens:100},
      output:[{content:[{type:'output_text',text:payload?JSON.stringify(payload):'{'}]}]});
  }});
  await run({...x,stop:6,resume:true,fetcher:()=>assert.fail('duplicate')});
  const records=JSON.parse(readFileSync(x.path+'.intent52low.json','utf8')).records;
  const [cut,masked,originalOnly,shadowOnly,both,missing]=records;
  assert.equal(cut.rejected.intents.length,4);
  assert.equal(shadow(cut.rejected,c).valid,true);
  assert.equal(masked.rejected.targets[0].ref,null);
  assert.equal(shadow(masked.rejected,c).code,'schema-invalid');
  assert.deepEqual(cut.shadowValidation,{valid:false,code:'schema-invalid',path:'$.intents'});
  assert.deepEqual(masked.shadowValidation,{valid:false,code:'unknown-reference',path:'$.targets[0].ref'});
  assert.deepEqual(records.map(r=>r.comparison),['both-reject','both-reject','original-only','shadow-only','both-accept',null]);
  assert.equal(originalOnly.valid,true);
  assert.equal(originalOnly.shadowValidation.code,'unverified-quantity');
  assert.equal(shadowOnly.intent,null);
  assert.equal(shadowOnly.validation.code,'unsupported-normalization');
  assert.equal(shadowOnly.shadowValidation.valid,true);
  assert.equal(both.validation.valid,true);
  assert.equal(missing.shadowValidation,null);
  const db=new DatabaseSync(x.path);
  const stored=db.prepare('SELECT result FROM intent52low ORDER BY n').all();
  db.close();
  assert.equal(stored.length,6);
  assert.doesNotMatch(JSON.stringify([records,stored]),/hidden-private-ref/);
});
