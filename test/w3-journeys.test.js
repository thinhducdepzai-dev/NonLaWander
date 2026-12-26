import { comparisonEditQuestion } from '../public/chat-comparison.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { currentExplore } from '../scripts/current-explore.mjs';
import { gradeReply, expectedEvents } from '../scripts/w3/journeys/score.mjs';
import { beginTripAgent, runTripAgent } from '../public/trip-agent.js';
import { topicKey } from '../public/library-topics.js';
import { exploreIntent, vietnamese } from '../public/chat-routing.js';
import { missingTimeQuestion, timeReply } from '../public/chat-clarification.js';

const read = file=>readFileSync(new URL('../scripts/w3/journeys/'+file,import.meta.url),'utf8');
const explore = currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
const {places} = explore.publicSnapshot();
explore.close();

test('W3 journeys · frozen scenarios, no duplicate messages from W3 or Intent batches',()=>{
  for (const row of read('locked.sha256').trim().split('\n')) {
    const [hash,name] = row.split('  ');
    assert.equal(createHash('sha256').update(read(name)).digest('hex'),hash);
  }
  const prior = new Set([...JSON.parse(read('../cases.json')).flatMap(c=>c[3]),
    ...['cases','independent'].flatMap(n=>JSON.parse(read('../../intent/'+n+'.json')).map(c=>c.message))].map(topicKey));
  const journeys = JSON.parse(read('cases.json'));
  assert.equal(new Set(journeys.map(c=>c[0])).size,30);
  for (const [text] of journeys.flatMap(c=>c[3])) assert.ok(!prior.has(topicKey(text)),text);
});

test('W3 journeys · scorer rejects wrong branch, missing citation and wrong visit',()=>{
  const label = {ref:11,fact:'link'};
  for (const url of ['',places[10].explore.url,places[11].explore.url+' https://wrong.invalid']) {
    const {checks} = gradeReply(label,{text:places[11].name+' '+url},places,[]);
    assert.equal(checks.grounded,false);
    assert.equal(checks.url,false);
  }
  const before = [{id:'a',start:540,end:560},{id:'b',start:720,end:740}];
  assert.equal(expectedEvents({visit:1,write:'move',minute:810},before,
    [before[0],{...before[1],start:810,end:830}]),false);
});

test('W3 · a clock alone only completes a pending move, never a question or a second instruction',()=>{
  const form = missingTimeQuestion({},vietnamese('Dời lượt ghé thứ hai'));
  assert.equal(timeReply(form,'14:05 nhé'),'Dời lượt ghé thứ hai sang 14h05');
  for (const text of ['14:05?', 'trước 14h','24:05','14h rồi xóa điểm cuối','không phải 14h','14h hay 15h'])
    assert.equal(timeReply(form,text),undefined);
  assert.equal(timeReply(undefined,'14h'),undefined);
  assert.equal(missingTimeQuestion({},vietnamese('Dời điểm thứ hai?')),undefined);
  assert.equal(exploreIntent(vietnamese('Tìm chỗ có sân thượng giúp tôi')).query,'cho co san thuong');
});

test('W3 · keep a comparison read-only and bind source follow-ups to the last shown pair',async()=>{
  const pair = [places[11],places[3]];
  const base = {tripId:'t',requestId:'r',stages:[],picks:[],referenceOptions:pair.map(({id,name})=>({id,name}))};
  async function ask(message,prior=base,catalog=places) {
    const state = beginTripAgent('t',message,prior,{events:[]},{allowAutoSave:true});
    return runTripAgent({state,activeTripId:()=>'t',catalog:()=>catalog,model:()=>assert.fail()});
  }
  const link = await ask('Cho mình xin link điểm thứ hai');
  assert.ok(link.reply.includes(pair[1].explore.url));
  assert.match((await ask('Ngày đối chiếu nguồn đó?',link.state)).reply,/Chưa rõ ngày đối chiếu.*2026-12-18/i);
  const quiet = await ask('Nguồn nào nói điểm đầu tiên yên tĩnh?',link.state);
  const url = pair[0].explore.features.find(f=>f.id==='quiet').url;
  assert.ok(quiet.reply.includes(url));
  assert.ok((await ask('Đó là trang chính thức à?',quiet.state)).reply.includes(url));
  const removed = await ask('Nguồn đó đâu?',quiet.state,[{...pair[0],sources:[]}]);
  assert.ok(!removed.reply.includes(url));
  for (const question of ['Giá mục thứ ba bao nhiêu tiền?', 'Nguồn điểm thứ tư?',
      'Nguồn điểm thứ nhất và điểm thứ hai?', 'Địa chỉ điểm thứ hai Tranquil Books & Coffee?'])
    assert.match((await ask(question,quiet.state)).reply,/nào/);
  assert.match(quiet.reply,/Review/);
  assert.ok(!(await ask('Áp dụng phương án đó',quiet.state)).plan);
  assert.ok(!(await ask('Link nguồn giá điểm thứ hai?',link.state)).reply.includes(pair[1].explore.url));
});

test('W3 · a position in a comparison cannot silently become a different Visit ID',()=>{
  const visits = ['a','b','a','b'].map((placeId,i)=>({id:'visit-'+i,placeId,start:i+1}));
  const pair = visits.slice(-2).map(({id,placeId})=>({visitId:id,id:placeId}));
  for (const text of ['Xóa điểm thứ hai','Chuyển lượt ghé đầu sang 12h','Dời điểm đó','Giữ điểm thứ nhất, bỏ điểm cuối'])
    assert.match(comparisonEditQuestion(topicKey(text),pair,visits.toReversed()),/thứ mấy/);
  assert.equal(comparisonEditQuestion('xoa diem thu hai',pair,visits.slice(-2)),undefined);
  assert.equal(comparisonEditQuestion('link diem thu hai',pair,visits),undefined);
});
