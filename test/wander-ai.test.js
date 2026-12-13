import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkedOptions, createAiClient } from '../public/ai-options.js';
import { calendarOf, wallMinute } from '../public/calendar.js';
import { calendarDemoReply, chatOptionRequest } from '../public/calendar-ai.js';
import { planningForm, planningOptionRequest } from '../public/calendar-planning.js';
import { createTripStore } from '../public/trips.js';
import { createWanderAi, createWanderLedger, maxCallCost, wanderLimit } from '../wander-ai.mjs';

const at = (time, date = '2026-12-18') => wallMinute(date, time);
const pick = (id) => ({ ids: [id], custom: '' });
function tripFixture({ end = at('23:00'), idea = 'chup-anh', vibe = 'culture', budget = '250000', wards = ['00082'] } = {}) {
  const storage = new Map();
  const adapter = { get length() { return storage.size; }, key: (index) => [...storage.keys()][index],
    getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
  const store = createTripStore(adapter);
  const { id } = store.create();
  store.setCalendarRange(id, at('08:00'), end);
  store.setCalendarMode(id, 'manual');
  store.savePlanning(id, { key: 'people', value: '3', step: 1 });
  store.savePlanning(id, { key: 'vibe', value: pick(vibe), step: 2 });
  store.savePlanning(id, { key: 'idea', value: pick(idea), step: 3 });
  store.savePlanning(id, { key: 'area', value: { ids: [], custom: '', wardIds: wards }, step: 4 });
  store.savePlanning(id, { key: 'budget', value: budget, step: 5 });
  store.savePlanning(id, { key: 'transport', value: pick('walk'), step: 6 });
  const initial = store.get(id);
  const calendar = calendarOf(initial.draft);
  const answers = planningForm(initial).answers;
  return { store, adapter, id, initial, calendar, answers, input: planningOptionRequest(initial, calendar, answers) };
}

const option = (ids) => ({ ids, reason: 'Khớp dữ liệu Library.' });

test('same planning prompt and Library give one local route and distinct mock alternatives with verified IDs', async () => {
  const { store, id, initial, input } = tripFixture();
  assert.deepEqual(input.candidates.map(({ id }) => id), ['nha-hat-lon', 'ngoc-son', 'nha-tho', 'ma-may']);
  assert.ok(input.candidates.every(({ evidence }) => evidence.includes('Văn hóa')));
  assert.equal(input.context.people, 3);
  assert.equal(input.context.budget, 250_000);
  assert.deepEqual(input.context.wardIds, ['00082']);
  const rules = store.previewPlanning(id);
  const service = createWanderAi({ mode: 'mock' });
  const { options } = await service.suggest(input);
  assert.equal(options.length, 3);
  const model = options.map(({ ids }) => store.previewPlanning(id, ids));
  assert.match(rules.impact.times[0], /Nhà hát Lớn/);
  assert.deepEqual(new Set(model.map(({ signature }) => signature)).size, 3);
  assert.ok(model.every(({ impact }) => impact.cost.includes('750.000 ₫')));
  assert.deepEqual(store.get(id), initial);
  assert.equal(service.stats()[0].spent, 0);
  assert.equal(service.stats()[0].attempts, 1);
});

test('a grouped model option must fit every suggested place or fixed session before it can apply', () => {
  const { store, id } = tripFixture();
  const ids = ['ngoc-son', 'nha-tho'];
  assert.equal(store.previewPlanning(id, ids).impact.times.length, 2);
  const fixture = tripFixture({ idea: 'event-session' });
  fixture.store.changeCalendar(fixture.id, { type: 'create', event: {
    title: 'Cuộc hẹn', category: 'rest', start: at('20:00'), end: at('21:00'),
  } });
  const snapshot = fixture.store.get(fixture.id);
  const overlap = ['session:hoa-nhac-20261218-1730', 'session:hoa-nhac-20261218-1930'];
  assert.match(fixture.store.previewPlanning(fixture.id, overlap).error, /trùng giờ/);
  assert.deepEqual(fixture.store.get(fixture.id), snapshot);
});

test('shortlist uses documented dishes and full session times within the Hanoi trip', () => {
  const dish = tripFixture({ idea: 'pho', vibe: 'food' }).input;
  assert.deepEqual(dish.candidates.map(({ id }) => id), ['pho-gia-truyen']);
  const event = tripFixture({ idea: 'event-session', end: at('20:00') });
  assert.deepEqual(event.input.candidates.map(({ id }) => id), ['session:hoa-nhac-20261218-1730']);
  event.answers.idea.custom = 'Hòa nhạc cuối tuần lúc 19:30 ngày 19/12/2026';
  assert.deepEqual(planningOptionRequest(event.initial, event.calendar, event.answers).candidates, []);
  const narrow = tripFixture({ idea: 'event-session', end: at('21:00') });
  narrow.answers.idea.custom = 'Hòa nhạc cuối tuần lúc 19:30 ngày 18/12/2026';
  assert.deepEqual(planningOptionRequest(narrow.initial, narrow.calendar, narrow.answers).candidates.map(({ id }) => id),
    ['session:hoa-nhac-20261218-1930']);
});

test('chat hands advice only to the model, preserves date checks, and an explicit edit has a stale-safe preview', () => {
  const { store, id, calendar, initial } = tripFixture();
  const question = 'Gợi ý chụp ảnh';
  const advice = calendarDemoReply(question, calendar, undefined, { wardIds: ['00082'] }, 8);
  const request = chatOptionRequest(question, advice, initial, calendar, ['00082']);
  assert.equal(request.candidates[0].id, 'nha-hat-lon');
  assert.equal(advice.command, undefined);
  const eventQuestion = 'Ngày 19/12/2026 có Hòa nhạc cuối tuần?';
  assert.equal(chatOptionRequest(eventQuestion, calendarDemoReply(eventQuestion, calendar), initial, calendar), undefined);

  const message = 'Thêm Cà phê Đinh lúc 10h';
  const command = calendarDemoReply(message, calendar);
  assert.equal(command.direct, true);
  assert.equal(chatOptionRequest(message, command, initial, calendar), undefined);
  const proposed = store.changeCalendar(id, command.command, { preview: true });
  assert.equal(proposed.issues.length, 0);
  assert.deepEqual(store.get(id).draft.calendar.events, []);
  store.setCalendarPreferences(id, { participants: 4, budget: 100_000 });
  const stale = store.changeCalendar(id, command.command, { expected: proposed.fingerprint });
  assert.equal(stale.stale, true);
  assert.deepEqual(store.get(id).draft.calendar.events, []);
  const written = store.changeCalendar(id, command.command, { expected: stale.fingerprint });
  assert.equal(written.trip.draft.calendar.events[0].placeId, 'dinh-cafe');
});

test('guided preview reviews a changed draft again, leaves another trip and snapshot alone, and applies once', () => {
  const { store, adapter, id, initial } = tripFixture();
  const { id: another } = store.create();
  const { confirmed } = store.confirm(id);
  assert.match(store.applyPlanning(id).error, /Xem trước/);
  const otherBefore = store.get(another);
  const ids = ['ngoc-son'];
  const preview = store.previewPlanning(id, ids);
  store.rename(id, 'Đổi tên');
  assert.equal(store.previewPlanning(id, ids).fingerprint, preview.fingerprint);
  assert.deepEqual(store.get(id).draft, initial.draft);
  const busy = store.changeCalendar(id, { type: 'create', event: {
    title: 'Giữ chỗ', category: 'rest', start: at('08:00'), end: at('09:00'),
  } }).event;
  const stale = store.applyPlanning(id, { candidateIds: ids, expected: preview.fingerprint });
  assert.equal(stale.stale, true);
  assert.equal(store.get(id).draft.calendar.events.length, 1);
  const applied = store.applyPlanning(id, { candidateIds: ids, expected: stale.fingerprint });
  assert.ok(applied.receipt);
  const after = createTripStore(adapter).get(id);
  assert.equal(after.draft.calendar.events[0].id, busy.id);
  assert.equal(after.draft.calendar.events[1].placeId, 'ngoc-son');
  assert.equal(after.draft.participants, 3);
  assert.deepEqual(after.confirmed, confirmed);
  assert.deepEqual(store.get(another), otherBefore);
  assert.deepEqual(store.applyPlanning(id, { candidateIds: ids, expected: stale.fingerprint }).receipt, applied.receipt);
  assert.deepEqual(store.get(id), after);
});

test('guided preview blocks an insufficient group budget on the existing schedule', () => {
  const { store, id } = tripFixture({ budget: '10000' });
  store.changeCalendar(id, { type: 'create', event: {
    title: 'Đền Ngọc Sơn', category: 'sight', placeId: 'ngoc-son', start: at('10:00'), end: at('11:00'),
  } });
  const before = store.get(id);
  assert.match(store.previewPlanning(id).error, /vượt ngân sách nhóm/);
  assert.match(store.applyPlanning(id).error, /vượt ngân sách nhóm/);
  assert.deepEqual(store.get(id), before);
});

test('backend and browser both reject unknown IDs and permutations of the same option', async () => {
  const { input } = tripFixture();
  const id = input.candidates[0].id;
  const other = input.candidates[1].id;
  const invalid = { options: [option([id]), option(['unknown-id'])] };
  assert.equal(checkedOptions({ options: [option([id, other]), option([other, id])] }, input.candidates), null);
  const service = createWanderAi({ mode: 'mock', provider: () => ({ payload: invalid }) });
  assert.deepEqual(await service.suggest(input), { code: 'provider', reason: 'candidate-id' });
  const browser = createAiClient(async () => Response.json(invalid));
  assert.match((await browser.options(input)).notice, /dùng luật cục bộ/);
  const offline = createAiClient(async () => { throw new TypeError('offline'); });
  assert.match((await offline.options(input)).notice, /Không kết nối được AI.*luật cục bộ/);
  assert.equal(await offline.available(), null);
});

test('HTTP 200 response failures distinguish reading, envelope, output JSON and candidate validation', async (t) => {
  const { input } = tripFixture();
  const usage = { input_tokens: 400, output_tokens: 100 };
  const wrapped = (text) => Response.json({ status: 'completed', usage, output: [{ content: [{ type: 'output_text', text }] }] });
  const outcomes = [
    ['response-read', () => new Response('PRIVATE invalid envelope'), false],
    ['response-shape', () => Response.json({ status: 'completed', usage, output: { private: true } }), true],
    ['response-incomplete', () => Response.json({ status: 'incomplete', usage }), true],
    ['refusal', () => Response.json({ status: 'completed', usage, output: [{ content: [{ type: 'refusal' }] }] }), true],
    ['output-json', () => wrapped('PRIVATE invalid output'), true],
    ['options-shape', () => wrapped('{"options":null}'), true],
    ['candidate-id', () => wrapped(JSON.stringify({
      options: [option([input.candidates[0].id]), option(['unlisted-id'])],
    })), true],
    ['options-duplicate', () => wrapped(JSON.stringify({
      options: [option([input.candidates[0].id]), option([input.candidates[0].id])],
    })), true],
  ];
  for (const [reason, fixture, settled] of outcomes) {
    await t.test(reason, async () => {
      const ledger = createWanderLedger(':memory:');
      try {
        const ai = createWanderAi({ mode: 'openai', key: 'test-key', ledger, fetcher: fixture });
        assert.deepEqual(await ai.suggest(input), { code: 'provider', reason });
        const [row] = ledger.stats();
        assert.equal(row.attempts, 1);
        assert.equal(row.spent, settled ? 750 : 0);
        assert.equal(row.unknown, settled ? 0 : maxCallCost);
      } finally {
        ledger.close();
      }
    });
  }
});

test('AI status retries recover in the same client and share a single pending GET', async () => {
  let calls = 0;
  let respond;
  const ai = createAiClient((path, options) => {
    assert.equal(path, '/api/wander-ai/status');
    assert.deepEqual(options, { cache: 'no-store' });
    calls++;
    if (calls === 1) return Promise.reject(new TypeError('offline'));
    if (calls === 2) return Response.json({ mode: 'off' });
    return new Promise((resolve) => { respond = resolve; });
  });
  assert.deepEqual(ai.availability, { mode: undefined, checking: false });
  assert.equal(await ai.available(), null);
  assert.equal(await ai.available(), null);
  assert.equal(calls, 1);
  assert.equal(await ai.available({ retry: true }), null);
  const request = ai.available({ retry: true });
  assert.equal(ai.available({ retry: true }), request);
  assert.equal(ai.available(), request);
  assert.deepEqual(ai.availability, { mode: null, checking: true });
  await Promise.resolve();
  assert.equal(calls, 3);
  respond(Response.json({ mode: 'mock' }));
  assert.equal(await request, 'mock');
  assert.deepEqual(ai.availability, { mode: 'mock', checking: false });
  assert.equal(await ai.available(), 'mock');
  assert.equal(calls, 3);
});

test('budget reservations are atomic, survive reopening, and gate retries after ambiguous failures', async (t) => {
  const { input } = tripFixture();
  const folder = mkdtempSync(join(tmpdir(), 'wander-budget-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const path = join(folder, 'usage.sqlite');
  const first = createWanderLedger(path, { limit: maxCallCost });
  const second = createWanderLedger(path, { limit: maxCallCost });
  let finish;
  const ai = createWanderAi({ mode: 'mock', ledger: first, provider: () => new Promise((resolve) => { finish = resolve; }) });
  const paid = ai.suggest(input);
  assert.equal(second.reserve('chat', 'mock', maxCallCost), null);
  finish({ retryable: true });
  assert.deepEqual(await paid, { code: 'budget' });
  assert.equal(first.stats()[0].attempts, 1);
  assert.equal(first.stats()[0].unknown, maxCallCost);
  first.close();
  second.close();
  const reopened = createWanderLedger(path, { limit: maxCallCost });
  assert.equal(reopened.reserve('chat', 'mock', maxCallCost), null);
  assert.equal(reopened.reserve('chat', 'openai', maxCallCost) !== null, true);
  reopened.close();
  assert.equal(wanderLimit, 45_000_000);
});

test('Agent pilot ledger blocks OpenAI dispatch and retry before exceeding the proposed ceiling', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'wander-pilot-27e-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const ledger = createWanderLedger(join(folder, 'pilot.sqlite'), { limit: 3_640_000 });
  try {
    const { input } = tripFixture();
    const agent = { tripId: 'pilot-trip', requestId: 'pilot-request', level: 'simple' };
    let calls = 0;
    const ai = createWanderAi({ mode: 'openai', key: 'test-key', ledger, fetcher: async () => {
      calls++;
      return new Response(null, { status: calls === 5 ? 400 : 503 });
    } });
    const send = (turnId) => ai.suggest({ ...input, task: 'chat', agent: { ...agent, requestId: turnId, turnId } });

    assert.equal((await send('turn-one')).code, 'provider');
    assert.equal(calls, 2);
    assert.equal((await send('turn-two')).code, 'provider');
    assert.equal(calls, 4);
    assert.equal((await send('turn-three')).code, 'provider');
    assert.equal(calls, 5);

    const blocked = await send('turn-four');
    assert.equal(blocked.code, 'budget');
    assert.equal(calls, 6);
    assert.deepEqual({ ...blocked.usage }, { attempts: 1, spent: 0, reserved: 0, unknown: maxCallCost });
    const fresh = await ai.suggest({ ...input, task: 'chat', agent: {
      ...agent, requestId: 'another-request', turnId: 'turn-five',
    } });
    assert.equal(fresh.code, 'budget');
    assert.equal(fresh.usage.attempts, 0);
    assert.equal(calls, 6);
    assert.equal(ai.stats()[0].unknown, 3_636_450);
  } finally {
    ledger.close();
  }
});

test('OpenAI adapter accounts for every mocked attempt and the off switch bypasses the provider', async () => {
  const { input } = tripFixture();
  const ledger = createWanderLedger(':memory:');
  let calls = 0;
  const ai = createWanderAi({ key: 'test-key', ledger, mode: 'openai', fetcher: async (url, request) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(request.headers.Authorization, 'Bearer test-key');
    const body = JSON.parse(request.body);
    assert.equal(body.store, false);
    assert.equal(body.tools, undefined);
    assert.equal(JSON.parse(body.input).context.people, 3);
    assert.deepEqual(JSON.parse(body.input).candidates, input.candidates);
    if (++calls === 1) return new Response(null, { status: 503 });
    return Response.json({
      status: 'completed', output: [{ content: [{ type: 'output_text', text: JSON.stringify({
        options: input.candidates.slice(0, 2).map(({ id }) => option([id])),
      }) }] }], usage: { input_tokens: 400, input_tokens_details: { cached_tokens: 100 }, output_tokens: 100 },
    });
  } });
  assert.equal((await ai.suggest(input)).options.length, 2);
  assert.equal(calls, 2);
  assert.deepEqual({ ...ai.stats()[0] }, { task: 'planning', mode: 'openai', attempts: 2, spent: 683,
    reserved: 0, unknown: maxCallCost, input: 400, cached: 100, output: 100 });
  const off = createWanderAi({ mode: 'off', key: 'test-key', ledger, provider: () => assert.fail('provider called') });
  assert.deepEqual(await off.suggest(input), { code: 'off' });
  assert.equal(calls, 2);
  ledger.close();
});
