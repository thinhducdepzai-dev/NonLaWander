import test from 'node:test';
import assert from 'node:assert/strict';
import {intakeTurn} from '../public/trip-intake.js';
import {journeys} from '../scripts/w3/semantic/score.mjs';
import { createBrowserTripStore, createTripStore } from '../public/trips.js';
import { intakeLimits, planningForm, planningOptionRequest } from '../public/calendar-planning.js';
import { wallMinute } from '../public/calendar.js';

const places=[{explore:{features:[{id:'quiet',label:'Yên tĩnh'},{id:'art',label:'Nghệ thuật'}]}}];
const turn=(s,m)=>intakeTurn(s,m,places);
test('Home · separate group total and daily lower bounds',()=>{
  const replies=[];
  for(const [msg] of journeys.find(([id])=>id==='X08')[2]) replies.push(turn(replies.at(-1)?.state,msg));
  const [a,b,c,d]=replies;
  assert.equal(a.state.start,undefined);
  assert.equal(b.state.people,2);
  assert.deepEqual(c.state.budget,{amount:800000,unit:'group'});
  assert.deepEqual(c.state.starts,[540,540]);
  assert.deepEqual(d.state.starts,[540,660]);
  assert.match(d.reply,/Nghệ thuật.*\n.*Yên tĩnh/);
});
test('Home · invalid dates, ambiguous money and out-of-range days',()=>{
  assert.ok(!turn(null,'31/02/2027 đến 02/03/2027 từ 9h đến 18h').state.start);
  const {state}=turn(null,'31/12/2026 đến 01/01/2027 từ 8h đến 17h, 3 người');
  assert.deepEqual(state.starts,[480,480]);
  for(const msg of ['Ngày 3 bắt đầu 10h','Ngày 2 bắt đầu 19h','400k','Ngày 2 trước 10h'])
    assert.deepEqual(turn(state,msg).state,state);
});

test('a duration does not determine who pays',()=>{
  const {state}=turn(null,'11/04/2027 đến 12/04/2027 từ 9h đến 18h, hai người');
  assert.equal(turn(state,'800k cả hai ngày').state.budget,undefined);
  assert.equal(turn(state,'800k cả hai ngày mỗi người').state.budget.unit,'person');
});

test('intake · a calendar veto is scoped to saving, never to another day or to a negated clock',()=>{
  const first=turn(null,'11/04/2027 đến 13/04/2027 từ 9h đến 18h, hai người');
  const change='Ngày ba bắt đầu lúc 11 giờ rưỡi';
  for (const text of [change+'; chưa chốt lịch nhé','Đừng ghi bản nháp, '+change,
    'Khoan áp dụng lịch. '+change]) {
    const next=turn(first.state,text);
    assert.equal(next.ready,true,text);
    assert.deepEqual(next.state.starts,[540,540,690]);
    assert.deepEqual(first.state.starts,[540,540,540]);
  }
  for (const text of ['Ngày ba đừng bắt đầu lúc 11 giờ, chưa chốt lịch',
    'Đừng lưu lịch nếu ngày ba bắt đầu lúc 11 giờ',change+', đừng lưu lịch trừ khi có vé',
    'Ngày hai và ngày ba bắt đầu lúc 11 giờ',change+', không lưu lịch, dời ngày đầu']) {
    const next=turn(first.state,text);
    assert.equal(next.ready,false,text);
    assert.deepEqual(next.state,first.state,text);
  }
});

test('setup preview is isolated and only the reviewed revision can be used',async()=>{
  const data=new Map();
  const store=createTripStore({setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null});
  const {id}=store.create(),other=store.create();
  const first=turn(null,'11/04/2027 đến 12/04/2027 từ 9h đến 18h, hai người');
  const {start,end}=first.state;
  store.saveIntake(id,0,first);
  assert.ok(!store.saveIntake(id,0,first));
  store.saveIntake(id,1,turn(first.state,'800k cả hai ngày cho hai đứa'));
  assert.ok(!store.setCalendarRange(id,start,end,1));
  assert.ok(!store.setCalendarRange(id,start+60,end,2));
  const saved=store.setCalendarRange(id,start,end,2);
  assert.equal(saved.draft.participants,2);
  assert.equal(saved.draft.form.budget,'');
  assert.deepEqual(saved.draft.calendar.events,[]);
  assert.deepEqual(store.get(other.id),other);
  assert.ok(!store.saveIntake(id,2,first));
});

function planner({ amount = 60000, unit = 'group', people = '2', useIntake = true, budget = '', ids = ['ngoc-son'], session = false } = {}) {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const store = createTripStore(storage);
  const { id } = store.create();
  const other = store.create();
  const first = turn(null, '18/12/2026 đến 19/12/2026 từ 9h đến 20h, hai người');
  const preview = turn(first.state, 'Ngày hai đừng bắt đầu trước 11 giờ');
  preview.state.budget = { amount, unit };
  const { start, end } = preview.state;
  store.saveIntake(id, 0, preview);
  store.setCalendarRange(id, start, end, 1);
  store.setCalendarMode(id, 'ai');
  store.savePlanning(id, { key: 'people', value: people, useIntake, step: 4 });
  store.savePlanning(id, { key: 'budget', value: budget, step: session ? 2 : 6 });
  if (session) store.savePlanning(id, { key: 'idea', value: { ids: ['event-session'], custom: '' }, step: 6 });
  store.savePlanning(id, { key: 'places', value: { ids, custom: '' } });
  function request() {
    const trip = store.get(id);
    return planningOptionRequest(trip, trip.draft.calendar, planningForm(trip).answers);
  }
  return { store, storage, id, other, request };
}

test('X08 · daily windows survive reload, manual appointments, preview, confirmation and Undo', () => {
  const { store, storage, id, other } = planner();
  const at = (date, time) => wallMinute('2026-12-' + date, time);
  const block = store.changeCalendar(id, { type: 'create', event: { title: 'Bận', category: 'rest',
    start: at(18, '09:00'), end: at(18, '20:00'), fixed: true } }).event;
  const before = store.confirm(id);
  const tab = createTripStore(storage);
  const preview = tab.previewPlanning(id);
  assert.match(preview.impact.times[0], /19\/12.*11:00/);
  assert.match(preview.impact.notes.join(' '), /60.000 ₫.*nhóm/);
  assert.deepEqual(store.get(id), before);
  const applied = tab.applyPlanning(id, { expected: preview.fingerprint });
  assert.deepEqual(applied.trip.draft.calendar.events[0], block);
  assert.equal(applied.trip.draft.calendar.events[1].start, at(19, '11:00'));
  assert.equal(applied.trip.draft.form.budget, '');
  assert.deepEqual(store.applyPlanning(id, { expected: preview.fingerprint }).receipt, applied.receipt);
  const undone = store.undoCalendar(id, applied.receipt.undoId);
  assert.deepEqual(undone.draft.calendar, before.draft.calendar);
  assert.deepEqual(undone.confirmed, before.confirmed);
  assert.deepEqual(store.get(other.id), other);
});

test('X08 · full-trip group cap is exact, recalculated per party and combined with a separate personal cap', () => {
  for (const [settings, expected] of [
    [{ amount: 59999 }, 29999], [{ people: '3' }, 20000], [{ unit: 'person' }, 60000],
    [{ budget: '29000' }, 29000], [{ useIntake: false }, null], [{ amount: 0 }, 0],
  ]) {
    const { request, store, id } = planner(settings);
    const input = request();
    assert.equal(input.context.budget, expected);
    const fits = expected === null || expected >= 30000;
    assert.equal(input.candidates.length, Number(fits));
    assert.equal(Boolean(store.previewPlanning(id, ['ngoc-son']).error), !fits);
  }
});

test('X08 · unknown price is not free, missing existing costs stop planning, group cap includes all visits', () => {
  const { store, id, request } = planner({ ids: ['nha-hat-lon'] });
  assert.deepEqual(request().candidates, []);
  assert.match(store.previewPlanning(id).error, /giá/);
  store.changeCalendar(id, { type: 'create', event: { title: 'Hẹn', category: 'sight', placeId: 'nha-hat-lon',
    start: wallMinute('2026-12-18', '10:00'), end: wallMinute('2026-12-18', '11:00') } });
  assert.match(store.previewPlanning(id).error, /chưa có giá/);
  const pair = planner({ ids: ['ngoc-son', 'ma-may'] });
  assert.ok(pair.store.previewPlanning(pair.id, ['ngoc-son','ma-may']).error);
});

test('X08 · only fixed sessions fully inside the daily window can be proposed', () => {
  const { store, id, request } = planner({ amount: 800000, session: true, ids: [] });
  assert.deepEqual(request().candidates.map(c => c.id), ['session:hoa-nhac-20261218-1730','session:ky-uc-pho-20261219-1600']);
  assert.ok(store.previewPlanning(id, ['session:hoa-nhac-20261218-1930']).error);
});

test('X08 · a later change to party size invalidates an approved preview and never drops the cap', async () => {
  const { store, storage, id } = planner({ amount: 120000 });
  const preview = store.previewPlanning(id);
  assert.ok(preview.fingerprint);
  const other = createTripStore(storage);
  other.savePlanning(id, { key: 'places', value: { ids: ['ngoc-son'], custom: '' }, step: 0 });
  other.savePlanning(id, { key: 'people', value: '3', step: 6 });
  const before = other.get(id);
  const stale = store.applyPlanning(id, { expected: preview.fingerprint });
  assert.ok(stale.stale);
  assert.match(stale.impact.cost, /90.000 ₫ nhóm/);
  assert.deepEqual(store.get(id), before);
  const unlocked = createBrowserTripStore(storage, null);
  assert.match((await unlocked.applyPlanning(id, { expected: stale.fingerprint })).error, /khóa ghi/);
  assert.deepEqual(store.get(id), before);
  other.savePlanning(id, { key: 'places', value: { ids: ['ngoc-son'], custom: '' }, step: 0 });
  other.savePlanning(id, { key: 'people', value: '5', step: 6 });
  assert.ok(store.applyPlanning(id, { expected: stale.fingerprint }).error);
  assert.deepEqual(store.get(id).draft.calendar.events, []);
});

test('X08 · cannot attach before daily start or silently re-use stale intake', () => {
  const { id, store, storage } = planner();
  const original = store.changeCalendar(id, { type: 'create', event: { title: 'Tham quan', category: 'sight',
    start: wallMinute('2026-12-19', '09:00'), end: wallMinute('2026-12-19', '10:00') } }).event;
  const preview = store.previewPlanning(id);
  assert.ok(preview.fingerprint);
  assert.match(preview.impact.times[0], /18\/12/);
  const key = 'nonla-wander-v2:' + id;
  const trip = JSON.parse(storage.getItem(key));
  trip.intake.revision++;
  storage.setItem(key, JSON.stringify(trip));
  assert.match(store.applyPlanning(id, { expected: preview.fingerprint }).error, /đã thay đổi/);
  assert.deepEqual(store.get(id).draft.calendar.events, [original]);
});

test('X08 · ranking cannot see a branch when every free gap is outside daily hours', () => {
  const { store, id, request } = planner();
  for (const [day, time] of [['18', '09:00'], ['19', '11:00']]) {
    const date = '2026-12-' + day;
    const result = store.changeCalendar(id, { type: 'create', event: { title: 'Hẹn', category: 'rest',
      start: wallMinute(date, time), end: wallMinute(date, '20:00') } });
    assert.ok(result.event);
  }
  assert.deepEqual(request().candidates, []);
  assert.ok(store.previewPlanning(id, ['ngoc-son']).error);
});

test('X08 · import reviewed goals once, keep custom answers and respect skip on reload', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const store = createTripStore(storage);
  const { id } = store.create();
  const preview = turn(null, '18/12/2026 đến 19/12/2026 từ 9h đến 20h, hai người');
  preview.state.goals = [['photo', 'Chụp ảnh'], ['photo', 'Chụp ảnh'], ['unknown', 'Nhãn lạ']];
  store.saveIntake(id, 0, preview);
  const { start, end } = preview.state;
  store.setCalendarRange(id, start, end, 1);
  const trip = store.setCalendarMode(id, 'ai');
  assert.deepEqual(planningForm(trip).answers.vibe.ids, ['photo']);
  assert.deepEqual(planningForm({ ...trip, calendarSetup: {} }).answers.vibe.ids, []);
  const previous = { ids: ['food'], custom: 'Bữa sáng' };
  assert.deepEqual(planningForm({ ...trip, planning: { answers: { vibe: previous } } }).answers.vibe, previous);
  store.savePlanning(id, {key:'people',value:'2',step:1,useIntake:false});
  store.savePlanning(id, {key:'vibe',value:{ids:[],custom:''},step:2});
  assert.deepEqual(planningForm(createTripStore(storage).get(id)).answers.vibe.ids, []);
  assert.deepEqual(store.get(id).draft, trip.draft);
});

test('X08 · additive interests, explicit removal and ambiguous or mandatory criteria', () => {
  const first = turn(null,'18/12/2026 đến 19/12/2026 từ 9h đến 20h, hai người');
  const quiet = turn(first.state,'Mình thích nơi yên ắng');
  assert.deepEqual(quiet.state.goals,[['quiet','Yên tĩnh']]);
  const both = turn(quiet.state,'Mình cũng thích nghệ thuật');
  assert.deepEqual(both.state.goals,[['quiet','Yên tĩnh'],['art','Nghệ thuật']]);
  assert.deepEqual(turn(both.state,'Bỏ sở thích yên tĩnh').state.goals,[['art','Nghệ thuật']]);
  assert.deepEqual(turn(both.state,'Đổi sang yên tĩnh').state.goals,[['quiet','Yên tĩnh']]);
  for (const text of ['Bắt buộc phải yên tĩnh','Mình ghét nghệ thuật','Không thích nghệ thuật nhưng muốn yên tĩnh']) {
    const update = turn(quiet.state,text);
    assert.equal(update.ready,false,text);
    assert.deepEqual(update.state.goals,quiet.state.goals);
  }
});

test('intake · one explicit date and two bounded clocks form a day, never infer a missing return date',()=>{
  for (const date of ['06/04/2027','6-4-2027','6 tháng 4 năm 2027']) {
    const first=turn(null,'Đi ngày '+date+' từ 08:35 đến 17:40, ba người, thích nghệ thuật');
    assert.equal(first.ready,true,date);
    assert.equal(first.state.start,wallMinute('2027-04-06','08:35'));
    assert.equal(first.state.end,wallMinute('2027-04-06','17:40'));
    assert.deepEqual(first.state.starts,[515]);
    const next=turn(first.state,'Toàn chuyến mỗi người 240k');
    assert.deepEqual(next.state,{...first.state,budget:{amount:240000,unit:'person'}});
    assert.deepEqual(next.state.goals,[['art','Nghệ thuật']]);
  }
  for (const text of ['Đi từ 04/07/2027 về hôm sau','Ngày 30/02/2027','Ngày 05/07/2027 và 6/7',
    'Ngày 04/07/2027 đi hai ngày','Không đi ngày 04/07/2027','Ngày 04/07/2027 đến ngày mai'])
    assert.equal(turn(null,text+' từ 8h tới 17h, hai người').state.start,undefined,text);
});

test('intake · a day change only patches the named window and accounts for the whole request',()=>{
  const first=turn(null,'30/01/2027 đến 02/02/2027 từ 8h tới 19h, hai người');
  const state=turn(first.state,'Thích nghệ thuật, 630k mỗi người cả chuyến').state;
  for (const [day,i] of [['hôm cuối',3],['ngày thứ ba',2],['ngày đầu',0],['hôm 2',1]]) {
    for (const text of [day+' mình muốn bắt đầu lúc 10 giờ rưỡi',
      'Đổi riêng buổi sáng '+day+' sang 10:30, còn lại giữ nguyên']) {
      const t=turn(state,text);
      assert.equal(t.ready,true,text);
      assert.deepEqual(t.state,{...state,starts:state.starts.with(i,630)});
    }
  }
  for (const text of ['Ngày thứ năm bắt đầu lúc 9h','Sửa sáng hôm cuối thành 15h',
    'Sáng hôm cuối đi ăn lúc 9h','Đổi sáng ngày hai và hôm cuối thành 9h',
    'Không đổi sáng hôm cuối sang 10h','Ngày hai bắt đầu 10h nếu trời đẹp',
    'Ngày hai bắt đầu 10h còn hôm cuối giữ nguyên','Ngày đầu bắt đầu -9h',
    'Ngày sau bắt đầu 11h','Ngày thứ hai bắt đầu 11h, đổi luôn giờ về']) {
    const t=turn(state,text);
    assert.equal(t.ready,false,text);
    assert.deepEqual(t.state,state,text);
  }
});

test('intake · keep unresolved money separate from an approved cap across reload and unrelated changes',()=>{
  const first=turn(null,'04/06/2027 tới 06/06/2027 từ 8h tới 18h, ba người');
  const question=turn(first.state,'Thích yên tĩnh, cả nhóm dự tính tổng cộng 750k');
  assert.equal(question.ready,false);
  assert.equal(question.state.budget,undefined);
  assert.deepEqual(question.state.pendingBudget,{unit:'group',amount:750000});
  assert.deepEqual(question.state.goals,[['quiet','Yên tĩnh']]);
  const data=new Map();
  const storage={setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null};
  const store=createTripStore(storage), {id}=store.create();
  store.saveIntake(id,0,question);
  const next=turn(createTripStore(storage).get(id).intake.state,'Dời sáng ngày thứ ba đến 10h20');
  assert.equal(next.ready,false);
  assert.deepEqual(next.state.starts,[480,480,620]);
  assert.match(next.reply,/10:20/);
  assert.match(next.reply,/750.000/);
  store.saveIntake(id,1,next);
  assert.ok(!store.setCalendarRange(id,next.state.start,next.state.end,2));
  for (const text of ['Không tính cả chuyến','Ừ','Từng ngày','Mỗi ngày cho toàn chuyến','Tổng nhóm 200k mỗi ngày']) {
    const t=turn(next.state,text);
    assert.equal(t.ready,false,text);
    assert.equal(t.state.budget,undefined,text);
  }
  const answer=turn(next.state,'Cho cả chuyến nhé');
  assert.equal(answer.ready,true);
  assert.equal(answer.state.pendingBudget,undefined);
  assert.deepEqual(answer.state.budget,question.state.pendingBudget);
  assert.deepEqual(answer.state.starts,next.state.starts);
  store.saveIntake(id,2,answer);
  assert.ok(!store.setCalendarRange(id,answer.state.start,answer.state.end,1));
  assert.ok(store.setCalendarRange(id,answer.state.start,answer.state.end,3));
  assert.deepEqual(store.get(id).draft.calendar.events,[]);
  const limits=intakeLimits(createTripStore(storage).get(id));
  assert.deepEqual(limits.starts,[480,480,620]);
  assert.deepEqual(limits.budget,{amount:750000,unit:'group'});
});

test('intake · a daily cap or a replaced amount cannot become a trip cap by a stale answer',()=>{
  const first=turn(null,'12/08/2027 đến 14/08/2027 từ 9h đến 18h, hai người');
  const pending=turn(first.state,'Nhóm có tổng cộng 700k cho cả nhóm');
  for (const text of ['Từng ngày','Cả nhóm 310k mỗi ngày','400k hay 800k cho cả nhóm']) {
    const changed=turn(pending.state,text);
    const resumed=turn(changed.state,'Toàn chuyến');
    assert.equal(resumed.state.budget,undefined,text);
    const total=turn(changed.state,'Cả nhóm 900k cho toàn chuyến');
    assert.equal(total.ready,true);
    assert.deepEqual(total.state.budget,{amount:900000,unit:'group'});
    assert.equal(total.state.pendingBudget,undefined);
  }
  assert.equal(turn(pending.state,'Bỏ ngân sách').state.pendingBudget,undefined);
});
