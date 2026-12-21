import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createWanderLedger,maxCallCost,wanderLimit} from '../wander-ai.mjs';
import {balance,openRun,model} from '../scripts/w3/budget.mjs';
import {prepare,runPairs,mockTransport} from '../scripts/w3/pilot.mjs';
import {intentContext} from '../public/intent.js';
import {visitEdit} from '../public/chat-visit-edit.js';
import {searchExplore} from '../public/explore-retrieval.js';

const frozen=await prepare();
function fixture(transport=mockTransport){
  const path=join(mkdtempSync(join(tmpdir(),'w3-test-')),'usage.sqlite');
  createWanderLedger(path).close();
  const calls=[];
  const opts={...frozen,path,key:'mock',fetcher:async(url,init)=>{
    calls.push(JSON.parse(init.body));
    return transport(url,init);
  }};
  return {opts,calls};
}
test('W3 uses only compact, chronological IDs for calendar ordinal references',()=>{
  const visits=[2,0,1].map(i=>({id:'v'+i,placeId:'p'+i,start:600+60*i,title:'private'}));
  const trip={id:'trip',draft:{calendar:{events:[{id:'other',title:'private'},...visits]}}};
  const c=intentContext(trip,'So sánh hai điểm đầu');
  assert.deepEqual(c.referencedVisits.map(v=>v.visitId),['v0','v1','v2']);
  assert.ok(!JSON.stringify(c).includes('private'));
  assert.deepEqual(intentContext(trip,'Có gì vui?').referencedVisits,[]);
  assert.ok(visitEdit('Dời lượt ghé tới 14h',{events:visits},visits.map(v=>({id:v.placeId,name:v.placeId}))).pending);
  const place={name:'A',explore:{features:[{id:'art',label:'Nghệ thuật'}]}};
  assert.deepEqual(searchExplore('điểm nghệ thuật',[place]),[place]);
  assert.deepEqual(searchExplore('điểm nghệ thuật có sân trượt',[place]),[]);
});
test('W3 six pairs, exact input parity, resume 3+9+0, caps, manifest and locking',async()=>{
  const {opts,calls}=fixture();
  const first=await runPairs(opts,3);
  assert.equal(first.length,3);
  assert.throws(()=>openRun(opts));
  opts.resume=true;
  assert.throws(()=>openRun({...opts,manifest:{}}));
  const run=openRun(opts);
  assert.throws(()=>openRun(opts));
  run.close();
  const rows=await runPairs(opts);
  assert.deepEqual(rows.slice(0,3),first);
  assert.deepEqual(await runPairs(opts),rows);
  assert.equal(calls.length,12);
  assert.equal(balance(opts.path).remaining,wanderLimit-12*2250);
  for(let i=0;i<12;i+=2){
    assert.equal(calls[i].reasoning.effort,'low');
    assert.deepEqual({...calls[i],reasoning:{effort:'medium'}},calls[i+1]);
    assert.equal(calls[i].store,false);
  }
  const done=openRun(opts);
  assert.equal((await done.suggest(opts.plan[0].input)).code,'attempt-limit');
  done.close();
  const db=new DatabaseSync(opts.path);
  db.exec('UPDATE wander_ai_attempts SET amount=0 WHERE id=1');
  db.close();
  assert.throws(()=>openRun(opts));
});
test('W3 no retry, preserve unknown, stop on HTTP, network, invalid model or missing usage',async()=>{
  for(const transport of [
    ...[401,403,408,429,500,502,503,504].map(status=>()=>new Response(null,{status})),
    ()=>{throw new TypeError('network')},()=>{throw new DOMException('timeout','TimeoutError')},
    ()=>new Response('not-json'),()=>Response.json({model}),
    ()=>Response.json({model:'other',usage:{input_tokens:10,output_tokens:1}})
  ]){
    const {opts,calls}=fixture(transport);
    await assert.rejects(runPairs(opts));
    await assert.rejects(runPairs({...opts,resume:true}));
    assert.equal(calls.length,1);
    assert.deepEqual({...balance(opts.path).rows[0]},{state:'unknown',n:1,amount:maxCallCost});
  }
});
test('W3 crash after reserve never resends, resume reads committed receipt without report',async()=>{
  const {opts,calls}=fixture();
  await runPairs(opts,1);
  const db=new DatabaseSync(opts.path);
  db.exec("UPDATE wander_ai_attempts SET state='reserved',amount=606075; UPDATE w3_attempts SET result=NULL");
  db.close();
  await assert.rejects(runPairs({...opts,resume:true}));
  assert.equal(calls.length,1);
  assert.throws(()=>openRun({...opts,path:opts.path+'.missing',resume:true}));
});
test('W3 shared and pilot caps block before transport',async()=>{
  const shared=fixture();
  const ledger=createWanderLedger(shared.opts.path);
  ledger.reserve('chat','openai',wanderLimit-maxCallCost+1);
  ledger.close();
  await assert.rejects(runPairs(shared.opts));
  assert.equal(shared.calls.length,0);
  const {opts,calls}=fixture(()=>Response.json({model,status:'incomplete',usage:{input_tokens:300000,output_tokens:900}}));
  await assert.rejects(runPairs(opts));
  assert.equal(calls.length,1);
  assert.equal(balance(opts.path).remaining,wanderLimit-456075);
});
test('W3 manual chat dedupes turns, permits explicit planning, keeps cumulative cap over restart',async()=>{
  const {opts,calls}=fixture();
  const manual={...opts,manual:true,plan:undefined,manifest:'interactive-v1'};
  const ai=openRun(manual),q=structuredClone(opts.plan[6].input);
  q.agent.requestId='interactive';
  assert.ok((await ai.suggest(q)).options);
  assert.equal((await ai.suggest(q)).code,'attempt-limit');
  const {agent,reasoningEffort,...base}=q;
  assert.ok((await ai.suggest({...base,task:'planning'})).options);
  ai.close();
  const next=openRun(manual);
  for(let i=0;i<4;i++)assert.ok((await next.suggest({...q,agent:{...agent,requestId:'turn-'+i}})).options);
  assert.equal((await next.suggest({...q,agent:{...agent,requestId:'limit'}})).code,'attempt-limit');
  next.close();
  assert.equal(calls.length,6);
});
test('W3 preserves charged response failures and records only safe diagnostics',async()=>{
  for (const [error,output] of [
    ['refusal',[{content:[{type:'refusal',refusal:'sensitive'}]}]],
    ['output-json',[{content:[{type:'output_text',text:'sensitive'}]}]],
    ['unknown-reference',[{content:[{type:'output_text',text:JSON.stringify({version:'v1',intents:['price'],mode:'information',
      targets:[{kind:'recent',ref:'sensitive'}],changes:[],missing:[]})}]}]]
  ]){
    const {opts}=fixture(()=>Response.json({model,status:'completed',output,usage:{input_tokens:10,output_tokens:12}}));
    const [receipt]=await runPairs(opts,1);
    assert.equal(receipt.valid,false);
    assert.equal(receipt.error,error);
    assert.equal(receipt.cost,62);
    assert.ok(!JSON.stringify(receipt).includes('sensitive'));
  }
});
