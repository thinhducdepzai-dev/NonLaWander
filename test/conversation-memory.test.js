import test from 'node:test';
import assert from 'node:assert/strict';
import { remember, conversationState, buildConversationContext, contextLimit, reviseCriteria } from '../public/conversation-memory.js';
import { beginTripAgent, runTripAgent } from '../public/trip-agent.js';
import { createTripStore } from '../public/trips.js';

function sample() {
  const trip = { id: 'trip-a', draft: { calendar: { events: [] } } };
  const agent = { tripId: trip.id, turnId: 'turn-1', requestId: 'request-1',
    stages: ['cà phê trứng', 'ăn trưa'], picks: [{ id: 'cafe' }, null],
    message: 'Tư vấn ăn trưa', adviceOptions: [{ id: 'b', name: 'Bình' }, { id: 'a', name: 'An' }] };
  trip.conversation = remember(trip, { agent, messages: [] });
  return trip;
}

test('stable option positions survive narrowing, reload and a reversed catalog', async () => {
  const trip = sample();
  trip.conversation = remember(trip, { agent: { ...trip.conversation.agent, focusId: 'b',
    adviceOptions: [{ id: 'b', name: 'Bình' }] } });
  const memory = conversationState(JSON.parse(JSON.stringify(trip)));
  assert.equal(memory.selected, 'turn-1/0');
  const state = beginTripAgent(trip.id, 'Quán thứ hai thì sao?', trip.conversation.agent, trip.draft.calendar, { memory });
  const result = await runTripAgent({ state, activeTripId: () => trip.id, getTrip: () => trip,
    catalog: () => [{ id: 'a', name: 'An' }, { id: 'b', name: 'Bình' }], model: assert.fail });
  assert.equal(result.state.focusId, 'a');
  assert.equal(result.plan, undefined);
  const stale = beginTripAgent(trip.id, 'Lấy quán thứ hai luôn', state, trip.draft.calendar, { memory, allowAutoSave: true });
  assert.ok(stale.adviceReply);
  assert.equal(stale.preview, undefined);
});

test('same names require clarification and cancellation retires executable options', () => {
  const trip = sample();
  const agent = trip.conversation.agent;
  agent.adviceOptions[1].name = 'Bình';
  const ask = beginTripAgent(trip.id, 'Bình giá bao nhiêu?', agent, trip.draft.calendar);
  assert.equal(ask.inquiry.target, undefined);
  trip.conversation = remember(trip, { agent: null, visitEdit: null });
  const state = conversationState(trip);
  assert.equal(state.order, undefined);
  assert.equal(state.pending, null);
  assert.equal(beginTripAgent(trip.id, 'Chọn 2', null, trip.draft.calendar, { memory: state }).picks.length, 0);
});

test('stage and budget scope, revocation and change leave other choices intact', () => {
  const trip = sample();
  const a = reviseCriteria(trip.conversation.agent, [
    { field: 'budget', value: 200000, unit: 'person', stage: 1 },
    { field: 'budget', value: 500000, unit: 'group' },
    { field: 'vibe', value: 'yên tĩnh', strength: 'preferred', stage: 0 },
    { field: 'rejected', value: 'x', stage: 1 },
  ]);
  assert.equal(a.picks[0].id, 'cafe');
  const b = reviseCriteria(a, [{ field: 'budget', unit: 'person', stage: 1, value: null }]);
  assert.deepEqual(b.constraints.map(c => c.value), [500000, 'yên tĩnh', 'x']);
  assert.throws(() => reviseCriteria(a, [{ field: 'admin', value: 'true' }]));
});

test('legacy reads do not migrate storage and unrelated trips cannot supply state', () => {
  let writes = 0;
  const db = new Map();
  const store = createTripStore({ getItem: k => db.get(k), setItem(k,v) { writes++; db.set(k,v); } });
  const { id } = store.create();
  const before = writes;
  assert.equal(conversationState(store.get(id)).revision, 0);
  assert.equal(writes, before);
  assert.equal(store.saveConversation(id, sample().conversation), null);
  assert.equal(writes, before);
  assert.equal(buildConversationContext({ ...sample(), id }, 'Giá?').referencedPlaces.length, 0);
});

test('minimal context has a byte limit, rejects credentials and ignores raw sources and history', () => {
  const trip = sample();
  const message = 'Giá chỗ vừa chọn thế nào?';
  const agent = trip.conversation.agent;
  agent.stages = Array(90).fill('ă'.repeat(200));
  agent.adviceOptions[0].sourceUrl = 'https://example.invalid/?token=secret';
  agent.message = 'Authorization: Bearer abc';
  trip.conversation.messages = Array(300).fill({ text: 'sensitive-history' });
  const ctx = buildConversationContext(trip, message);
  assert.equal(ctx.userMessage, message);
  assert.ok(Buffer.byteLength(JSON.stringify(ctx)) <= contextLimit);
  assert.doesNotMatch(JSON.stringify(ctx), /secret|sensitive-history|Bearer/);
  assert.throws(() => buildConversationContext(trip, 'cookie=private'));
  assert.throws(() => buildConversationContext(trip, 'a'.repeat(4000)));
});

test('a second tab cannot restore old choices using a stale chat object', () => {
  const db = new Map();
  const storage = { getItem: k => db.get(k), setItem: (k,v) => db.set(k,v) };
  const a = createTripStore(storage);
  const b = createTripStore(storage);
  const { id } = a.create();
  const old = a.saveConversation(id, { messages: [], agent: { tripId: id, requestId: 'one' } }).conversation;
  b.saveConversation(id, current => ({ ...current, agent: null }));
  assert.equal(a.saveConversation(id, old), null);
  assert.equal(a.get(id).conversation.agent, null);
});

test('comparison retains two distinct IDs and a new request expires it', () => {
  const trip = sample();
  const agent = { ...trip.conversation.agent, message: 'So giá Bình và An' };
  trip.conversation = remember(trip, { agent });
  assert.deepEqual(conversationState(trip).comparison, { ids: ['b','a'], attribute: 'gia' });
  trip.conversation = remember(trip, { agent: { tripId: trip.id, requestId: 'other', stages: ['Lớp học'] } });
  const state = conversationState(trip);
  assert.equal(state.comparison, undefined);
  assert.equal(state.order, undefined);
  assert.deepEqual(state.previous.ids, ['b','a']);
});

test('an inquiry about a historical branch cannot authorize a different live preview', () => {
  const trip = sample();
  const previous = { ...trip.conversation.agent, focusId: 'a', adviceOptions: [{ id: 'b', preview: {} }] };
  const result = beginTripAgent(trip.id, 'Áp dụng phương án đó', previous, trip.draft.calendar, { allowAutoSave: true });
  assert.ok(result.adviceReply);
  assert.equal(result.preview, undefined);
});
