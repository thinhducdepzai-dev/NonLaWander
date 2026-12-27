import test from 'node:test';
import assert from 'node:assert/strict';
import { exploreIntent, routeChat, vietnamese } from '../public/chat-routing.js';
import { visitEdit } from '../public/chat-visit-edit.js';
import { beginTripAgent, runTripAgent } from '../public/trip-agent.js';
import { wallMinute } from '../public/calendar.js';
import { currentExplore } from '../scripts/current-explore.mjs';
import { searchExplore } from '../public/explore-retrieval.js';

const db = currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
const {places} = db.publicSnapshot();
db.close();
const at = t=>wallMinute('2026-12-24',t);
const calendar = {start:at('08:00'),end:at('22:00'),events:[11,6].map((i,j)=>({
  id:'visit'+i,placeId:places[i].id,title:places[i].name,start:at(j?'09:00':'12:30'),end:at(j?'09:50':'13:20')
}))};
test('read-only browse keeps constraints and does not infer missing evidence',()=>{
  const query = text=>exploreIntent(vietnamese(text))?.query;
  const results = text=>searchExplore(query(text),places).map(p=>p.id);
  assert.deepEqual(new Set(results('Cho tớ xem mấy nơi đọc sách yên tĩnh ở Hà Nội')),
    new Set([places[11].id,places[56].id]));
  assert.deepEqual(results('Cho tôi xem nơi đọc sách có sân trượt tuyết'),[]);
  assert.ok(!query('Cho xem trước dời điểm thứ hai sang 11h'));
});
test('preview strips conversational endings without turning an instruction into a write',()=>{
  const edit = visitEdit('Thử đổi điểm đầu tới 10h35 xem sao',calendar,places);
  assert.ok(!edit.command);
  assert.equal(edit.preview.start,at('10:35'));
  assert.equal(edit.preview.id,'visit6');
});
test('ordinal in a question about hours identifies the visit, not Monday',async()=>{
  const message = 'Điểm thứ hai đến mấy giờ thì đóng cửa?';
  assert.equal(routeChat(message,{}, {visits:calendar.events}).route,'local');
  const state = beginTripAgent('t',message,null,calendar);
  const result = await runTripAgent({state,activeTripId:()=>'t',catalog:()=>places,getTrip:()=>({draft:{calendar}})});
  assert.match(result.reply,/Tranquil.*2026-12-24.*tham khảo.*22:30/);
  assert.ok(!result.plan);
});

test('cancel the request only, never infer undo or remove from this phrasing',()=>{
  for (const text of ['Khoan, hủy đề xuất này nhé','Thôi bỏ yêu cầu vừa rồi đi','Hủy thao tác']) {
    const route = routeChat(text,{undoId:'manual'});
    assert.equal(route.reason,'cancel');
    assert.equal(route.writeEligible,false);
  }
  assert.notEqual(routeChat('Hủy thao tác này được không?').reason,'cancel');
  assert.notEqual(routeChat('Bỏ điểm cuối').reason,'cancel');
});

test('clarify time and keep visits bound when clause order changes',async()=>{
  const {missingTimeQuestion,timeReply}=await import('../public/chat-clarification.js');
  const {ordinalEdit}=await import('../public/chat-visit-edit.js');
  const form=missingTimeQuestion({},vietnamese('Đổi giờ lượt ghé thứ hai giúp tôi'));
  assert.equal(visitEdit(timeReply(form,'14h20 được đấy'),calendar,places).command.id,'visit11');
  assert.ok(!timeReply(form,'14h20 được đấy, bỏ luôn quán kia'));
  const edit = text=>ordinalEdit(vietnamese(text),calendar);
  for (const text of ['Dời lần ghé thứ hai sang 15:10, giữ lần đầu',
    'Để nguyên điểm đầu, chuyển lượt thứ hai đến 15h10'])
    assert.deepEqual(edit(text).command,{type:'move',id:'visit11',start:at('15:10')});
  for (const text of ['Dời điểm đầu sang 15h10, giữ lần đầu',
    'Đừng chuyển điểm đầu đến 15h10','Chuyển điểm cuối đến 15h10 hoặc 16h10'])
    assert.ok(!edit(text)?.command);
});

test('use the actual pair for clarification, require a current schedule for a removal preview',async()=>{
  const {removalChoices,removalPreview}=await import('../public/chat-comparison.js');
  const events=[...calendar.events,{...calendar.events[1],id:'late',start:at('18:00'),end:at('18:50')}];
  const pair=[events[0],events[2]].map(e=>({visitId:e.id,id:e.placeId}));
  const pending=removalChoices(vietnamese('Bỏ điểm thứ hai'),pair,{events});
  assert.deepEqual(pending.ids,['visit11','late']);
  const trial = text=>removalPreview(vietnamese(text),pending,{events});
  assert.equal(trial('Xem thử lượt thứ ba từ đầu lịch').id,'late');
  assert.ok(!trial('Lượt thứ ba'));
  assert.ok(!trial('Xem thử lượt thứ nhất từ đầu lịch'));
  assert.ok(!trial('Đừng xem thử lượt thứ ba từ đầu lịch'));
  events[0].start++;
  assert.ok(!trial('Xem thử lượt thứ ba từ đầu lịch'));
});

test('keep amount, people and scope separate from the draft per-person cap',()=>{
  const {budget}=vietnamese('450k cả chuyến cho ba người');
  assert.equal(budget.unit,'group');
  assert.equal(budget.people,3);
  assert.equal(budget.scope,'trip');
  assert.deepEqual(budget.amounts,[450000]);
  assert.equal(vietnamese('450k cho cả nhóm hay mỗi người').budget.unit,'ambiguous');
  assert.equal(routeChat('Đi chơi tầm 400k').reason,'budget_unit');
});

test('a question comparing opening hours is not a single-visit inquiry',()=>{
  assert.equal(routeChat('Giữa hai quán, bên nào mở cửa sớm hơn?').route,'llm_intent');
  assert.equal(routeChat('Địa điểm nào đóng cửa trễ hơn?',{}, {available:false}).route,'fallback');
  assert.equal(routeChat('Đừng xóa, giữ nguyên').writeEligible,false);
  assert.equal(routeChat('Không đổi món, giữ bữa trưa').reason,'negative');
  assert.equal(routeChat('Không đổi món, chỉ đổi quán').reason,'multiple_intents');
});

test('simulate a gap with both walks and preserve the two anchors',async()=>{
  const {gapPreview,gapRequest}=await import('../public/chat-clarification.js');
  const trip={draft:{calendar:structuredClone(calendar),form:{}}};
  trip.draft.calendar.events[0].start=at('14:30');
  trip.draft.calendar.events[0].end=at('15:20');
  const before=structuredClone(trip);
  const reply=text=>gapPreview(gapRequest(vietnamese(text)),trip,places);
  // One indoor art venue has no hours, the other opens after the gap.
  assert.match(reply('Thêm nghệ thuật trong nhà giữa hai quán đầu'),/Chưa xác nhận/);
  const result=reply('Thêm bảo tàng giữa hai quán đầu');
  assert.match(result,/Giữ nguyên.*Đi bộ khoảng \d+ phút.*đi bộ khoảng \d+ phút.*Chỉ xem trước/);
  assert.match(reply('Chèn lớp học làm gốm trên núi giữa hai lượt ghé cuối'),/Chưa tìm/);
  assert.deepEqual(trip,before);
});

test('P1 · read-only card positions follow the displayed order and never the calendar or focus',async()=>{
  const options=[11,6].map(i=>({id:places[i].id,name:places[i].name,browse:true}));
  const prior={tripId:'t',requestId:'r',browse:true,adviceOptions:options,focusId:options[0].id};
  const ask=(msg,history=options)=>beginTripAgent('t',msg,prior,calendar,
    {allowAutoSave:true,memory:{tripId:'t',requestId:'r',order:{ids:history.map(o=>o.id)}}});
  for (const ref of ['Quán số hai','Cơ sở thứ hai','Thẻ số 2']) {
    for(const order of [options,options.toReversed()]){
      const text=ref+' nằm trên đường nào nhỉ?';
      const state=ask(text,order);
      assert.equal(state.inquiry?.intent,'detail',ref);
      assert.equal(state.inquiry.target.id,order[1].id);
      assert.ok(!state.autoSave);
      const result=await runTripAgent({state,activeTripId:()=>'t',catalog:()=>places,getTrip:()=>({draft:{calendar}})});
      assert.ok(result.reply.includes(places.find(p=>p.id===order[1].id).address));
      assert.ok(!result.plan);
    }
  }
  for(const text of ['Địa chỉ cơ sở thứ năm?', 'Địa chỉ thẻ đầu và quán số hai?', 'Thẻ số hai hay thẻ số ba ở đường nào?'])
    assert.ok(!ask(text).inquiry.target,text);
  assert.equal(ask('Địa chỉ của cơ sở đầu?').inquiry.target.id,options[0].id);
  assert.equal(ask('Địa chỉ quán số hai trong lịch?').inquiry.target.visitId,'visit11');
  assert.ok(!ask('Địa chỉ thẻ số hai trong lịch?').inquiry.target);
});
