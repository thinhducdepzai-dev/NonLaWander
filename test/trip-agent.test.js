import { executionSnapshot } from '../public/agent-execution.js';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { beginTripAgent, createTripAgentTools, isTripAgentMessage, runTripAgent } from '../public/trip-agent.js';
import { createAiClient } from '../public/ai-options.js';
import { calendarOf, wallMinute } from '../public/calendar.js';
import { baseLibraryPlaces } from '../public/data.js';
import { createBrowserTripStore, createTripStore, tripStoragePrefix } from '../public/trips.js';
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
  assert.equal(calls, 4);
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
  const meals = [[185_000, 'A'], [195_000, 'B'], [205_000, 'C'], [250_000, 'D'], [310_000, 'E']];
  for (const [cost, label] of meals) {
    catalog.push({ ...cafe, id: 'dinner-' + label.toLowerCase(), name: 'Bếp thử ' + label, cost, icon: 'food',
      topicEvidence: [{ kind: 'topic', label: 'lẩu', basis: 'offer', sourceUrl: 'https://example.invalid/dinner-' + label }] });
  }
  const request = 'Tìm cà phê trứng 14–15h → Dạo quanh Hồ Gươm lúc 16h → từ 19h ăn lẩu hoặc nướng, ';
  async function dinner(budget) {
    const cafes = await run(prepare(request + budget));
    assert.deepEqual(cafes.cards.map(({ id }) => id), ['dinh-cafe']);
    return run(prepare('1', cafes.state));
  }
  const soft = await dinner('quanh 200k/người');
  assert.deepEqual(soft.choices.filter((candidate) => candidate.startsWith('dinner-')), ['dinner-a', 'dinner-b', 'dinner-c']);
  const range = await dinner('tầm 200–300k/người');
  assert.deepEqual(range.choices.filter((candidate) => candidate.startsWith('dinner-')), ['dinner-c', 'dinner-d', 'dinner-a']);
  assert.ok(range.citations.some(({ sourceUrl }) => sourceUrl === 'https://example.invalid/dinner-D'));
  const hard = await dinner('tối đa 200k/người');
  assert.deepEqual(hard.choices.filter((candidate) => candidate.startsWith('dinner-')), ['dinner-a', 'dinner-b']);
  assert.match(hard.reply, /200\.000 ₫\/người/u);
  assert.deepEqual(store.get(id), original);
});

const itinerary = 'Xếp cà phê trứng 14–15h → Dạo quanh Hồ Gươm lúc 16h → Phở Bát Đàn lúc 19h, 200–300k/người';

function serialLocks() {
  let last = Promise.resolve();
  return { request(_name, work) {
    const result = last.then(work);
    last = result.catch(() => {});
    return result;
  } };
}

function selectionFixture() {
  const { id, adapter, store, catalog, ai, model } = fixture();
  const locks = serialLocks();
  const browser = createBrowserTripStore(adapter, locks);
  const otherTab = createBrowserTripStore(adapter, locks);
  const activeTripId = () => id;
  const modelInput = { activeTripId, getTrip: browser.get, model, catalog: () => catalog };
  const save = (agent) => browser.saveConversation(id, (chat) => ({ ...chat, agent }));
  const turn = async (message) => {
    const current = browser.get(id);
    const state = beginTripAgent(id, message, current.conversation?.agent, calendarOf(current.draft), { allowAutoSave: true });
    await save(state);
    const result = await runTripAgent({ ...modelInput, state });
    if (result.plan) {
      const snapshot = executionSnapshot(current, result.plan.requestId);
      await browser.saveConversation(id, chat => ({ ...chat, agent:{ ...state, toolsUsed: result.state.toolsUsed },
        proposal:{ snapshot, operation:{ plan:result.plan } } }));
    } else await save(result.state);
    return result;
  };
  const apply = ({ plan, state, reply }, tab = browser, options) => tab.applyAgent(id, plan, {
    activeTripId, catalog: () => catalog,
    permission:{ snapshot:tab.get(id).conversation?.proposal?.snapshot, confirmed:true, active:()=>true },
    withConversation: (chat, { undoId }) => ({ ...chat, agent: { ...state, toolsUsed: chat.agent.toolsUsed },
      messages: [...(chat?.messages ?? []), { text: reply, undoId }] }),
    ...options,
  });
  return { id, browser, otherTab, turn, apply, adapter, store, catalog, ai };
}

test('each itinerary stage requires a choice and two tabs save one trip record with a durable receipt and undo', async () => {
  const { id, browser, otherTab, adapter, turn, apply, ai } = selectionFixture();
  const original = browser.get(id);
  const other = await browser.create();
  const first = await turn(itinerary);
  assert.match(first.reply, /0\/3.*quyền sửa nháp/su);
  assert.equal(first.cards[0].id, 'dinh-cafe');
  assert.equal(first.cards[0].citations[0].sourceUrl, verifiedDish.sourceUrl);
  const second = await turn('1');
  assert.match(second.reply, /1\/3/su);
  assert.equal(second.cards[0].id, 'ho-guom');
  assert.deepEqual(browser.get(id).draft, original.draft);
  const third = await turn('Chọn Dạo quanh Hồ Gươm');
  assert.match(third.reply, /2\/3/su);
  assert.equal(third.cards[0].id, 'pho-gia-truyen');
  assert.deepEqual(browser.get(id).draft, original.draft);
  const all = await turn('1');
  assert.equal(all.plan.steps.length, 3);
  const attemptsBefore = ai.stats()[0].attempts;
  let writes = 0;
  const setItem = adapter.setItem;
  adapter.setItem = (key, value) => {
    if (key === tripStoragePrefix + id) writes++;
    return setItem(key, value);
  };
  const [one, two] = await Promise.all([apply(all), apply(all, otherTab)]);
  assert.equal(writes, 1);
  assert.equal(one.replayed, undefined);
  assert.equal(two.replayed, true);
  assert.deepEqual(two.receipt, one.receipt);
  const fresh = createTripStore(adapter);
  const saved = fresh.get(id);
  assert.equal(saved.conversation.agent.toolsUsed, 8);
  assert.deepEqual(saved.draft.calendar.events.map(({ placeId, start }) => [placeId, start]), [
    ['dinh-cafe', at('14:00')], ['ho-guom', at('16:00')], ['pho-gia-truyen', at('19:00')],
  ]);
  assert.equal(new Set(saved.draft.calendar.events.map(({ id }) => id)).size, 3);
  assert.deepEqual(saved.confirmed, original.confirmed);
  assert.deepEqual(fresh.get(other.id), other);
  assert.equal(saved.conversation.messages[0].undoId, one.receipt.undoId);
  assert.deepEqual((await apply(all, otherTab)).receipt, one.receipt);
  const different = structuredClone(all);
  different.plan.selections[0].start += 15;
  assert.equal((await apply(different, otherTab)).error, 'duplicate');
  assert.equal(ai.stats()[0].attempts, attemptsBefore);
  assert.deepEqual(fresh.undoCalendar(id, one.receipt.undoId).draft, original.draft);
  assert.equal((await apply(all, otherTab)).replayed, true);
  assert.deepEqual(fresh.get(id).draft, original.draft);
});

test('consultation stays read-only even when the user asks a hypothetical about an offered itinerary', async () => {
  const { id, browser, turn } = selectionFixture();
  const saved = browser.get(id);
  await turn(itinerary);
  const answer = await turn('Nếu chọn Cà phê Đinh lúc 14h thì có kịp không?');
  assert.equal(answer.state.autoSave, false);
  assert.equal(answer.plan, undefined);
  assert.match(answer.reply, /Cà phê Đinh/u);
  assert.deepEqual(browser.get(id).draft, saved.draft);
  assert.deepEqual(browser.get(id).confirmed, saved.confirmed);
});

test('a concurrent fixed event blocks commit, keeps the café and activity, and only asks again about dinner', async () => {
  const { id, browser, otherTab, turn, apply } = selectionFixture();
  const confirmed = browser.get(id).confirmed;
  for (const message of [itinerary, '1', '1']) await turn(message);
  const final = await turn('1');
  const [edit, outcome] = await Promise.all([
    otherTab.changeCalendar(id, { type: 'create', event: { title: 'Hẹn cố định', category: 'other', fixed: true,
      start: at('19:00'), end: at('19:30') } }),
    apply(final),
  ]);
  assert.ok(edit.trip);
  assert.equal(outcome.retry, true);
  assert.equal(outcome.stage, 2);
  assert.match(outcome.reason, /Hẹn cố định.*trùng giờ.*Phở Bát Đàn/su);
  assert.deepEqual(browser.get(id).draft, edit.trip.draft);
  assert.equal(browser.get(id).agentReceipts, undefined);
  await browser.saveConversation(id, (chat) => ({ ...chat, agent: { ...final.state, awaiting: { type: 'retry' } } }));
  const recheck = await turn('Kiểm tra lại');
  assert.equal(recheck.state.awaiting.stage, 2);
  assert.deepEqual(recheck.state.picks.slice(0, 2).map(({ id }) => id), ['dinh-cafe', 'ho-guom']);
  const repaired = await turn('1');
  assert.ok(repaired.plan);
  const result = await apply(repaired);
  assert.equal(result.receipt.added.length, 3);
  assert.ok(result.trip.draft.calendar.events.some(({ title, fixed }) => title === 'Hẹn cố định' && fixed));
  assert.deepEqual(result.trip.confirmed, confirmed);
  await otherTab.setCalendarPreferences(id, { budget: 300_000 });
  assert.equal(await browser.undoCalendar(id, result.receipt.undoId), null);
  assert.equal(browser.get(id).draft.calendar.events.length, 4);
});

test('wrong trip, stale Library evidence and a failed storage write leave both calendars untouched', async () => {
  const { id, browser, adapter, catalog, turn, apply } = selectionFixture();
  const original = browser.get(id);
  const other = await browser.create();
  for (const message of [itinerary, '1', '1']) await turn(message);
  const final = await turn('1');
  assert.equal((await apply(final, browser, { activeTripId: () => other.id })).error, 'scope');
  const place = catalog.find(({ id }) => id === 'dinh-cafe');
  place.topicEvidence = [verifiedVibe];
  const stale = await apply(final);
  assert.equal(stale.retry, true);
  assert.equal(stale.stage, 0);
  assert.match(stale.reason, /Bằng chứng/u);
  place.topicEvidence = [verifiedVibe, verifiedDish];
  const setItem = adapter.setItem;
  adapter.setItem = () => { throw new Error('quota'); };
  assert.equal((await apply(final)).storageFailed, true);
  assert.deepEqual(browser.get(id).draft, original.draft);
  assert.deepEqual(browser.get(id).confirmed, original.confirmed);
  assert.equal(browser.get(id).agentReceipts, undefined);
  assert.deepEqual(browser.get(other.id), other);
  adapter.setItem = setItem;
  assert.equal((await apply(final)).receipt.added.length, 3);
});

test('the commit gate rechecks walking and the total group budget with the current Library', async () => {
  const { id, browser, catalog, turn, apply } = selectionFixture();
  await browser.setCalendarPreferences(id, { participants: 3, budget: 300_000 });
  const original = browser.get(id);
  for (const message of [itinerary, '1', '1']) await turn(message);
  const final = await turn('1');
  assert.match(final.reply, /Ngân sách nhóm 900\.000 ₫/u);
  const dinner = catalog.find(({ id }) => id === 'pho-gia-truyen');
  const { cost, lat } = dinner;
  dinner.cost = 350_000;
  const overBudget = await apply(final);
  assert.equal(overBudget.stage, 2);
  assert.match(overBudget.reason, /vượt ngân sách/u);
  dinner.cost = cost;
  dinner.lat = 21.2;
  const walking = await apply(final);
  assert.equal(walking.stage, 2);
  assert.match(walking.reason, /phút đi bộ/u);
  assert.deepEqual(browser.get(id).draft, original.draft);
  assert.deepEqual(browser.get(id).confirmed, original.confirmed);
  dinner.lat = lat;
  assert.equal((await apply(final)).receipt.added.length, 3);
});

test('a flexible start window allows a visit to finish after the latest start, keeping the existing event', async () => {
  const { id, browser, turn, apply } = selectionFixture();
  const existing = await browser.changeCalendar(id, { type: 'create', event: {
    title: 'Nghỉ', category: 'rest', start: at('15:15'), end: at('16:08'),
  } });
  const offered = await turn('Xếp Dạo quanh Hồ Gươm khoảng 16h, bắt đầu trong 16:00–16:30');
  assert.equal(offered.cards[0].start, at('16:08'));
  assert.equal(offered.cards[0].end, at('17:03'));
  assert.deepEqual(browser.get(id).draft, existing.trip.draft);
  const applied = await apply(await turn('1'));
  assert.deepEqual(applied.trip.draft.calendar.events, [existing.event, applied.receipt.added[0]]);
  assert.equal(applied.receipt.added[0].start, at('16:08'));
  const wholeVisit = await turn('Xếp Dạo quanh Hồ Gươm trong 18:00–18:30');
  assert.match(wholeVisit.reply, /không vừa khung đã nêu/u);
  assert.ok(wholeVisit.cards.every(({ start }) => start > at('18:00')));
  assert.equal(browser.get(id).draft.calendar.events.length, 2);
});

test('a pickup message preserves the first two selections and checks dinner around the fixed pickup before any write', async () => {
  const { id, browser, catalog, turn, ai } = selectionFixture();
  const original = browser.get(id);
  const { lat, lon, ...spot } = catalog.find((place) => place.id === 'ho-guom');
  catalog.push({ ...spot, id: 'pickup-fixture', name: 'Điểm Đón Xa', lat: 21.075, lon });
  const meal = catalog.find((place) => place.id === 'pho-gia-truyen');
  for (const [suffix, label] of [['lau', 'lẩu'], ['nuong', 'nướng']]) {
    catalog.push({ ...meal, id: `dinner-${suffix}`, name: `Bếp thử ${label}`, cost: 200_000,
      topicEvidence: [{ kind: 'topic', label, basis: 'offer', sourceUrl: `https://example.invalid/${suffix}` }] });
  }
  const request = 'Xếp cà phê trứng 14–15h → Dạo quanh Hồ Gươm lúc 15:30 → từ 19h ăn lẩu hoặc nướng, 200–300k/người';
  const initial = await turn(request);
  await turn('1');
  const dinner = await turn('1');
  assert.ok(dinner.cards.every(({ start }) => start === at('19:00')));

  const question = await turn('18h tôi phải qua đón bạn, giữ bữa tối 19h');
  assert.match(question.reply, /đón bạn ở đâu lúc 18:00.*bữa tối 19:00/su);
  assert.equal(question.state.requestId, initial.state.requestId);
  assert.equal(question.state.awaiting.type, 'pickup');
  assert.deepEqual(question.state.picks.slice(0, 2), dinner.state.picks.slice(0, 2));
  assert.equal(question.cards, undefined);
  assert.deepEqual(browser.get(id).draft, original.draft);
  assert.deepEqual(browser.get(id).confirmed, original.confirmed);

  const options = await turn('Điểm Đón Xa');
  assert.match(options.reply, /Giữ mốc đón bạn 18:00.*Chưa kịp bữa tối lúc 19:00.*phút đi bộ/su);
  assert.equal(options.state.scheduleReason, 'schedule-walk');
  assert.equal(options.state.requestId, initial.state.requestId);
  assert.deepEqual(options.state.picks.slice(0, 2), dinner.state.picks.slice(0, 2));
  assert.ok(options.cards.length);
  assert.ok(options.cards.every(({ start }) => start > at('19:00')));
  assert.equal(options.plan, undefined);

  const selected = await turn('1');
  assert.match(selected.reply, /thời lượng thực tế/u);
  assert.equal(selected.plan, undefined);
  assert.deepEqual(browser.get(id).draft, original.draft);
  assert.deepEqual(browser.get(id).confirmed, original.confirmed);
  assert.equal(browser.get(id).agentReceipts, undefined);
  assert.equal(ai.stats()[0].spent, 0);
});

test('date advice uses its one remaining model call on cafés and keeps the selected branch during local meal fallback', async () => {
  const { store, id, catalog, prepare, run, model } = fixture();
  const initial = store.get(id);
  const calls = [];
  const options = { model: (input) => {
    calls.push(input.candidates.map(({ id }) => id));
    return calls.length === 1 ? model(input) : { notice: 'Đã hết lượt AI của pilot. Đang dùng luật cục bộ.' };
  } };
  const message = 'Tôi đang có ý muốn một cái date với người yêu, ở một quán cafe không gian đẹp chụp ảnh được và tôi định đi từ 10h ra đó chụp ảnh rồi đi ăn gì đó ngon ngon, gợi ý cho tôi nhé';
  const cafes = await run(prepare(message), options);
  assert.deepEqual(calls, [['dinh-cafe', 'giang-cafe']]);
  assert.match(cafes.reply, /Chưa có nguồn xác minh góc chụp ảnh/);
  assert.equal(cafes.cards.length, 2);
  const meal = await run(prepare('1', cafes.state), options);
  assert.deepEqual(meal.prompts.map(p => p.text), ['Bữa chính', 'Ăn nhẹ', 'Khác']);
  assert.equal(calls.length, 1);
  const pho = catalog.find(p => p.id === 'pho-gia-truyen');
  catalog.push({ ...pho, id: 'test-lunch', name: 'Bếp trưa', category: 'Bữa chính', hours: [{ start: '10:00', end: '15:00' }] });
  const lunch = await run(prepare('Bữa chính', meal.state), options);
  assert.equal(lunch.state.picks[0].id, 'dinh-cafe');
  assert.deepEqual(lunch.cards.map(card => card.id), ['test-lunch', 'pho-gia-truyen']);
  assert.match(lunch.reply, /hết lượt.*Cà phê Đinh.*Ngoài giờ mở cửa tham khảo/s);
  assert.deepEqual(store.get(id), initial);
});

test('photography at a café requires a café, while a separate photo stop remains a second visit', async () => {
  const { catalog, prepare, run } = fixture();
  const cafe = catalog.find(p => p.id === 'giang-cafe');
  cafe.topicEvidence = [{ ...verifiedVibe, label: 'chụp ảnh', sourceUrl: 'https://example.invalid/giang-photo' }];
  const same = await run(prepare('Gợi ý quán café để chụp ảnh'));
  assert.equal(same.state.stages.length, 1);
  assert.deepEqual(same.cards.map(c => c.id), ['giang-cafe']);
  assert.equal(same.cards[0].citations[0].sourceUrl, cafe.topicEvidence[0].sourceUrl);
  const separate = await run(prepare('Uống café rồi đi chụp ảnh ở chỗ khác'));
  assert.equal(separate.state.stages.length, 2);
  const next = await run(prepare('1', separate.state));
  assert.match(next.reply, /Cà phê Đinh/);
  assert.ok(next.choices.some(id => !id.includes('cafe')));
  catalog.splice(0, catalog.length);
  assert.match((await run(prepare('Gợi ý quán café để chụp ảnh'))).reply, /chưa có địa điểm được duyệt/);
});

const mealBudgetPrompt = 'Tìm café 14–15h, sau đó hoạt động nhẹ, từ 19h ăn lẩu hoặc nướng, tầm 200–300k/người.';

function mealBudgetFixture(cost = 250_000) {
  const fixture = selectionFixture();
  const { catalog } = fixture;
  const cafe = catalog.find(({ id }) => id === 'dinh-cafe');
  catalog.find(({ id }) => id === 'ho-guom').cost = 20_000;
  catalog.splice(catalog.findIndex(({ id }) => id === 'pho-gia-truyen'), 1, { ...cafe, id: 'pho-gia-truyen', name: 'Bếp Lẩu Thử', category: 'Ăn uống', icon: 'food', cost,
    topicEvidence: [{ kind: 'topic', label: 'lẩu', basis: 'offer', sourceUrl: 'https://example.invalid/budget-dinner' }] });
  return fixture;
}

test('meal budget follows the dinner card while advice uses the configured trip budget', async () => {
  const { browser, id, turn } = mealBudgetFixture();
  await browser.setCalendarPreferences(id, { budget: 400_000 });
  const original = browser.get(id);
  const first = await turn(mealBudgetPrompt);
  assert.ok(first.cards.some(({ id }) => id === 'dinh-cafe'));
  assert.deepEqual(first.state.budgets.meals[2], { min: 200_000, max: 300_000, cap: 300_000 });
  const dinner = await turn('Chọn Cà phê Đinh');
  assert.deepEqual(dinner.state.budgets, first.state.budgets);
  assert.deepEqual(dinner.state.picks.slice(0, 2).map(({ id }) => id), ['dinh-cafe', 'ho-guom']);
  assert.equal(dinner.cards[0].id, 'pho-gia-truyen');
  assert.match(dinner.reply, /200\.000–300\.000.*325\.000.*400\.000/su);
  const selected = await turn('1');
  assert.equal(selected.plan, undefined);
  assert.match(selected.reply, /325\.000 ₫/u);
  assert.deepEqual(browser.get(id).draft, original.draft);
  assert.deepEqual(browser.get(id).confirmed, original.confirmed);
});

test('applying selected cards rechecks trip budget separately and writes one undoable receipt', async () => {
  const { id, browser, turn, apply } = mealBudgetFixture();
  await browser.setCalendarPreferences(id, { budget: 400_000 });
  const original = browser.get(id);
  for (const message of [mealBudgetPrompt.replace('Tìm', 'Xếp'), 'Chọn Cà phê Đinh', 'Chọn Dạo quanh Hồ Gươm']) {
    await turn(message);
    assert.deepEqual(browser.get(id).draft, original.draft);
  }
  const selected = await turn('1');
  assert.equal(selected.plan.steps[2].selection.id, 'pho-gia-truyen');
  assert.match(selected.reply, /325\.000 ₫/u);
  await browser.setCalendarPreferences(id, { budget: 320_000 });
  const blocked = await apply(selected);
  assert.equal(blocked.stage, 2);
  assert.match(blocked.reason, /325\.000 .*vượt ngân sách 320\.000/u);
  assert.equal(browser.get(id).draft.calendar.events.length, 0);
  await browser.setCalendarPreferences(id, { budget: 400_000 });
  const applied = await apply(selected);
  assert.equal(applied.receipt.added.length, 3);
  assert.equal((await apply(selected)).replayed, true);
  assert.equal(Object.keys(browser.get(id).agentReceipts).length, 1);
  await browser.undoCalendar(id, applied.receipt.undoId);
  assert.deepEqual(browser.get(id).draft, original.draft);
  assert.deepEqual(browser.get(id).confirmed, original.confirmed);
});

test('a detached budget asks once, keeps the answer through card choices, and respects an explicit trip total', async () => {
  const { browser, id, turn } = mealBudgetFixture();
  const question = await turn(mealBudgetPrompt.replace('tầm', 'ngân sách tầm'));
  assert.equal(question.reply, 'Khoản này dành cho bữa tối hay cả chuyến?');
  const cafe = await turn('Bữa tối');
  assert.equal(cafe.state.requestId, question.state.requestId);
  const dinner = await turn('Chọn Cà phê Đinh');
  assert.equal(dinner.state.budgets.meals[2].cap, 300_000);
  assert.match(dinner.reply, /325\.000 ₫/u);
  const request = mealBudgetPrompt.replace('tầm 200–300k/người.', 'tầm 200–300k/người, tổng cả chuyến tối đa 320k/người.');
  const explicit = await turn(request.replace('Tìm', 'Xếp'));
  assert.equal(explicit.state.budgets.trip.cap, 320_000);
  assert.equal(explicit.state.budgets.meals[2].cap, 300_000);
  await turn('Chọn Cà phê Đinh');
  const blocked = await turn('Chọn Dạo quanh Hồ Gươm');
  assert.match(blocked.reply, /325\.000 .*vượt ngân sách 320\.000/u);
  assert.equal(browser.get(id).draft.calendar.events.length, 0);
});

test('an unpriced dinner card requires acceptance and is counted separately from a free visit', async () => {
  const { browser, id, turn, apply, catalog } = mealBudgetFixture(null);
  catalog.find(({ id }) => id === 'ho-guom').cost = 0;
  const original = browser.get(id);
  await turn(mealBudgetPrompt.replace('Tìm', 'Xếp'));
  await turn('Chọn Cà phê Đinh');
  const dinner = await turn('Chọn Dạo quanh Hồ Gươm');
  assert.equal(dinner.cards[0].id, 'pho-gia-truyen');
  const question = await turn('1');
  assert.match(question.reply, /chưa có giá/u);
  assert.deepEqual(question.state.picks.slice(0, 2).map(({ id }) => id), ['dinh-cafe', 'ho-guom']);
  assert.deepEqual(question.prompts.map(({ text }) => text), ['Chấp nhận giá chưa rõ', 'Chọn nơi có giá']);
  assert.deepEqual(browser.get(id).draft, original.draft);
  const accepted = await turn('Chấp nhận giá chưa rõ');
  assert.match(accepted.reply, /55\.000 .*1 lượt chưa có giá/su);
  assert.equal(accepted.state.budgets.meals[2].cap, 300_000);
  assert.equal((await apply(accepted)).receipt.added.length, 3);
  assert.deepEqual(browser.get(id).confirmed, original.confirmed);
});

test('raising the meal cap in chat keeps the café and activity picks and leaves the trip budget in force', async () => {
  const { id, browser, turn, apply } = mealBudgetFixture(310_000);
  await browser.setCalendarPreferences(id, { budget: 400_000 });
  const original = browser.get(id);
  await turn(mealBudgetPrompt.replace('Tìm', 'Xếp'));
  await turn('Chọn Cà phê Đinh');
  const blocked = await turn('Chọn Dạo quanh Hồ Gươm');
  assert.match(blocked.reply, /310\.000 .*vượt ngân sách bữa này 300\.000/u);
  assert.equal(blocked.plan, undefined);
  assert.deepEqual(browser.get(id).draft, original.draft);
  const raised = await turn('Bữa tối tối đa 320k/người');
  assert.equal(raised.state.budgets.meals[2].cap, 320_000);
  assert.deepEqual(raised.state.picks.slice(0, 2), blocked.state.picks.slice(0, 2));
  assert.deepEqual(browser.get(id).draft, original.draft);
  const selected = await turn('1');
  assert.match(selected.reply, /385\.000 .*400\.000/su);
  assert.equal((await apply(selected)).receipt.added.length, 3);
  assert.deepEqual(browser.get(id).confirmed, original.confirmed);
});

test('Agent replays a fresh catalog before saving with both budget scopes and current source evidence', async () => {
  const { id, browser, turn, apply, catalog } = mealBudgetFixture();
  await browser.setCalendarPreferences(id, { budget: 330_000 });
  const original = browser.get(id);
  for (const text of [mealBudgetPrompt.replace('Tìm', 'Xếp'), 'Chọn Cà phê Đinh', 'Chọn Dạo quanh Hồ Gươm']) await turn(text);
  const final = await turn('1');
  const refresh = (change) => async (ids) => {
    assert.deepEqual(ids, ['dinh-cafe', 'ho-guom', 'pho-gia-truyen']);
    const library = structuredClone(catalog);
    change(library.find(({ id }) => id === 'pho-gia-truyen'));
    return { library };
  };
  const meal = await apply(final, browser, { refreshCatalog: refresh((place) => { place.cost = 310_000; }) });
  assert.equal(meal.stage, 2);
  assert.match(meal.reason, /310\.000 .*vượt ngân sách bữa này 300\.000/u);
  const total = await apply(final, browser, { refreshCatalog: refresh((place) => { place.cost = 260_000; }) });
  assert.equal(total.stage, 2);
  assert.match(total.reason, /335\.000 .*vượt ngân sách 330\.000/u);
  const missingEvidence = await apply(final, browser, { refreshCatalog: refresh((place) => { place.topicEvidence = []; }) });
  assert.equal(missingEvidence.stage, 2);
  assert.match(missingEvidence.reason, /Bằng chứng.*thay đổi/u);
  assert.deepEqual(browser.get(id).draft, original.draft);
  assert.deepEqual(browser.get(id).confirmed, original.confirmed);
  assert.equal(browser.get(id).agentReceipts, undefined);
});

test('fresh catalog failure keeps the draft while unrelated changes and repeat submissions permit one write', async () => {
  const { id, adapter, browser, otherTab, turn, apply, catalog } = mealBudgetFixture();
  const original = browser.get(id);
  for (const text of [mealBudgetPrompt.replace('Tìm', 'Xếp'), 'Chọn Cà phê Đinh', 'Chọn Dạo quanh Hồ Gươm']) await turn(text);
  const final = await turn('1');
  const failed = await apply(final, browser, { refreshCatalog: async () => ({ reason: 'Chưa đọc được Library dùng chung.' }) });
  assert.equal(failed.retry, true);
  assert.equal(failed.stage, undefined);
  assert.deepEqual(browser.get(id).draft, original.draft);

  const library = structuredClone(catalog);
  library.find(({ id }) => id === 'trang-tien').cost = 100_000;
  let reads = 0;
  let writes = 0;
  const { setItem } = adapter;
  adapter.setItem = (key, value) => {
    if (key === tripStoragePrefix + id) writes++;
    return setItem(key, value);
  };
  const refreshCatalog = async () => { reads++; return { library }; };
  const [saved, repeated] = await Promise.all([apply(final, browser, { refreshCatalog }), apply(final, otherTab, { refreshCatalog })]);
  assert.equal(writes, 1);
  assert.equal(reads, 1);
  assert.equal(repeated.replayed, true);
  assert.deepEqual(repeated.receipt, saved.receipt);
  const reopened = createTripStore(adapter);
  assert.deepEqual(reopened.get(id).confirmed, original.confirmed);
  reopened.undoCalendar(id, saved.receipt.undoId);
  assert.deepEqual(reopened.get(id).draft, original.draft);
});

test('apply the latest advice after reload, or ask which suggested branch to apply', async () => {
  const { id, store, prepare, run } = fixture();
  const message = 'sắp xếp vào lịch của tôi luon đi';
  const resume = (text, state) => beginTripAgent(id, text, structuredClone(state), calendarOf(store.get(id).draft), { allowAutoSave: true });
  const advice = await run(prepare('Gợi ý Cà phê Đinh lúc 14h'));
  assert.ok(!advice.plan);
  const local = { model: () => assert.fail('apply must not call a model') };
  const applied = await run(resume(message, advice.state), local);
  assert.equal(applied.plan.steps[0].selection.id, 'dinh-cafe');
  assert.equal(applied.plan.steps[0].selection.start, at('14:00'));
  const many = await run(prepare('Gợi ý cà phê lúc 14h'));
  assert.ok(many.state.adviceOptions.length > 1);
  const direct = await run(resume('lấy quán này luôn', advice.state), local);
  assert.equal(direct.plan.steps[0].selection.id, 'dinh-cafe');
  const ask = await run(resume('lấy quán này luôn', many.state), local);
  assert.match(ask.reply, /phương án nào/u);
  assert.ok(!ask.plan);
  const second = await run(resume('phương án 2', ask.state), local);
  assert.equal(second.plan.steps[0].selection.id, many.state.adviceOptions[1].id);
  const other = await run(resume(message, { ...advice.state, tripId: 'other' }), local);
  assert.ok(!other.plan);
});

test('egg coffee class requires branch-specific activity evidence even during fallback', async () => {
  const { catalog, prepare, run, store, id } = fixture();
  const original = store.get(id);
  const place = catalog.find(({ id }) => id === 'dinh-cafe');
  const sourceUrl = 'https://example.invalid/branch/class';
  place.topicEvidence.push({ ...verifiedDish, label: 'lớp pha cà phê trứng', sourceUrl });
  const ask = () => prepare('Lớp pha cà phê trứng');
  const missing = await run(ask());
  assert.match(missing.reply, /chưa có bằng chứng/u);
  place.sources = [{ url: sourceUrl, note: '390.000 ₫/người cho workshop.' }];
  const seen = [];
  const result = await run(ask(), { model: async ({ candidates }) => {
    seen.push(...candidates.map(({ id }) => id));
    return { notice: 'Hết lượt.' };
  } });
  assert.deepEqual(seen, [place.id]);
  assert.deepEqual(result.choices, seen);
  assert.equal(result.citations[0].sourceUrl, sourceUrl);
  assert.match(result.reply, /390.000.*workshop.*xác nhận chỗ/su);
  assert.doesNotMatch(result.reply, /08:00/u);
  assert.equal(result.plan, undefined);
  const follow = await run(prepare('cho do gia bao nhieu?', result.state));
  assert.match(follow.reply, /390.000/u);
  assert.deepEqual(store.get(id), original);
});

test('ordinal follow-up resolves the pending price question without applying the recommendation', async () => {
  const { id, store, prepare, run, catalog } = fixture();
  const original = store.get(id);
  const state = prepare('Gợi ý uống cà phê trứng');
  state.adviceOptions = catalog.slice(0, 2).map(({ id, name }) => ({ id, name }));
  state.running = false;
  const ask = await run(prepare('chỗ đó giá bao nhiêu?', state));
  assert.match(ask.reply, /địa điểm nào/u);
  const next = await run(prepare('quan thu hai nhe', JSON.parse(JSON.stringify(ask.state))));
  assert.ok(next.reply.includes(catalog[1].name));
  assert.deepEqual(next.state.adviceOptions, state.adviceOptions);
  assert.deepEqual(store.get(id), original);
});

test('progress reports only dispatched tools and keeps a price follow-up local', async () => {
  const { prepare, run } = fixture();
  const steps = [];
  const onProgress = step => steps.push(step);
  const request = prepare('Gợi ý Cà phê Đinh lúc 14h');
  await run(request, { onProgress, onTool: () => false });
  assert.deepEqual(steps, []);
  const result = await run(request, { onProgress });
  assert.deepEqual(steps, ['read', 'find', 'check']);
  steps.length = 0;
  await run(prepare('chỗ đó giá bao nhiêu?', result.state), {
    onProgress, model: () => assert.fail('price follow-up called the model'),
  });
  assert.deepEqual(steps, ['option']);
});

test('a new search reads approved changes and never sends stale candidates on read failure', async () => {
  const { prepare, run, catalog, store, id } = fixture();
  const before = store.get(id);
  const prompt = 'Gợi ý cà phê trứng lúc 14h';
  const failed = await run(prepare(prompt), {
    refreshCatalog: async () => ({ reason: 'Library tạm ngừng' }),
    model: () => assert.fail('stale shortlist'),
  });
  assert.match(failed.reply, /Library tạm ngừng/);
  assert.equal(failed.state.awaiting.type, 'retry');
  const approved = structuredClone(catalog.find(place => place.id === 'dinh-cafe'));
  approved.id = 'newly-approved';
  const result = await run(prepare('Kiểm tra lại', failed.state), {
    refreshCatalog: async () => {
      catalog.splice(0, catalog.length, approved);
      return { library: catalog };
    },
  });
  assert.deepEqual(result.choices, [approved.id]);
  assert.deepEqual(store.get(id), before);
});

test('a branch inquiry preserves the displayed choice, distinguishes evidence and stays read-only', async () => {
  const { id, catalog, store, prepare, run } = fixture();
  const original = store.get(id);
  const place = catalog.find(p => p.id === 'dinh-cafe');
  const address = 'https://example.invalid/location';
  place.sources = [{ url: address, supports: ['address'] }, { url: verifiedDish.sourceUrl }, { url: verifiedVibe.sourceUrl }];
  const initial = { tripId: id, adviceOptions: [catalog.find(p => p.id !== place.id), place], picks: [] };
  const local = { model: () => assert.fail('inquiry dispatched provider') };
  const detail = await run(prepare('Quán thứ hai thì sao?', initial), local);
  const source = await run(prepare('Cho mình xem nguồn món này', detail.state), local);
  assert.equal(source.citations[0].sourceUrl, verifiedDish.sourceUrl);
  assert.ok(!source.reply.includes(address));
  assert.ok((await run(prepare('Nguồn địa chỉ?', source.state), local)).reply.includes(address));
  assert.match((await run(prepare('Nguồn giá?', source.state), local)).reply, /Chưa có nguồn/);
  place.sources = [];
  assert.match((await run(prepare('Nguồn món này?', source.state), local)).reply, /Chưa có nguồn/);
  assert.deepEqual(store.get(id), original);
});

test('applying advice stays explicit and a question cannot authorize saving', async () => {
  const { appliesAdvice } = await import('../public/trip-agent.js');
  assert.equal(appliesAdvice('Cho chỗ này vào lịch luôn'), true);
  assert.equal(appliesAdvice('Cho chỗ này vào lịch luôn?'), false);
  assert.equal(appliesAdvice('Đừng áp dụng phương án đó'), false);
  const { visitEdit } = await import('../public/chat-visit-edit.js');
  const first = { id: 'a', placeId: 'p', start: 600, end: 645, title: 'A' };
  const calendar = { events: [first] };
  assert.equal(visitEdit('Dịch xuống 20 phút', calendar, []).command.start, 620);
  calendar.events.push({ ...first, id: 'b', start: 700, end: 745 });
  assert.equal(visitEdit('Xóa cái vừa thêm', calendar, []).command, undefined);
  assert.equal(visitEdit('Dịch xuống 20 phút', calendar, []).command, undefined);
});
