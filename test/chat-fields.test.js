import test from 'node:test';
import assert from 'node:assert/strict';
import { currentExplore } from '../scripts/current-explore.mjs';
import { beginTripAgent, runTripAgent } from '../public/trip-agent.js';
import { branchEvidence } from '../public/chat-evidence.js';
import { compareVisits } from '../public/chat-comparison.js';
import { vietnamese } from '../public/chat-routing.js';

const db=currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
const places=db.publicSnapshot().places;
db.close();
const options=[11,6,3].map(i=>({id:places[i].id,name:places[i].name}));
const prior={tripId:'t',requestId:'q',adviceOptions:options};
async function ask(message,previous=prior,catalog=places) {
  const state=beginTripAgent('t',message,previous,{events:[]},{catalog,allowAutoSave:true});
  const result=await runTripAgent({state,activeTripId:()=>'t',catalog:()=>catalog,model:assert.fail});
  assert.ok(!result.plan && !result.state.autoSave);
  return result;
}

test('a brand with several branches needs a street, then answers hours and map together',async()=>{
  const first=await ask('Cà Phê AnAn mở cửa lúc nào?');
  assert.match(first.reply,/chi nhánh/);
  const next=await ask('AnAn Hàng Buồm, cho mình giờ mở cửa và bản đồ',first.state);
  assert.equal(next.state.focusId,places[44].id);
  assert.match(next.reply,/08:00.*23:00/s);
  assert.ok(next.reply.includes(places[44].explore.url));
});

test('venue names are not attributes and conflicting hours stay separate from seating',()=>{
  const {reply}=branchEvidence(places[69],'Pho Gia Truyen có chỗ ngồi ngoài trời và giờ mở cửa thế nào?', 'price',null,false,places);
  assert.match(reply,/mâu thuẫn/);
  assert.match(reply,/chỗ ngồi ngoài trời/i);
  assert.doesNotMatch(reply,/giá/i);
});

test('comparison uses all requested facts at each branch and preserves order',()=>{
  const pair=compareVisits(vietnamese('So sánh Tổ Chim Xanh và Tranquil về sân thượng, đọc sách và yên tĩnh'),{events:[]},places);
  assert.deepEqual(pair.ids,[places[56].id,places[11].id]);
  assert.match(pair.reply,/bài viết cũ/i);
  assert.match(pair.reply,/Tranquil.*chưa.*sân thượng/i);
  const air=compareVisits(vietnamese('So sánh thẻ thứ ba với thẻ thứ hai về máy lạnh và wifi'),{events:[]},places,null,null,options);
  assert.match(air.reply,/Bún Chả Ta.*chưa.*Wi-Fi/i);
  assert.match(air.reply,/The Hanoi Social Club.*đủ/i);
});

test('a combined amount and source request preserves both the amount and field provenance',()=>{
  const {reply}=branchEvidence(places[33],'Giá vé bao nhiêu và lấy từ nguồn nào?', 'source');
  assert.match(reply,/40\.000.*Biểu phí.*2026-12-18/);
  assert.doesNotMatch(reply,/Giờ theo/);
  const night=branchEvidence(places[7],'Giá vé tham quan ban đêm?', 'price');
  assert.match(night.reply,/chưa.*đêm/i);
  assert.doesNotMatch(night.reply,/50\.000|https/);
});

test('a quoted amount is not a street number and a missing unit cannot be inferred',async()=>{
  const place={id:'m',name:'Bếp Mộc',sources:[{url:'https://example.org/menu',note:'Bánh cuốn · 65.000 ₫.'}],
    topicEvidence:[{kind:'topic',basis:'offer',sourceUrl:'https://example.org/menu',label:'Bánh cuốn'}]};
  const answer=await ask('Bếp Mộc 65 nghìn một suất có nguồn giá không?',null,[place]);
  assert.equal(answer.state.focusId,place.id);
  assert.match(answer.reply,/đơn vị/);
  assert.doesNotMatch(answer.reply,/https|65.000.*suất/);
});

test('a card ordinal survives a new pair, while a weekday still selects hours',async()=>{
  const pair={tripId:'t',requestId:'pair',referenceOptions:[options[1],options[0]],initialOptions:options};
  const message='Trên thẻ thứ hai ban đầu, có cả Wi-Fi lẫn máy lạnh không?';
  const state=beginTripAgent('t',message,pair,{events:[]},{catalog:places,readIntent:'detail',allowAutoSave:true});
  const result=await runTripAgent({state,activeTripId:()=>'t',catalog:()=>places,model:assert.fail});
  assert.equal(result.state.focusId,options[1].id);
  assert.match(result.reply,/Wi-Fi.*Điều hòa/);
  assert.ok(!result.plan && !result.state.autoSave);
  assert.ok(!result.reply.includes('https://'));
});

test('generic price clarification depends on available scopes, not order of offers',async()=>{
  const place={id:'p',name:'Bếp Mộc',sources:[],topicEvidence:[]};
  for (const [label,note] of [['Workshop gốm','Workshop gốm 180.000 ₫/người.'],['Bánh cuốn','Bánh cuốn 40.000 ₫/suất.']]) {
    const url='https://example.org/'+place.sources.length;
    place.sources.push({url,note});
    place.topicEvidence.push({kind:'topic',basis:'offer',label,sourceUrl:url});
  }
  const question=await ask('Bếp Mộc giá bao nhiêu?',null,[place]);
  assert.match(question.reply,/muốn hỏi.*\?/);
  assert.doesNotMatch(question.reply,/₫|https/);
  const both=await ask('Bếp Mộc giá một suất và giá workshop bao nhiêu?',null,[place]);
  assert.match(both.reply,/40\.000 ₫\/suất.*180\.000 ₫\/người/);
  const source=await ask('Gửi link nguồn đó',both.state,[place]);
  assert.match(source.reply,/nào\?/);
  assert.doesNotMatch(source.reply,/https/);
});

test('matching feature sources are deduplicated and withdrawn evidence is never reused',()=>{
  const p=structuredClone(places[11]);
  const message='Nguồn về đọc sách và làm việc ở đây?';
  const reply=branchEvidence(p,message,'source',null,false,places).reply;
  assert.equal(reply.match(/https:/g)?.length,1);
  const url=p.explore.features.find(f=>f.id==='reading').url;
  assert.ok(reply.includes(url));
  p.sources=p.sources.filter(s=>s.url!==url);
  const withdrawn=branchEvidence(p,message,'source',null,false,places).reply;
  assert.doesNotMatch(withdrawn,/https:|Có đủ/);
});

test('a description tag does not supply a verified URL for a specific amenity',()=>{
  const p=places[6];
  const detail=branchEvidence(p,'Có điều hòa không?','detail',null,false,places);
  assert.match(detail.reply,/Điều hòa/);
  const source=branchEvidence(p,'Cho link nguồn','source',detail.evidenceRef,false,places);
  assert.doesNotMatch(source.reply,/https:/);
});

test('price as a citation subject differs from requesting both fields',()=>{
  const p=places[33];
  const link=branchEvidence(p,'Xin nguồn giá vé người lớn','source');
  assert.doesNotMatch(link.reply,/40\.000/);
  assert.ok(link.reply.includes(p.explore.reference.url));
  const both=branchEvidence(p,'Giá vé người lớn và nguồn?','source',link.evidenceRef);
  assert.match(both.reply,/40\.000/);
  assert.ok(both.reply.includes(p.explore.reference.url));
});
