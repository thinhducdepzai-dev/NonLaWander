import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { beginTripAgent, createTripAgentTools, isTripAgentMessage, runTripAgent } from '../public/trip-agent.js';
import { createAiClient } from '../public/ai-options.js';
import { calendarOf, wallMinute } from '../public/calendar.js';
import { baseLibraryPlaces } from '../public/data.js';
import { createTripStore } from '../public/trips.js';
import { createWanderAi, createWanderLedger, handleWanderAi, maxCallCost } from '../wander-ai.mjs';

const at = (time) => wallMinute('2026-12-18', time);
const verifiedVibe = { kind: 'vibe', label: 'yên tĩnh để đọc sách', basis: 'description',
  quote: 'Chi nhánh có góc yên tĩnh để đọc sách.', sourceUrl: 'https://example.invalid/dinh-vibe' };
const verifiedDish = { kind: 'topic', label: 'cà phê trứng', basis: 'offer', sourceUrl: 'https://example.invalid/dinh-menu' };

function endpoint(service) {
  return createAiClient(async (path, options) => {
    const request = Readable.from([Buffer.from(options.body)]);
    Object.assign(request, { method: options.method, headers: { 'content-type': options.headers['Content-Type'], host: '127.0.0.1:3000',
      origin: 'http://127.0.0.1:3000', 'sec-fetch-site': 'same-origin' }, socket: { remoteAddress: '127.0.0.1' } });
    let status;
    let body;
    await handleWanderAi(request, { writeHead(code) { status = code; }, end(text) { body = text; } }, service, path);
    return new Response(body, { status });
  }).options;
}

function fixture({ end = at('23:00'), ledger, provider } = {}) {
  const data = new Map();
  const adapter = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const store = createTripStore(adapter);
  const { id } = store.create();
  store.setCalendarRange(id, at('08:00'), end);
  store.setCalendarMode(id, 'manual');
  store.confirm(id);
  const catalog = structuredClone(baseLibraryPlaces);
  catalog.find((place) => place.id === 'dinh-cafe').topicEvidence = [verifiedVibe, verifiedDish];
  const ai = createWanderAi({ mode: 'mock', ledger, provider });
  const model = endpoint(ai);
  const prepare = (message, state) => beginTripAgent(id, message, state, calendarOf(store.get(id).draft));
  const run = (state, options = {}) => runTripAgent({ state, activeTripId: () => id, getTrip: store.get,
    catalog: () => catalog, model, ...options });
  return { id, store, adapter, ai, model, catalog, prepare, run };
}

test('Agent asks for a vibe, accepts Khác and reloads the same request with the exact branch citation', async () => {
  const { id, store, adapter, ai, prepare, run } = fixture();
  const original = store.get(id);
  const message = 'Xếp giúp mình một buổi đi chơi.';
  assert.equal(isTripAgentMessage(message), true);
  assert.equal(isTripAgentMessage('Đổi giờ Ăn trưa sang 13h', { awaiting: { type: 'topic' } }), false);
  assert.equal(isTripAgentMessage('Trong chuyến này có sự kiện nào?', undefined, { sessions: [] }), false);
  const first = await run(prepare(message));
  assert.match(first.reply, /vibe nào/u);
  assert.equal(first.state.toolsUsed, 2);
  assert.ok(first.prompts.some(({ text }) => text === 'Khác'));
  const custom = await run(prepare('Khác', first.state));
  assert.match(custom.reply, /mô tả trong ô chat/u);
  assert.equal(custom.state.requestId, first.state.requestId);
  store.saveConversation(id, { agent: custom.state }, {}, { requireStorage: true });
  const reopened = createTripStore(adapter);
  const final = await run(prepare('yên tĩnh để đọc sách', reopened.get(id).conversation.agent));
  assert.equal(final.state.requestId, first.state.requestId);
  assert.notEqual(final.state.turnId, custom.state.turnId);
  assert.equal(final.state.toolsUsed, 3);
  assert.deepEqual(final.choices, ['dinh-cafe']);
  assert.deepEqual(final.citations.map(({ sourceUrl }) => sourceUrl), [verifiedVibe.sourceUrl]);
  assert.deepEqual({ ...ai.stats()[0] }, { task: 'chat', mode: 'mock', attempts: 1, spent: 0, reserved: 0,
    unknown: 0, input: 0, cached: 0, output: 0 });
  assert.deepEqual(store.get(id).draft, original.draft);
  assert.deepEqual(store.get(id).confirmed, original.confirmed);
});

test('Agent builds a three-step walking plan, keeps the quoted menu URL and stays read-only', async () => {
  const { id, store, prepare, run } = fixture();
  const original = store.get(id);
  const result = await run(prepare('Xếp cà phê trứng 14–15h → Chụp ảnh lúc 16h → Phở lúc 19h, 200–300k/người'));
  assert.equal(result.state.level, 'multi');
  assert.equal(result.state.toolsUsed, 7);
  assert.match(result.reply, /14:00.*16:00.*19:00/su);
  assert.match(result.reply, /300\.000 ₫/u);
  assert.ok(result.choices.includes('pho-gia-truyen'));
  assert.deepEqual(result.citations.map(({ sourceUrl }) => sourceUrl), [verifiedDish.sourceUrl]);
  assert.equal(result.state.usage.attempts, 3);
  assert.deepEqual(store.get(id), original);
});

test('an overlap asks immediately, preserves the fixed event and only offers checked repair times', async () => {
  const { id, store, prepare, run } = fixture();
  store.changeCalendar(id, { type: 'create', event: { title: 'Hẹn cố định', fixed: true, category: 'other', placeId: 'nha-tho',
    start: at('14:00'), end: at('14:50') } });
  const original = store.get(id);
  const conflict = await run(prepare('Xếp Cà phê Đinh lúc 14h'));
  assert.match(conflict.reply, /trùng giờ.*Hẹn cố định/su);
  assert.equal(conflict.state.awaiting.type, 'choose');
  const selected = await run(prepare('Chọn Cà phê Đinh', conflict.state));
  assert.equal(selected.state.requestId, conflict.state.requestId);
  assert.match(selected.reply, /Cà phê Đinh.*15:/su);
  assert.deepEqual(store.get(id), original);
});

test('a short walking gap shows the issue and offers only checked ways to keep the time or the place', async () => {
  const { id, store, catalog, prepare, run } = fixture();
  catalog.find(({ id }) => id === 'dinh-cafe').lat = 21.042;
  store.changeCalendar(id, { type: 'create', event: { title: 'Dạo hồ', category: 'sight', placeId: 'ho-guom',
    start: at('17:50'), end: at('18:50') } });
  const original = store.get(id);
  const result = await run(prepare('Xếp Cà phê Đinh lúc 19h'));
  assert.match(result.reply, /Cần khoảng \d+ phút đi bộ/u);
  assert.equal(result.state.awaiting.type, 'choose');
  const options = result.state.awaiting.options;
  assert.ok(options.some(({ id, start }) => id !== 'dinh-cafe' && start === at('19:00')));
  assert.ok(options.some(({ id, start }) => id === 'dinh-cafe' && start > at('19:00')));
  assert.deepEqual(store.get(id), original);
});

test('draft changes during the model call, and source removal prevents citing a stale URL', async () => {
  const { id, store, catalog, prepare, run, model } = fixture();
  const result = await run(prepare('Xếp cà phê trứng lúc 14h'), { model: async (input) => {
    const ranked = await model(input);
    const trip = store.changeCalendar(id, { type: 'create', event: {
      title: 'Lịch vừa thêm', category: 'rest', start: at('14:00'), end: at('15:00'),
    } }).trip;
    assert.ok(trip);
    return ranked;
  } });
  assert.match(result.reply, /kiểm tra trên bản mới nhất.*trùng giờ/su);
  assert.equal(store.get(id).draft.calendar.events.length, 1);
  const before = store.get(id);
  const pulled = await run(prepare('Xếp cà phê trứng lúc 17h'), { model: async (input) => {
    const ranked = await model(input);
    catalog.find(({ id }) => id === 'dinh-cafe').topicEvidence = [];
    return ranked;
  } });
  assert.match(pulled.reply, /Library chưa có/u);
  assert.ok(!pulled.citations?.some(({ sourceUrl }) => sourceUrl === verifiedDish.sourceUrl));
  assert.deepEqual(store.get(id), before);
});

test('out-of-scope tools are rejected before accessing either trip, and a late response is discarded', async () => {
  const { id, store, prepare, run, model } = fixture();
  const state = prepare('Xếp Cà phê Đinh lúc 14h');
  const { id: otherId } = store.create();
  const other = store.get(otherId);
  let active = id;
  const dispatch = createTripAgentTools({ scope: state, activeTripId: () => active, getTrip: () => assert.fail('unexpected trip read'),
    count: () => assert.fail('unexpected tool counted') });
  assert.deepEqual(dispatch({ ...state, tool: 'read', tripId: otherId }), { error: 'scope' });
  assert.deepEqual(dispatch({ ...state, tool: 'find', requestId: otherId }), { error: 'scope' });
  assert.deepEqual(dispatch({ ...state, tool: 'try', turnId: otherId }), { error: 'scope' });
  assert.deepEqual(dispatch({ ...state, tool: 'write' }), { error: 'tool' });
  const refused = await run(prepare(`Gợi ý quán cho #trip/${otherId}`), { getTrip: () => assert.fail('unexpected trip read') });
  assert.match(refused.reply, /thuộc chuyến khác/u);
  const result = await run(state, { activeTripId: () => active, model: async (input) => {
    const ranked = await model(input);
    active = otherId;
    return ranked;
  } });
  assert.deepEqual(result, { discarded: true });
  assert.deepEqual(store.get(otherId), other);
});

test('the endpoint counts retries against the Agent turn, keeps usage across answers and rejects a trip swap', async (t) => {
  const ledger = createWanderLedger(':memory:');
  t.after(() => ledger.close());
  let calls = 0;
  const { id, model, prepare, run } = fixture({ ledger, provider: () => {
    calls++;
    return { retryable: true };
  } });
  const first = await run(prepare('Xếp Cà phê Đinh lúc 14h'));
  assert.equal(first.state.usage.attempts, 2);
  assert.equal(first.state.usage.unknown, 2 * maxCallCost);
  const input = { task: 'chat', request: 'fixture', context: { start: at('09:00'), end: at('20:00'), people: 1, budget: null, knownCost: 0 },
    candidates: [{ id: 'dinh-cafe', name: 'Cà phê Đinh', duration: 55, price: 55_000, evidence: [] }],
    agent: { tripId: id, requestId: first.state.requestId, turnId: first.state.turnId, level: 'simple' } };
  assert.equal((await model(input)).code, 'agent-turn');
  assert.equal((await model({ ...input, agent: { ...input.agent, tripId: 'another-trip' } })).code, 'agent-scope');
  assert.equal(calls, 2);
  const followup = await model({ ...input, agent: { ...input.agent, turnId: 'reply-turn', level: 'multi' } });
  assert.equal(followup.usage.attempts, 4);
  await model({ ...input, agent: { ...input.agent, turnId: 'reply-turn', level: 'multi' } });
  assert.equal((await model({ ...input, agent: { ...input.agent, turnId: 'reply-turn', level: 'multi' } })).code, 'agent-turn');
  assert.equal(calls, 6);
});

test('budget depletion mid-request returns checked work and preserves usage and draft after the reply', async (t) => {
  const ledger = createWanderLedger(':memory:', { limit: maxCallCost });
  t.after(() => ledger.close());
  let calls = 0;
  const { id, store, prepare, run } = fixture({ ledger, provider: () => {
    calls++;
    return { retryable: true };
  } });
  const original = store.get(id);
  const first = await run(prepare('Xếp Cà phê Đinh lúc 14h → lẩu lúc 19h'));
  assert.match(first.reply, /chạm trần chi phí.*Đã kiểm tra được.*Cà phê Đinh/su);
  assert.equal(first.state.usage.unknown, maxCallCost);
  assert.equal(first.state.picks[0].id, 'dinh-cafe');
  const continued = await run(prepare('Phở lúc 19h', first.state));
  assert.equal(continued.state.requestId, first.state.requestId);
  assert.equal(continued.state.usage.attempts, 1);
  assert.match(continued.reply, /chạm trần chi phí.*Cà phê Đinh.*Phở Bát Đàn/su);
  assert.equal(calls, 1);
  assert.deepEqual(store.get(id), original);
});

test('Agent asks for unknown price and unsupported transport without changing either calendar', async () => {
  const { id, store, prepare, run } = fixture();
  const original = store.get(id);
  const price = await run(prepare('Xếp Nhà hát Lớn Hà Nội lúc 15h, tối đa 200k/người'));
  assert.match(price.reply, /chưa có giá/u);
  assert.equal(price.state.awaiting.type, 'price');
  const accepted = await run(prepare('Chấp nhận giá chưa rõ', price.state));
  assert.match(accepted.reply, /lượt chưa có giá/u);
  const transport = await run(prepare('Xếp Cà phê Đinh bằng taxi'));
  assert.match(transport.reply, /chỉ kiểm tra được lịch đi bộ/u);
  assert.equal(transport.state.toolsUsed, 1);
  const walking = await run(prepare('Đi bộ', transport.state));
  assert.match(walking.reply, /Cà phê Đinh/u);
  assert.deepEqual(store.get(id), original);
});

test('a saved fixed appointment with no place asks for its location and uses the answer only in the trial', async () => {
  const { id, store, prepare, run } = fixture();
  store.changeCalendar(id, { type: 'create', event: { title: 'Hẹn lúc 18:30', fixed: true, category: 'other',
    start: at('18:30'), end: at('19:00') } });
  const original = store.get(id);
  const prompt = await run(prepare('Tìm Phở Bát Đàn lúc 19:15'));
  assert.match(prompt.reply, /Hẹn lúc 18:30.*diễn ra ở đâu/su);
  const next = await run(prepare('Cà phê Đinh', prompt.state));
  assert.equal(next.state.requestId, prompt.state.requestId);
  assert.match(next.reply, /Phở Bát Đàn.*19:15.*phút đi bộ/su);
  assert.deepEqual(store.get(id), original);
});

test('dates and weekdays constrain the trial, and resending a running turn does not reset its tool limit', async () => {
  const { id, store, prepare, run } = fixture({ end: wallMinute('2026-12-20', '23:00') });
  const original = store.get(id);
  const conflict = await run(prepare('Tìm Cà phê Đinh lúc 14h, thứ Sáu 19/12'));
  assert.equal(conflict.state.awaiting.type, 'date');
  const corrected = await run(prepare('Thứ bảy 19/12', conflict.state));
  assert.match(corrected.reply, /19\/12.*14:00/su);
  assert.equal(corrected.state.requestId, conflict.state.requestId);
  const message = 'Tìm Cà phê Đinh lúc 14h ngày 19/12';
  const pending = { ...prepare(message), toolsUsed: 2 };
  const reloaded = prepare(message, pending);
  assert.equal(reloaded.turnId, pending.turnId);
  const limited = await run(reloaded, { model: () => assert.fail('tool limit must prevent model calls') });
  assert.match(limited.reply, /hết lượt công cụ/u);
  assert.equal(limited.state.toolsUsed, 3);
  assert.deepEqual(store.get(id), original);
});

test('sourced dinner options respect soft, range and hard budgets in the café to activity to dinner route', async () => {
  const { id, store, catalog, prepare, run } = fixture();
  const cafe = catalog.find(({ id }) => id === 'dinh-cafe');
  const activity = catalog.find(({ id }) => id === 'ho-guom');
  const original = store.get(id);
  cafe.cost = 30_000;
  activity.cost = 0;
  const meals = [[155_000, 'A'], [175_000, 'B'], [205_000, 'C'], [220_000, 'D'], [280_000, 'E']];
  for (const [cost, label] of meals) {
    catalog.push({ ...cafe, id: 'dinner-' + label.toLowerCase(), name: 'Bếp thử ' + label, cost, icon: 'food',
      topicEvidence: [{ kind: 'topic', label: 'lẩu', basis: 'offer', sourceUrl: 'https://example.invalid/dinner-' + label }] });
  }
  const request = 'Tìm cà phê trứng 14–15h → Dạo quanh Hồ Gươm lúc 16h → từ 19h ăn lẩu hoặc nướng, ';
  const soft = await run(prepare(request + 'quanh 200k/người'));
  assert.deepEqual(soft.choices.filter((candidate) => candidate.startsWith('dinner-')), ['dinner-b', 'dinner-a']);
  const range = await run(prepare(request + 'tầm 200–300k/người'));
  assert.deepEqual(range.choices.filter((candidate) => candidate.startsWith('dinner-')), ['dinner-b', 'dinner-c', 'dinner-d']);
  assert.ok(range.citations.some(({ sourceUrl }) => sourceUrl === 'https://example.invalid/dinner-D'));
  const hard = await run(prepare(request + 'tối đa 200k/người'));
  assert.deepEqual(hard.choices.filter((candidate) => candidate.startsWith('dinner-')), ['dinner-a']);
  assert.match(hard.reply, /185\.000 ₫\/người/u);
  assert.deepEqual(store.get(id), original);
});
