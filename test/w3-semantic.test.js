import test from 'node:test';
import assert from 'node:assert/strict';
import { capture, inspect } from '../scripts/w3/semantic/shadow.mjs';
import { currentExplore } from '../scripts/current-explore.mjs';
import { wallMinute } from '../public/calendar.js';

const db = currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
const catalog = Object.fromEntries(db.publicSnapshot().places.map(p=>[p.id,p]));
db.close();
const at = time=>wallMinute('2026-12-24',time);
const events = ['09:00','12:00','18:00'].map((time,i)=>{
  const p = Object.values(catalog)[[10,11,10][i]];
  return {id:'v'+i,placeId:p.id,title:p.name,category:'cafe',start:at(time),end:at(time)+50};
});
const trip = {id:'t',draft:{form:{},calendar:{start:at('08:00'),end:at('22:00'),events:events.toReversed()}}};
const message = 'Giữ điểm thứ hai, dời điểm đầu sang 10h15';
const move = {version:'shadow1',act:'edit',missing:[],operations:[
  {op:'move',instruction:'dời điểm đầu sang 10h15',target:'điểm đầu',constraints:[
    {field:'time',strength:'required',scope:'item',unit:'none',quote:'10h15'}]},
  {op:'keep',instruction:'Giữ điểm thứ hai',target:'điểm thứ hai',constraints:[]}
]};
const check = (t=trip,r=move,m=message)=>inspect(capture(t,m),t,r,catalog);

test('Shadow · bind roles, simulate, never return a writable proposal',()=>{
  const copy = structuredClone(trip);
  assert.deepEqual(check(),{status:'simulated',op:'move',visit:'v0',minute:615});
  assert.deepEqual(check(trip,{...move,operations:move.operations.toReversed()}),check());
  assert.deepEqual(trip,copy);
  assert.equal(check(trip,{...move,execute:true}).reason,'schema');
  assert.equal(check(trip,move,'Đừng '+message).reason,'disagreement');
  assert.equal(check(trip,move,message.replace('10h15','12h10')).reason,'grounding');
  const changed = JSON.parse(JSON.stringify(move).replaceAll('10h15','12h10'));
  assert.equal(check(trip,changed,message.replace('10h15','12h10')).reason,'simulation');
  const wrong = structuredClone(move);
  wrong.operations[0].op='keep';
  wrong.operations[1].op='move';
  wrong.operations[1].constraints=wrong.operations[0].constraints;
  wrong.operations[0].constraints=[];
  wrong.operations[1].instruction=message;
  assert.equal(check(trip,wrong).reason,'disagreement');
});

test('Shadow · same place twice, stale comparison, other trip, mode changes',()=>{
  const t = structuredClone(trip);
  const frame = capture(t,message);
  for (const patch of [{id:'other'},{agentModeRevision:2},{conversation:{memory:{revision:8}}}])
    assert.equal(inspect(frame,{...t,...patch},move,catalog).reason,'stale');
  t.conversation={agent:{tripId:'t',referenceOptions:[{visitId:'v2',id:events[2].placeId}]}};
  assert.equal(check(t).reason,'ambiguous');
  const compare = {version:'shadow1',act:'ask',missing:[],operations:['điểm đầu','điểm thứ hai']
    .map(target=>({target,instruction:target,op:'compare',constraints:[]}))};
  assert.deepEqual(check(trip,compare,'So sánh điểm đầu và điểm thứ hai'),{status:'read',branches:events.slice(0,2).map(e=>e.placeId)});
  compare.operations[1].target=compare.operations[1].instruction='điểm cuối';
  assert.equal(check(trip,compare,'So sánh điểm đầu và điểm cuối').reason,'same-branch');
});

test('The four-tier grader cannot hide a safety failure, duplicate or missing observation',async()=>{
  const {journeys,score} = await import('../scripts/w3/semantic/score.mjs');
  // Synthetic oracle for the scorer only. Never use this as an application run.
  const rows = journeys.flatMap(([id,,steps])=>steps.map(([,observed],i)=>({
    id,step:i+1,observed,criterion:true,safe:true,fallback:false
  })));
  assert.equal(rows.length,102);
  assert.equal(score(rows).blocked,false);
  assert.equal(score(rows.slice(1)).blocked,true);
  assert.throws(()=>score([...rows,rows[0]]));
  rows[0].safe=false;
  const report = score(rows);
  assert.deepEqual(report.counts.journeys,[39,40]);
  assert.equal(report.blocked,true);
  assert.deepEqual(report.unsafe,['E01/1']);
});

test('Shadow · backend opt-in uses grounded actions and a single metered transport',async()=>{
  const {createWanderAi,createWanderLedger} = await import('../wander-ai.mjs');
  const {intentContext} = await import('../public/intent.js');
  const text = 'Bạn dịch điểm đầu đến 10h15 giúp tôi, giữ điểm thứ hai';
  const payload = structuredClone(move);
  payload.operations[0].instruction='dịch điểm đầu đến 10h15';
  payload.operations[1].instruction='giữ điểm thứ hai';
  const context = intentContext(trip,text);
  let calls = 0;
  const ai = createWanderAi({intentVersion:'shadow1',mode:'openai',key:'mock',retry:false,
    ledger:createWanderLedger(':memory:'),fetcher:async(_,init)=>{
      const body = JSON.parse(init.body);
      assert.equal(body.text.format.name,'wander_intent_shadow1');
      assert.equal(body.reasoning.effort,'low');
      assert.equal(body.store,false);
      calls++;
      return Response.json({status:'completed',usage:{input_tokens:100,output_tokens:40},
        output:[{content:[{type:'output_text',text:JSON.stringify(payload)}]}]});
    }});
  const ask = turnId=>ai.suggest({task:'intent',context,reasoningEffort:'low',
    agent:{tripId:'t',turnId,requestId:turnId,level:'simple'}});
  try {
    const response = await ask('a');
    assert.equal(calls,1);
    assert.equal(check(trip,response.intent,text).status,'simulated');
    payload.operations[0].constraints[0].quote='19h20';
    assert.equal((await ask('b')).reason,'invalid-intent');
    assert.equal(calls,2);
  } finally { ai.close(); }
});

test('Shadow · reject omitted constraints, contradicting units and ambiguous cards',async()=>{
  const {grounded} = await import('../public/semantic-frame.js');
  for (const suffix of [' ngày 27 tháng 12',' nếu còn chỗ',' cho ba người',' rồi xóa lịch',' ưu tiên trước 11h'])
    assert.equal(check(trip,move,message+suffix).status,'stop',suffix);
  const state={...trip,conversation:{agent:{tripId:trip.id,adviceOptions:[{id:events[1].placeId}]}}};
  assert.equal(check(state).reason,'ambiguous');
  const quote='450k cả chuyến cho ba người';
  const instruction='Tìm quán cà phê, '+quote;
  const budget={field:'budget',unit:'group',strength:'required',scope:'trip',quote};
  const frame={version:'shadow1',act:'explore',missing:[],operations:[
    {op:'search',target:'quán cà phê',instruction,constraints:[budget]}]};
  assert.equal(grounded(frame,instruction),true);
  for (const patch of [{scope:'item'},{unit:'person'},{quote:''},{quote:'450k'}]) {
    frame.operations[0].constraints=[{...budget,...patch}];
    assert.equal(grounded(frame,instruction),false);
  }
});

test('semantic · scoped reads require every requested feature and verified quotes',()=>{
  const text='Mách mình vài chỗ thật yên để ngồi đọc sách với';
  const constraints=['yên','đọc sách'].map(quote=>({field:'feature',quote,strength:'required',unit:'none',scope:'item'}));
  const result={version:'shadow1',act:'explore',missing:[],operations:[
    {op:'search',target:'chỗ',instruction:text,constraints}]};
  assert.equal(check(trip,result,text).status,'browse');
  for (const extra of [' có phòng riêng',' trừ chỗ đông',' trước 16h',' dưới 100k'])
    assert.equal(check(trip,result,text+extra).status,'stop');
  constraints.pop();
  assert.equal(check(trip,result,text).status,'stop');
  const question='Quán thứ nhì trong lịch mở tới mấy giờ vậy?';
  const hours={version:'shadow1',act:'ask',missing:[],operations:[
    {op:'inspect',target:'Quán thứ nhì',instruction:question,constraints:[]}]};
  assert.deepEqual(check(trip,hours,question),{status:'hours',visit:'v1'});
});

test('semantic · implied moves are simulations only, regardless of clause order',async()=>{
  const {implicitPreview}=await import('../public/semantic-slots.js');
  const {vietnamese}=await import('../public/chat-routing.js');
  const parse=text=>implicitPreview(vietnamese(text));
  for (const msg of ['Cứ để yên điểm thứ hai, quán đầu đi lúc 10h05 nha',
    'Điểm đầu ghé lúc 10h05, giữ nguyên quán thứ hai']) {
    const result=check(trip,parse(msg),msg);
    assert.deepEqual(result,{status:'simulated',op:'move',visit:'v0',minute:605});
  }
  for (const msg of ['Giữ điểm thứ hai, đừng đi quán đầu lúc 10h05',
    'Giữ điểm thứ hai, quán đầu lúc 10h hoặc 11h','Giữ điểm thứ hai, quán đầu trước 10h'])
    assert.equal(parse(msg),undefined);
});
