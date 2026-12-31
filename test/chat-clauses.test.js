import test from 'node:test';
import assert from 'node:assert/strict';
import {currentExplore} from '../scripts/current-explore.mjs';
import {vietnamese} from '../public/chat-routing.js';
import {compareVisits,exploreInquiry} from '../public/chat-comparison.js';
import {branchEvidence} from '../public/chat-evidence.js';
import {beginTripAgent,runTripAgent} from '../public/trip-agent.js';

const db=currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
const places=db.publicSnapshot().places;
db.close();
const calendar={events:[]};
const pair=(q,options=[])=>compareVisits(vietnamese(q),calendar,places,null,null,options,true);
const ask=async (q,catalog=places)=>{
  const state=beginTripAgent('t',q,null,calendar,{catalog,allowAutoSave:true});
  const result=await runTripAgent({state,catalog:()=>catalog,activeTripId:()=>'t',model:assert.fail});
  assert.ok(!result.plan && !result.state.autoSave);
  return result.reply;
};

test('different subjects keep their own fields in either order',()=>{
  for (const [a,b] of [[87,92],[92,87]]) {
    const q='Địa chỉ '+places[a].name+' rồi giờ mở cửa '+places[b].name+' nhé';
    const result=pair(q);
    assert.deepEqual(result.ids,[places[a].id,places[b].id]);
    const [first,second]=result.reply.split('\n');
    assert.ok(first.includes(places[a].address));
    assert.doesNotMatch(first,/giờ|https/i);
    assert.match(second,b===87?/23:30/:/11:00.*14:00.*17:00.*22:00/);
  }
});

test('a positive request remains after excluding a named venue and declining URLs',()=>{
  const q='Bỏ qua Puro House. AnAn Hàng Buồm ở đâu, còn Miên Man mở mấy giờ? Khỏi kèm link.';
  const result=pair(q);
  assert.deepEqual(result.ids,[places[44].id,places[87].id]);
  assert.match(result.reply,/101 Hàng Buồm.*\nMiên Man.*23:30/);
  assert.doesNotMatch(result.reply,/https|Puro House/);
});

test('per-card requests preserve order and only attach a map to the requested card',()=>{
  const cards=[places[89],places[11]];
  const result=pair('Ghim bản đồ thẻ thứ hai, còn thẻ đầu cho mình giờ mở cửa',cards);
  assert.deepEqual(result.ids,cards.toReversed().map(p=>p.id));
  assert.deepEqual(result.reply.match(/https?:\/\/\S+/g),[cards[1].explore.url]);
  assert.match(result.reply,/02:00 hôm sau/);
  assert.doesNotMatch(result.reply.split('\n')[0],/22:30/);
});

test('a refused link cannot redirect an address request to source lookup',()=>{
  const q='Miên Man Cafe ở đâu? Không cần đường dẫn.';
  assert.equal(exploreInquiry(vietnamese(q),calendar,places,[],null),'detail');
  const r=branchEvidence(places[87],q,'source');
  assert.match(r.reply,/Ấu Triệu/);
  assert.doesNotMatch(r.reply,/https|đối chiếu/);
});

test('a search query can be discussed and then excluded when returning to the ticket source',()=>{
  const p=places[23];
  const search=branchEvidence(p,'Cho link tìm kiếm Threads','source');
  const info=branchEvidence(p,'Link Threads đó có ngày đối chiếu không? Khỏi gửi lại link','source',search.evidenceRef);
  assert.match(info.reply,/tìm kiếm.*không có ngày/i);
  assert.doesNotMatch(info.reply,/https/);
  const direct=branchEvidence(p,'Gửi nguồn vé người lớn, đừng gửi link tìm kiếm','source',info.evidenceRef);
  assert.ok(direct.reply.includes(p.explore.reference.url));
  assert.doesNotMatch(direct.reply,/threads\.com/);
});

test('a ticket comparison can name the cheaper admission without publishing links',()=>{
  const r=pair('So vé ban ngày Nhà tù Hỏa Lò với vé người lớn Bảo tàng Mỹ thuật Việt Nam, bên nào rẻ hơn? Không kèm link');
  assert.match(r.reply,/Bảo tàng Mỹ thuật Việt Nam[^\n]*rẻ hơn/);
  assert.doesNotMatch(r.reply,/https/);
  const foreign=pair('Vé Nhà tù Hỏa Lò với vé khách quốc tế Bảo tàng Hồ Chí Minh bên nào rẻ hơn?');
  assert.doesNotMatch(foreign.reply,/rẻ hơn/);
});

test('closing comparisons handle explicit next day but never guess a weekday',()=>{
  const r=pair('So giờ đóng cửa Puro House với Miên Man Cafe, nơi nào muộn hơn?');
  assert.match(r.reply,/Puro House[^\n]*muộn hơn/);
  const unknown=pair('So giờ đóng cửa Puro House với Bảo tàng Mỹ thuật Việt Nam, nơi nào muộn hơn?');
  assert.doesNotMatch(unknown.reply,/muộn hơn/);
});

test('conflicting full visit evidence blocks a ceiling and survives a refusal of links',async()=>{
  const priceEvidence=[90000,130000].map(amount=>({amount,url:'https://example.org/'+amount,checkedOn:'2026-12-01'}));
  const place={id:'m',name:'Bếp Mộc',cost:90000,priceEvidence,sources:priceEvidence};
  const reply=await ask('Bếp Mộc dưới 100 nghìn một người cho cả lượt được không? Khỏi kèm link.',[place]);
  assert.match(reply,/mâu thuẫn.*90\.000.*130\.000.*chưa thể xác nhận/is);
  assert.doesNotMatch(reply,/https/);
});

test('a price without a unit and a withdrawn price require different answers',async()=>{
  const url='https://example.org/bun';
  const p={id:'m',name:'Bếp Mộc',sources:[{url,note:'Bún · 60.000 ₫.'}],
    topicEvidence:[{label:'Bún',kind:'topic',basis:'offer',sourceUrl:url}]};
  const q='Bếp Mộc 60 nghìn có phải một suất bún không? Không cần link';
  const unit=await ask(q,[p]);
  assert.match(unit,/thiếu đơn vị/i);
  assert.doesNotMatch(unit,/https/);
  const missing=await ask('Giá một suất bún ở Bếp Mộc có nguồn không, đừng tính giá trọn lượt',[{...p,sources:[]}]);
  assert.match(missing,/chưa.*suất/i);
  assert.doesNotMatch(missing,/https|trọn lượt/);
});
test('a link refusal on one clause does not cancel an explicit map for a different card',()=>{
  const result=pair('Giờ mở cửa và địa chỉ Miên Man, khỏi gửi link. Còn Puro House cho mình ghim bản đồ.');
  const [first,second]=result.reply.split('\n');
  assert.match(first,/Ấu Triệu.*23:30/);
  assert.doesNotMatch(first,/https/);
  assert.ok(second.includes(places[89].explore.url));
  assert.doesNotMatch(second,/02:00/);
});

test('a stale branch in a split request cannot expose its earlier data',()=>{
  const stale=places.map((p,i)=>i===87?{...p,unavailable:true}:p);
  const result=compareVisits(vietnamese('Địa chỉ Miên Man rồi giờ mở cửa Tranquil'),calendar,stale,null,null,[],true);
  assert.ok(!result.ids);
  assert.doesNotMatch(result.reply,/Ấu Triệu|22:30/);
});

test('a money question without source keywords stays read only',async()=>{
  const priceEvidence=[100000,180000].map(amount=>({amount,url:'https://example.org/tariff/'+amount}));
  const reply=await ask('Cả lượt ở Bếp Mộc có dưới 120 nghìn mỗi người không?',[
    {id:'m',name:'Bếp Mộc',priceEvidence,cost:100000,sources:priceEvidence}]);
  assert.match(reply,/mâu thuẫn.*100\.000.*180\.000/);
  assert.match(reply,/chưa thể xác nhận/i);
});
