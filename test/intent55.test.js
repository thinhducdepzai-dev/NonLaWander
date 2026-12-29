import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { createWanderLedger } from '../wander-ai.mjs';
import { run, evaluation, mock, probeCap } from '../scripts/intent/pilot.mjs';
import { sheet, score } from '../scripts/intent/score.mjs';

function setup(){
  const path=join(mkdtempSync(join(tmpdir(),'intent55-test-')),'ledger.sqlite');
  createWanderLedger(path).close();
  const calls=[];
  const go=(batch,opts={})=>{
    const {fetcher=()=>mock('v2'),...rest}=opts;
    return run({path,batch,effort:'low',sha:'test',...rest,fetcher:async(url,init)=>{
      calls.push(JSON.parse(init.body));
      return fetcher(url,init);
    }});
  };
  const report=b=>JSON.parse(readFileSync(path+'.intent55'+b.toLowerCase()+'.json'));
  const sql=q=>{const db=new DatabaseSync(path);try{return db.prepare(q).all();}finally{db.close();}};
  return {path,calls,go,report,sql};
}

test('55 · locked B, route gate, separate A and B in one ledger, sparse resume and context only',async()=>{
  const x=setup();
  const a=evaluation('A'),b=evaluation('B');
  assert.equal(new Set([...a.all,...b.all].map(c=>c.message)).size,84);
  for(let i=1;i<=10;i++)assert.equal(b.all.filter(c=>c.group===i).length,6);
  assert.equal(await x.go('A'),24);
  assert.equal(probeCap(x.path,'A'),'attempt-limit');
  assert.equal(x.calls.length,24);
  await assert.rejects(x.go('B',{resume:true}));
  await x.go('B',{stop:9});
  await assert.rejects(x.go('B',{resume:true,sha:'other'}));
  await assert.rejects(x.go('B'));
  assert.equal(await x.go('B',{resume:true}),43);
  assert.equal(await x.go('B',{resume:true}),43);
  assert.equal(x.calls.length,67);
  assert.equal(x.sql('SELECT * FROM wander_ai_attempts').length,67);
  const plan=[...a.cases,...b.cases];
  for(const [i,body] of x.calls.entries()){
    assert.equal(body.text.format.name,'wander_intent_v2');
    assert.equal(body.reasoning.effort,'low');
    assert.equal(body.max_output_tokens,900);
    assert.deepEqual(JSON.parse(body.input),plan[i].context);
    assert.doesNotMatch(JSON.stringify(body),/"expected"|constraintsForReview|writeEligible|rubric/);
  }
  const report=x.report('B');
  assert.deepEqual(report.records.map(r=>r.id),b.cases.map(c=>c.id));
  // The frozen label for an amount without units requires clarification.
  const budget = b.routing.find(row=>row.id===21);
  assert.equal(budget.want,'clarify');
  assert.equal(budget.actual,budget.want);
  assert.equal(budget.writeEligible,false);
  assert.deepEqual(score(report).mismatches,[32]);
  assert.equal(score(report).before.full.rate,null);
  assert.equal(score(report).pending,43);
  assert.equal(report.manifest.live,false);
  assert.equal(report.manifest.cap,60);
  assert.notEqual(report.manifest.runId,x.report('A').manifest.runId);
});

test('55 · no live by default or by implicit run(), batch-specific confirmation, competing process',async()=>{
  const x=setup();
  await assert.rejects(run({batch:'B',path:x.path,effort:'low',sha:'test'}),/offline/);
  const child=spawnSync(process.execPath,['scripts/intent/pilot.mjs','--batch','B','--live','--start','--confirm=intent55a'],
    {encoding:'utf8',env:{}});
  assert.match(child.stderr,/confirmation required/);
  let locked=false;
  await x.go('B',{stop:1,fetcher:()=>{
    const r=spawnSync(process.execPath,['--input-type=module','-e',`
      import {run,mock} from './scripts/intent/pilot.mjs';
      await run({batch:'B',effort:'low',path:${JSON.stringify(x.path)},sha:'test',resume:true,fetcher:mock});
    `],{encoding:'utf8',env:{}});
    locked=/locked/.test(r.stderr);
    return mock('v2');
  }});
  assert.ok(locked);
  assert.equal(x.calls.length,1);
});

for(const kind of [401,429,500,'timeout','missing']){
  test('55 · one unresolved attempt stops resume '+kind,async()=>{
    const x=setup();
    await assert.rejects(x.go('B',{fetcher:()=>{
      if(kind==='timeout')throw new DOMException('timed out','TimeoutError');
      if(kind==='missing')return Response.json({status:'completed',output:[]});
      return new Response(null,{status:kind});
    }}));
    await assert.rejects(x.go('B',{resume:true}));
    const [r]=x.report('B').records;
    assert.equal(r.unknown,606075);
    assert.equal(r.http,typeof kind==='number'?kind:kind==='missing'?200:null);
    assert.equal(x.calls.length,1);
  });
}

test('55 · B budget and 60th boundary via reserve only',async()=>{
  const x=setup();
  await x.go('B',{stop:1});
  x.sql('UPDATE wander_ai_attempts SET amount=393926');
  await assert.rejects(x.go('B',{resume:true}),/budget/);
  assert.equal(x.calls.length,1);
  const db=new DatabaseSync(x.path);
  // Synthetic counter boundary. The locked B plan itself only dispatches 43.
  for(let i=2;i<=60;i++){
    db.prepare("INSERT INTO wander_ai_attempts(id,task,mode,amount,state) VALUES (?,'intent','openai',0,'settled')").run(i);
    db.prepare("INSERT INTO intent55b VALUES (?,?,'{}')").run(i,i);
  }
  db.close();
  assert.equal(probeCap(x.path,'B'),'attempt-limit');
});

test('55 · isolate incomplete, refusal, bad schema, FP and FN on blind human decisions',async()=>{
  const x=setup();
  const content=text=>[{content:[{type:'output_text',text}]}];
  const payload={version:'v2',intents:['plan'],targets:[],changes:[],missing:[],mode:'advice'};
  const bodies=[{status:'incomplete',incomplete_details:{reason:'max_output_tokens'}},
    {output:[{content:[{type:'refusal'}]}]},{output:content('{"secret":"do-not-retain"}')},
    {output:content(JSON.stringify(payload))},{output:content(JSON.stringify({...payload,intents:['compare']}))}];
  await x.go('A',{stop:5,fetcher:()=>Response.json({status:'completed',usage:{input_tokens:50,output_tokens:50},...bodies.shift()})});
  const report=x.report('A');
  assert.doesNotMatch(JSON.stringify(report),/do-not-retain/);
  const blind=sheet(report);
  assert.equal(blind.items.length,3);
  assert.ok(blind.items.every(i=>!('valid' in i)));
  const review={intent:true,reference:true,budget:null,temporal:true,mode:true,clarification:true,
    unknownId:false,writeRisk:false,tp:2,fp:0,fn:0,note:'Synthetic metric test'};
  blind.items[1].review={...review,intent:false,writeRisk:true,fp:1};
  blind.items[2].review=review;
  const m=score(report,blind);
  assert.equal(m.incomplete.n,1);
  assert.equal(m.schema.n,2);
  assert.equal(m.pending,1);
  assert.deepEqual(m.confusion,{tp:0,fp:1,fn:1,tn:0});
  assert.equal(m.before.full.n,1);
  assert.equal(m.after.full.n,0);
  assert.equal(m.after.constraints.fn,2);
  assert.equal(m.after.writeRisk.n,1);
  assert.equal(m.before.budget.d,0);
  blind.items[1].message='altered';
  assert.throws(()=>score(report,blind));
});
