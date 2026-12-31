import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { currentExplore } from '../scripts/current-explore.mjs';
import { beginTripAgent, runTripAgent } from '../public/trip-agent.js';
import { compareVisits } from '../public/chat-comparison.js';
import { branchEvidence, priceDetails } from '../public/chat-evidence.js';
import { vietnamese } from '../public/chat-routing.js';
import { createTripStore } from '../public/trips.js';
import { wallMinute } from '../public/calendar.js';

function snapshot(date='2026-12-21') {
  const db=currentExplore(()=>Date.parse(date+'T09:00:00Z'));
  try {return db.publicSnapshot().places;} finally {db.close();}
}
const places=snapshot();
const cards=[places[45],places[11],places[44]].map(({id,name})=>({id,name}));
const visits=[6,11,3].map((i,j)=>({id:'v'+j,placeId:places[i].id,start:j*120,title:places[i].name}));
const compare=(text,options=cards)=>compareVisits(vietnamese(text),{events:visits.toReversed()},places,null,null,options);

test('2.10a.7 · pin prompts, expected evidence, scoring and D13 order',()=>{
  const read=name=>readFileSync(new URL('../scripts/w3/answers/'+name,import.meta.url));
  const hash=name=>createHash('sha256').update(read(name)).digest('hex');
  assert.equal(hash('locked.sha256'),'801b7d818dcf7a8d85a2eb7bbd6ca4e65911c8175a57a78ff2a3da18536d89b3');
  for(const line of read('locked.sha256').toString().trim().split('\n')) {
    const [value,file]=line.split('  ');
    assert.equal(hash(file),value);
  }
  assert.deepEqual(places.map(p=>p.id),JSON.parse(read('../journeys/ids.json')));
});

test('branch name, street and displayed order must agree independently of the draft',()=>{
  assert.deepEqual(compare('So sánh địa chỉ Cà Phê AnAn Hàng Buồm với Lý Quốc Sư').ids,[cards[2].id,cards[0].id]);
  assert.deepEqual(compare('So sánh giá thẻ cuối với thẻ số 1').ids,[cards[2].id,cards[0].id]);
  const scheduled=compare('So sánh giá lượt ghé cuối với lượt ghé đầu');
  assert.deepEqual(scheduled.referenceOptions.map(o=>o.visitId),['v2','v0']);
  for (const text of ['So sánh giá hai điểm đầu','So sánh giá hai thẻ đầu trong lịch',
    'So sánh thẻ thứ ba và thẻ thứ 9 về giá','So sánh giá Cà Phê AnAn 999 Hàng Buồm và Bún Chả Ta',
    'So sánh giá thẻ đầu và thẻ thứ hai và thẻ cuối']) {
    assert.match(compare(text).reply,/\?/u,text);
    assert.ok(!compare(text).ids);
  }
});

test('an attributed feature is not evidence about the other branch or a suggestion',()=>{
  const result=compare('So sánh thẻ thứ hai với thẻ đầu về độ yên tĩnh');
  const lines=result.reply.split('\n');
  assert.ok(lines[0].includes(places[11].explore.features.find(f=>f.id==='quiet').url));
  assert.match(lines[1],/Chưa.*Yên tĩnh/i);
  assert.doesNotMatch(lines[1],/https/);
  for (const message of ['Nguồn học tập?', 'Nguồn về thang máy?', 'Nguồn nói có Wi-Fi?'])
    assert.doesNotMatch(branchEvidence(places[11],message,'source',null,false,places).reply,/https/);
});

test('source changes, a search result and missing checkedOn cannot become direct evidence',()=>{
  const p=structuredClone(places[11]);
  const prior=branchEvidence(p,'Nguồn yên tĩnh','source').evidenceRef;
  assert.equal(prior.basis,'review');
  p.sources=p.sources.filter(s=>s.url!==prior.sourceId);
  assert.doesNotMatch(branchEvidence(p,'Link?','source',prior).reply,/https/);
  const feature=p.explore.features.find(f=>f.id==='quiet');
  feature.url='https://example.org/search?q=quiet';
  p.sources.push({url:feature.url});
  assert.doesNotMatch(branchEvidence(p,'Nguồn yên tĩnh','source').reply,/https/);
  const other=branchEvidence(places[3],'Nguồn?','source',prior);
  assert.match(other.reply,/Chưa rõ ngày đối chiếu/);
  assert.ok(other.reply.includes(places[3].explore.url) && !other.reply.includes(prior.sourceId));
});

test('admission validity, scope and unit come from the branch snapshot',()=>{
  const fare=places[7].sandboxEvidence.find(f=>f.field==='price');
  const reply=priceDetails(places[7],'ticket').text;
  assert.doesNotMatch(reply,/miễn|giảm|trọn lượt.*50.000/);
  assert.ok(reply.includes(fare.url) && reply.includes(fare.verifiedAt.slice(0,10)));
  assert.doesNotMatch(priceDetails(places[7],'visit').text,/₫|https/);
  for(const invalid of [{unit:'group'},{currency:'EUR'},{per:'group'},{amount:1}]) {
    const p={...places[7],ticket:{...places[7].ticket,...invalid}};
    assert.doesNotMatch(priceDetails(p,'ticket').text,/₫|https/);
  }
  const expired=snapshot('2027-01-02');
  for(const i of [7,21,23,33,34]) assert.doesNotMatch(priceDetails(expired[i],'ticket').text,/₫|https/);
  const pair=compare('So sánh vé Nhà tù Hỏa Lò và Bảo tàng Hồ Chí Minh');
  assert.equal(pair.reply.match(/trọn lượt/g)?.length,1);
  assert.doesNotMatch(pair.reply,/rẻ hơn|đắt hơn/);
});

test('two dated observations from one URL remain separate and no withdrawn source survives',()=>{
  const url='https://example.org/rate';
  const p={id:'p',name:'Test',cost:50000,sources:[{url}],priceEvidence:[
    {url,amount:50000,checkedOn:'2026-11-12'},{url,amount:60000,checkedOn:'2026-11-14'}]};
  const value=priceDetails(p,'visit');
  assert.match(value.text,/mâu thuẫn.*50\.000 ₫\/người.*2026-11-12.*60\.000 ₫\/người.*2026-11-14/);
  p.sources=[];
  assert.doesNotMatch(branchEvidence(p,'Xin link','source',value.evidenceRef).reply,/https|₫/);
});

test('read, reload and undo a manual edit with a confirmed trip and a control trip',async()=>{
  const data=new Map();
  const adapter={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const store=createTripStore(adapter);
  const {id}=store.create(),other=store.create();
  const at=t=>wallMinute('2026-12-24',t);
  store.setCalendarRange(id,at('08:00'),at('20:00'));
  store.setCalendarMode(id,'manual');
  store.setAgentMode(id,'auto');
  store.confirm(id);
  const event={id:'manual',title:'Hẹn',category:'other',start:at('09:00'),end:at('10:00')};
  assert.ok(store.changeCalendar(id,{type:'create',event}).trip);
  const before=store.get(id);
  assert.ok(before.confirmed && before.draft.calendarUndoId);
  let prior={tripId:id,requestId:'pair',referenceOptions:cards};
  for (const text of ['Link thẻ đầu?','Ngày đối chiếu?','Nguồn giá trọn lượt?','Link thẻ thứ tư?']) {
    const state=beginTripAgent(id,text,prior,before.draft.calendar,{catalog:places,allowAutoSave:true});
    const result=await runTripAgent({state,activeTripId:()=>id,catalog:()=>places,getTrip:store.get,model:assert.fail});
    assert.ok(!result.plan && !result.state.autoSave);
    store.saveConversation(id,current=>({...current,agent:result.state,messages:[{author:'demo',text:result.reply}]}));
    const saved=createTripStore(adapter).get(id);
    prior=saved.conversation.agent;
    for (const key of ['confirmed','draft','agentReceipts','agentMode']) assert.deepEqual(saved[key],before[key]);
  }
  const reopened=createTripStore(adapter);
  assert.ok(reopened.undoCalendar(id,before.draft.calendarUndoId));
  assert.deepEqual(reopened.get(id).draft.calendar,before.draft.calendarUndo);
  assert.deepEqual(reopened.get(id).confirmed,before.confirmed);
  assert.deepEqual(reopened.get(other.id),other);
});

test('a branch clarification survives reload without treating an unrelated card as the answer',async()=>{
  const ask=(message,prior)=>{
    const state=beginTripAgent('t',message,prior,{events:visits},{catalog:places,allowAutoSave:true});
    return runTripAgent({state,activeTripId:()=>'t',catalog:()=>places,model:assert.fail});
  };
  const first=await ask('Link Cà Phê AnAn?',{tripId:'t',requestId:'q',adviceOptions:cards});
  assert.match(first.reply,/101 Hàng Buồm.*22 Phố Lý Quốc Sư/);
  const answer=await ask('22 Lý Quốc Sư',JSON.parse(JSON.stringify(first.state)));
  assert.ok(answer.reply.includes(places[45].explore.url));
  assert.ok(!answer.reply.includes(places[44].explore.url));
  assert.ok(!answer.plan && !answer.state.autoSave);
  const fresh=await ask('Link Cà Phê AnAn chi nhánh 101 Hàng Buồm?',first.state);
  assert.ok(fresh.reply.includes(places[44].explore.url));
});

test('a delayed source refresh after changing trips discards the reply',async()=>{
  let active='t';
  const state=beginTripAgent(active,'Link thẻ đầu?',{tripId:'t',requestId:'q',adviceOptions:cards},
    {events:visits},{catalog:places,allowAutoSave:true});
  const result=await runTripAgent({state,activeTripId:()=>active,catalog:()=>places,model:assert.fail,
    refreshCatalog:async()=>{active='other'; return {library:places};}});
  assert.deepEqual(result,{discarded:true});
});

test('a search has no verification date and does not replace the last direct source',()=>{
  const ask=(text,ref)=>branchEvidence(places[11],text,'source',ref);
  const direct=ask('Nguồn yên tĩnh?');
  const search=ask('Link tìm kiếm Threads?',direct.evidenceRef);
  assert.match(search.reply,/threads\.com\/search/);
  const date=ask('Ngày đối chiếu?',search.evidenceRef);
  assert.match(date.reply,/tìm kiếm.*không có ngày đối chiếu/);
  assert.doesNotMatch(date.reply,/2026|https/);
  const restored=ask('URL trực tiếp?',date.evidenceRef);
  assert.equal(restored.evidenceRef.sourceId,direct.evidenceRef.sourceId);
});
