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

test('P0.5 · a coordinated keep list binds distinct visits and only permits simulation',async()=>{
  const {implicitPreview,reviewPair}=await import('../public/semantic-slots.js');
  const {vietnamese}=await import('../public/chat-routing.js');
  const before=structuredClone(trip);
  const preview='cho tôi xem thử lượt hai ghé lúc 14:35';
  const hold='Giữ nguyên lượt cuối và điểm đầu';
  for (const text of [hold+'; '+preview,preview+', '+hold]) {
    const input=vietnamese(text);
    const frame=implicitPreview(input);
    assert.equal(frame.operations.filter(o=>o.op==='keep').length,2);
    assert.equal(reviewPair(input,trip.draft.calendar,frame),undefined);
    assert.deepEqual(check(trip,frame,text),{status:'simulated',op:'move',visit:'v1',minute:875});
    assert.equal(check(trip,frame,text.replace(' và ',' rồi ')).reason,'disagreement');
    assert.equal(check(trip,frame,text.replace(' và ',' hoặc ')).status,'stop');
  }
  const conflict=hold+', '+preview.replace('lượt hai','điểm đầu');
  assert.equal(check(trip,implicitPreview(vietnamese(conflict)),conflict).reason,'conflict');
  for (const other of ['Giữ điểm cuối, điểm đầu','Giữ điểm cuối rồi điểm đầu',
    'Bỏ lượt cuối và điểm đầu','Giữ điểm cuối và điểm đầu nếu rảnh'])
    assert.equal(implicitPreview(vietnamese(other+', '+preview)),undefined,other);
  assert.deepEqual(trip,before);
});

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

test('semantic · preserve feature strength, aliases and unknown residuals in local and shadow search', async () => {
  const { browseSlots } = await import('../public/semantic-slots.js');
  const { vietnamese } = await import('../public/chat-routing.js');
  const { searchExplore } = await import('../public/explore-retrieval.js');
  const text = 'Mình cần chỗ đọc sách, ưu tiên yên ắng nhé';
  const places = Object.values(catalog);
  const slots = browseSlots(vietnamese(text),places);
  assert.equal(slots?.query,'Đọc sách ưu tiên Yên tĩnh');
  const results = searchExplore(slots.query, places);
  assert.ok(results.length && results.every(p=>p.explore.features.some(f=>f.id==='reading')));
  assert.ok(results[0].explore.features.some(f=>f.id==='quiet'));
  const constraints = ['đọc sách','yên ắng'].map((quote,i)=>({
    quote,field:'feature',scope:'item',unit:'none',strength:i?'preferred':'required'
  }));
  const result={version:'shadow1',act:'explore',missing:[],operations:[
    {op:'search',target:'chỗ',instruction:text,constraints}]};
  assert.deepEqual(check(trip,result,text),{status:'browse',query:slots.query});
  for (const suffix of [' và có lối đi xe lăn',' trừ cà phê',' hoặc trong nhà',' trước 15h',' dưới 50k']) {
    assert.equal(browseSlots(vietnamese(text+suffix),places),undefined);
    assert.equal(check(trip,result,text+suffix).status,'stop');
  }
  constraints[1].strength='required';
  assert.equal(check(trip,result,text).status,'stop');
});

test('semantic · bind ordinal, exact clock span and multiple keep roles without a sentence template', async () => {
  const {implicitPreview}=await import('../public/semantic-slots.js');
  const {vietnamese}=await import('../public/chat-routing.js');
  for (const [msg,minute] of [
    ['Giữ điểm thứ hai và điểm đầu ghé lúc 10:05',605],
    ['Điểm đầu ghé lúc mười giờ rưỡi còn điểm thứ hai giữ nguyên',630],
    ['Điểm cuối để nguyên, giữ điểm thứ hai, quán đầu đi lúc 10h05 nha',605],
    ['Giu diem thu hai; quan dau ghe luc 10h05',605],
  ]) {
    const result=implicitPreview(vietnamese(msg));
    assert.ok(result,msg);
    assert.deepEqual(check(trip,result,msg),{status:'simulated',op:'move',visit:'v0',minute},msg);
  }
  for (const suffix of [' nếu tiện',' và bỏ quán đầu',' và quán cuối lúc 11h',' hoặc 10h30',' ngày mai']) {
    const msg='Giữ điểm thứ hai và điểm đầu ghé lúc 10:05'+suffix;
    assert.equal(implicitPreview(vietnamese(msg)),undefined,msg);
  }
});

test('shadow · a quoted verb alone does not validate contradictory roles or a dropped condition', () => {
  for (const suffix of [' và xóa luôn',' miễn là còn chỗ',' trễ hơn bình thường']) {
    const result=structuredClone(move);
    result.operations[0].instruction+=suffix;
    assert.equal(check(trip,result,message+suffix).status,'stop',suffix);
  }
});

test('P4 · local review needs one distinct held visit and one explicit motion, even in auto mode',async()=>{
  const {implicitPreview,reviewPair}=await import('../public/semantic-slots.js');
  const {vietnamese}=await import('../public/chat-routing.js');
  const pair=(text,calendar=trip.draft.calendar)=>{
    const input=vietnamese(text);
    const frame=implicitPreview(input);
    return frame && reviewPair(input,calendar,frame);
  };
  const request='Cứ để yên điểm thứ hai, quán đầu đi lúc 10h05 nha';
  for (const text of [request,'Lượt đầu ghé lúc 10:05, giữ nguyên điểm hai']) {
    const {move,keep}=pair(text);
    assert.equal(move.id,'v0');
    assert.equal(keep.id,'v1');
    assert.deepEqual(check(trip,implicitPreview(vietnamese(text)),text),{status:'simulated',op:'move',visit:'v0',minute:605});
  }
  for (const text of [request+'?',request+' nếu được', request.replace('đi lúc','lúc'),
    request.replace('10h05','9h'), request.replace('đi lúc','đừng đi lúc'),
    request.replace('đầu','thứ hai'),request.replace('đầu','thứ tám'),request+', giữ điểm cuối'])
    assert.equal(pair(text),undefined,text);
  for (const patch of [{fixed:true},{category:'sight'}]) {
    const calendar=structuredClone(trip.draft.calendar);
    Object.assign(calendar.events.find(e=>e.id==='v0'),patch);
    assert.equal(pair(request,calendar),undefined);
  }
});

test('P0 · relative occurrences belong to the displayed group, not the full itinerary',async()=>{
  const {implicitPreview,reviewPair}=await import('../public/semantic-slots.js');
  const {vietnamese}=await import('../public/chat-routing.js');
  const {repeatScope}=await import('../public/semantic-frame.js');
  const t=structuredClone(trip);
  const calendar=t.draft.calendar;
  // Repeated branch at global positions two and three, other visits on both sides.
  calendar.events.push({...events[1],id:'outside',placeId:Object.keys(catalog)[11],start:at('20:00'),end:at('20:30')});
  calendar.events.find(e=>e.id==='v1').placeId=events[0].placeId;
  calendar.events.find(e=>e.id==='v0').placeId=Object.keys(catalog)[6];
  const msg='Giữ lần ghé đầu, chuyển lần ghé sau cùng tới 17h35';
  const input=vietnamese(msg);
  const frame=implicitPreview(input);
  assert.ok(frame);
  assert.equal(reviewPair(input,calendar,frame),undefined);
  assert.equal(check(t,frame,msg).status,'stop');
  const snapshot=capture(t,msg).snapshot;
  t.conversation={messages:[{progressId:snapshot.id},{}],repeatGroup:{snapshot,ids:['v1','v2']}};
  const pair=()=>reviewPair(input,calendar,frame,repeatScope(t));
  assert.equal(pair().keep.id,'v1');
  assert.equal(pair().move.id,'v2');
  assert.deepEqual(check(t,frame,msg),{status:'simulated',op:'move',visit:'v2',minute:1055});
  for(const ids of [[],['v1'],['v2','v1'],['v1','outside'],['v1','gone']]) {
    t.conversation.repeatGroup.ids=ids;
    assert.equal(pair(),undefined);
    assert.equal(check(t,frame,msg).status,'stop');
  }
  t.conversation.repeatGroup.ids=['v1','v2'];
  t.agentMode='auto';
  assert.equal(pair(),undefined);
  t.agentMode='ask';
  t.conversation.messages.push({},{});
  assert.equal(pair(),undefined);
});

test('P0.3 · the last successful simulated move scopes a time acknowledgement, never a write',async()=>{
  const {matchesMovePreview}=await import('../public/semantic-frame.js');
  const t=structuredClone(trip);
  const command={type:'move',id:'v0',start:at('10:15')};
  const snapshot=capture(t,'').snapshot;
  t.conversation={messages:[{progressId:snapshot.id},{}],movePreview:{snapshot,command}};
  assert.ok(matchesMovePreview(t,command));
  assert.ok(!matchesMovePreview(t,{...command,id:'v2'}),'same place, different visit');
  assert.ok(!matchesMovePreview(t,{...command,start:command.start+5}));
  assert.ok(!matchesMovePreview({...t,id:'another'},command));
  assert.ok(!matchesMovePreview({...t,agentModeRevision:1},command));
  assert.ok(!matchesMovePreview({...t,draft:{...t.draft,calendarUndoId:'other'}},command));
  t.conversation.messages.push({},{});
  assert.ok(!matchesMovePreview(t,command));
});

test('P0.4 · preserve the scope of prohibitions and surface actual calendar conflicts',async()=>{
  const {implicitPreview,reviewPair}=await import('../public/semantic-slots.js');
  const {vietnamese}=await import('../public/chat-routing.js');
  for(const keep of ['Đừng đụng vào điểm hai','Đừng sửa lượt thứ hai','Đừng chạm tới lượt hai']){
    const msg=keep+', chuyển điểm đầu tới 12h10';
    const input=vietnamese(msg);
    const frame=implicitPreview(input);
    assert.ok(frame,msg);
    assert.equal(reviewPair(input,trip.draft.calendar,frame),undefined);
    const result=check(trip,frame,msg);
    assert.equal(result.reason,'simulation');
    assert.match(result.issue,/trùng giờ/);
  }
  for(const tail of [' được không',' có bị trùng không?',' ổn không']){
    const msg='Điểm đầu chuyển tới 10h05 còn giữ nguyên lượt hai'+tail;
    const input=vietnamese(msg);
    const frame=implicitPreview(input);
    assert.ok(frame,msg);
    assert.equal(reviewPair(input,trip.draft.calendar,frame),undefined);
    assert.deepEqual(check(trip,frame,msg),{status:'simulated',op:'move',visit:'v0',minute:605});
  }
});
