import assert from 'node:assert/strict';
import test from 'node:test';
import { exploreIntent, routeChat, vietnamese } from '../public/chat-routing.js';
import { agentTry } from '../public/agent-schedule.js';
import { calendarOf, wallMinute } from '../public/calendar.js';
import { beginTripAgent, runTripAgent } from '../public/trip-agent.js';
import { createTripStore } from '../public/trips.js';

const at = time => wallMinute('2026-12-22', time);

function setup(end = '20:00') {
  const data = new Map();
  const store = createTripStore({ getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v) });
  const { id } = store.create();
  store.setCalendarRange(id, at('08:00'), at(end));
  store.setCalendarMode(id, 'manual');
  store.confirm(id);
  const original = store.get(id);
  const calendar = calendarOf(original.draft);
  const place = { id:'garden', name:'Vườn', address:'14 Ngõ Sen', description:'Quán cà phê',
    category:'Khám phá', duration:45, vibes:[], explore:{features:[]}, hours:[{start:'13:35',end:'17:00'}] };
  const steps = [];
  const prepare = (message, state) => beginTripAgent(id, message, state, calendar, {allowAutoSave:true});
  const run = (state, model) => runTripAgent({ state, model, activeTripId:()=>id, getTrip:store.get,
    catalog:()=>[place], onProgress: step => steps.push(step) });
  const browse = () => run({...prepare('Tìm cà phê'), browse:true});
  return {place, calendar, steps, prepare, browse, run, unchanged:()=>assert.deepEqual(store.get(id),original)};
}

test('Explore keeps indoor, exclusions and explicit calendar constraints separate', () => {
  const intent = text => exploreIntent(vietnamese(text));
  assert.deepEqual(intent('Gợi ý phòng tranh trong nhà'),{query:'phong tranh trong nha',browse:true});
  assert.equal(intent('tim ca phe tru vuon').query, 'ca phe tru vuon');
  assert.equal(intent('Tìm cà phê phù hợp với lịch').browse,false);
  assert.equal(intent('Tìm cà phê lúc 16h').browse,false);
  for (const text of ['Thêm vào lịch', 'Địa chỉ mục 2?', 'Gợi ý rồi xếp lịch', 'Áp dụng phương án đó'])
    assert.equal(intent(text),undefined);
});

test('Discovery is read-only even with no feasible slot and application must run a fresh trial', async () => {
  const f = setup('09:00');
  const result = await f.browse();
  assert.deepEqual(result.choices,['garden']);
  assert.ok(!f.steps.includes('check'));
  const next = await f.run(f.prepare('Áp dụng phương án đó',result.state));
  assert.ok(f.steps.includes('check'));
  assert.ok(!next.plan);
  f.unchanged();
});

test('Applying a browse result uses its actual opening and rejects changed evidence', async () => {
  const f = setup();
  const result = await f.browse();
  const state = f.prepare('Áp dụng phương án đó',result.state);
  const next = await f.run(state);
  assert.equal(next.plan?.selections[0].start,at('13:35'),next.reply);
  f.place.address = '27 Ngõ Sen';
  const changed = await f.run(state);
  assert.ok(!changed.plan);
  assert.match(changed.reply,/thay đổi/);
  f.unchanged();
});

test('Opening time never overrides an exact time or proves an unknown price', () => {
  const {calendar,place} = setup();
  const attempt = (exact,budget) => agentTry({calendar, catalog:{garden:place}, criteria:{exactIds:[]},
    window:{start:at('11:00'),end:at('19:00'),exact}, candidates:[{id:'garden'}], budget, repair:false});
  assert.ok(!attempt(true,null).valid);
  assert.ok(!attempt(false,100000).valid);
  assert.equal(attempt(false,null).valid[0].start,at('13:35'));
});

test('A ranking response cannot endorse a different version of the displayed branch', async () => {
  const f = setup();
  const state = {...f.prepare('Tìm cà phê'), browse:true};
  const result = await f.run(state, async () => {
    f.place.name = 'Chi nhánh khác';
    return {options:[{ids:['garden']}]};
  });
  assert.match(result.reply,/thay đổi/);
  assert.ok(!result.choices);
  f.unchanged();
});

test('A cost follow-up for one card differs from comparing two routes', () => {
  const memory = { placeId:'garden' };
  assert.equal(routeChat('Chi phí thế nào?', memory).reason,'inquiry');
  assert.equal(routeChat('Gợi ý các tuyến và chi phí mỗi tuyến', memory).reason,'multiple_constraints');
});

test('P1 · preview the current card at exactly the requested time, with no plan even in auto mode',async()=>{
  const {cardTrialMinute}=await import('../public/semantic-slots.js');
  const f=setup();
  const {state}=await f.browse();
  const preview=(text,prior=state)=>{
    const minute=cardTrialMinute(vietnamese(text));
    assert.ok(Number.isInteger(minute),text);
    return f.run(beginTripAgent(prior.tripId,text,prior,f.calendar,{allowAutoSave:true,trialMinute:minute}));
  };
  for(const text of ['Thử thêm quán này vào 14:20 có được không?', 'Xem thử ghé chỗ đó lúc 14h20',
    'Nhét điểm này vào 14h20 có trùng lịch không?']) {
    const result=await preview(text);
    assert.match(result.reply,/Vườn.*14:20/);
    assert.ok(!result.plan && !result.state.autoSave);
    assert.ok(!(await f.run(f.prepare('Áp dụng phương án đó',result.state))).plan);
  }
  for(const text of ['Thêm chỗ đó vào 10:00','Thử ghé nơi đó tầm 14h','Thử đặt quán đó lúc 14h nếu có bàn',
    'Xem thử ghé chỗ đó lúc 14h hoặc 15h','Thử ghé chỗ đó lúc 16h ngày mai','Thử thêm chỗ đó lúc 14h rồi chốt'])
    assert.equal(cardTrialMinute(vietnamese(text)),undefined,text);
  const ask='Thử xếp nơi đó lúc 10:00 có vướng gì không?';
  const closed=await preview(ask);
  assert.ok(!closed.plan && !closed.reply.includes('13:35'),closed.reply);
  const multiple=await preview(ask,{...state,adviceOptions:[...state.adviceOptions,{id:'other',browse:true}]});
  assert.match(multiple.reply,/nào/);
  f.place.address='Địa chỉ khác';
  assert.match((await preview(ask)).reply,/thay đổi/);
  f.unchanged();
});
