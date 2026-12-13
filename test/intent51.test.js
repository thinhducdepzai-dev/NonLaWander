import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,existsSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {createWanderLedger,maxCallCost} from '../wander-ai.mjs';
import {run,mock,probeCap} from '../scripts/intent/pilot.mjs';

function setup(){
  const path=join(mkdtempSync(join(tmpdir(),'test51-')),'test.db');
  createWanderLedger(path).close();
  let calls=0;
  const go=(options={})=>run({path,sha:'abc',fetcher:()=>{calls++;return mock();},...options});
  const db=new DatabaseSync(path);
  const attempts=()=>db.prepare('SELECT count(*) n FROM wander_ai_attempts').get().n;
  const report=()=>JSON.parse(readFileSync(path+'.intent51.json')).records;
  return {path,go,db,calls:()=>calls,attempts,report};
}

test('9 + 15 + 0, 25 blocked, usage, ranking excluded',async()=>{
  const x=setup();
  assert.equal(await x.go({stop:9}),9);
  assert.equal(x.calls(),9);
  assert.equal(await x.go({resume:true}),24);
  assert.equal(await x.go({resume:true}),24);
  assert.equal(x.calls(),24);
  assert.equal(x.attempts(),24);
  assert.equal(probeCap(x.path),'attempt-limit');
  assert.equal(x.attempts(),24);
  assert(x.report().every(r=>r.valid&&r.reasoning===120&&r.spent===2430&&r.unknown===0));
});
test('hash, path, model and code pin',async()=>{
  const x=setup();
  await assert.rejects(x.go({raw:'broken'}));
  await x.go({stop:0});
  await assert.rejects(x.go({resume:true,sha:'other'}));
  await assert.rejects(x.go({resume:true,path:x.path+'missing'}));
  assert(!existsSync(x.path+'missing'));
  copyFileSync(x.path,x.path+'copy');
  await assert.rejects(x.go({resume:true,path:x.path+'copy'}));
  x.db.exec("UPDATE intent51_meta SET pin=replace(pin,'gpt','other')");
  await assert.rejects(x.go({resume:true}));
  assert.equal(x.calls(),0);
});
test('process lock prevents a second runner',async()=>{
  const x=setup();
  await x.go({stop:1,fetcher:()=>{
    const child=spawnSync(process.execPath,['--input-type=module','-e',`
      import {run,mock} from './scripts/intent/pilot.mjs';
      await run({path:${JSON.stringify(x.path)},sha:'abc',resume:true,fetcher:mock});
    `],{encoding:'utf8'});
    assert.match(child.stderr,/locked/);
    return mock();
  }});
  assert.equal(x.attempts(),1);
});
for(const phase of ['sent','settled'])test('abrupt exit '+phase,async()=>{
  const x=setup();
  const child=spawnSync(process.execPath,['--input-type=module','-e',`
    import {run,mock} from './scripts/intent/pilot.mjs';
    await run({path:${JSON.stringify(x.path)},sha:'abc',
      fetcher:()=>{if('${phase}'==='sent')process.exit(77);return mock()},afterCommit:()=>process.exit(77)});
  `]);
  assert.equal(child.status,77);
  assert.equal(x.attempts(),1);
  if(phase==='sent'){
    await assert.rejects(x.go({resume:true}));
    assert.equal(x.report()[0].unknown,maxCallCost);
    assert.equal(x.calls(),0);
  }else{
    await x.go({resume:true});
    assert.equal(x.calls(),23);
    assert.equal(x.report()[0].spent,2430);
  }
});
for(const kind of [400,401,403,408,429,500,502,503,504,'timeout','network','read','missing'])test('one attempt '+kind,async()=>{
  const x=setup();
  let sends=0;
  await assert.rejects(x.go({fetcher:()=>{
    sends++;
    if(kind==='network')throw new TypeError();
    if(kind==='timeout')throw new DOMException('timeout','TimeoutError');
    if(kind==='read')return {ok:true,status:200,json:()=>{throw new TypeError()}};
    if(kind==='missing')return Response.json({status:'completed',output:[]});
    return new Response(null,{status:kind});
  }}));
  await assert.rejects(x.go({resume:true}));
  assert.equal(sends,1);
  assert.equal(x.calls(),0);
  assert.equal(x.attempts(),1);
  assert.equal(x.report()[0].unknown,maxCallCost);
});
test('pilot limit while global balance remains',async()=>{
  const x=setup();
  await assert.rejects(x.go({fetcher:()=>Response.json({status:'incomplete',usage:{input_tokens:300000,output_tokens:900}})}),/budget/);
  assert.equal(x.attempts(),1);
});
for(const first of ['pilot','wander'])test('shared budget '+first+' first',async()=>{
  const x=setup();
  const other=createWanderLedger(x.path);
  other.reserve('chat','openai',44000000);
  if(first==='wander'){
    other.reserve('chat','openai',maxCallCost);
    await assert.rejects(x.go(),/budget/);
    assert.equal(x.calls(),0);
  }else{
    await x.go({stop:1,fetcher:()=>{
      assert.equal(other.reserve('chat','openai',maxCallCost),null);
      return mock();
    }});
    assert(other.reserve('chat','openai',maxCallCost));
  }
  other.close();
});
for(const kind of ['refusal','output-json','invalid-intent','output-token-limit','response-incomplete'])test(kind,async()=>{
  const x=setup();
  await x.go({stop:1,fetcher:()=>Response.json({status:['output-token-limit','response-incomplete'].includes(kind)?'incomplete':'completed',
    incomplete_details:{reason:kind==='output-token-limit'?'max_output_tokens':'other'},usage:{input_tokens:500,output_tokens:90},
    output:[{content:[kind==='refusal'?{type:'refusal'}:{type:'output_text',text:kind==='output-json'?'{':'{}'}]}]})});
  assert.equal(x.report()[0].status,kind);
  assert.equal(x.attempts(),1);
});
