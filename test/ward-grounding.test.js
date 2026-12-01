import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { approveLibrary } from '../public/library-import.js';

const recorded = JSON.parse(readFileSync(new URL('fixtures/ward-live-replay.json', import.meta.url), 'utf8'));
const data = new Map();
const storage = {
  get length() { return data.size; }, key: (index) => [...data.keys()][index],
  getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
};
const { candidate } = recorded;
const [{ libraryId: dropIn }] = approveLibrary(storage, [], { version: 1, candidates: [candidate] }, [[candidate.id, 'auto']]);
globalThis.localStorage = storage;

const { createTripStore } = await import('../public/trips.js');
const { calendarOf, wallMinute } = await import('../public/calendar.js');
const { calendarDemoReply, chatOptionRequest, chatRecommendationText } = await import('../public/calendar-ai.js');
const { planningForm, planningOptionRequest } = await import('../public/calendar-planning.js');
const { wardPreference } = await import('../public/wards.js');
const { placeById } = await import('../public/data.js');
const { checkedOptions, createAiClient } = await import('../public/ai-options.js');
const { createWanderAi, createWanderLedger } = await import('../wander-ai.mjs');

const at = (time) => wallMinute('2026-12-18', time);
const pick = (...ids) => ({ ids, custom: '' });
function prepareTrip() {
  const store = createTripStore(storage);
  const { id } = store.create();
  store.setCalendarRange(id, at('09:00'), at('17:00'));
  store.setCalendarMode(id, 'manual');
  store.setCalendarPreferences(id, { participants: 3, budget: 250000 });
  const event = store.changeCalendar(id, { type: 'create', event: {
    title: 'Hẹn gặp nhóm', category: 'other', start: at('11:00'), end: at('12:00'),
  } }).event;
  store.confirm(id);
  store.savePlanning(id, { key: 'people', value: '3', step: 1 });
  store.savePlanning(id, { key: 'vibe', value: pick('culture'), step: 2 });
  store.savePlanning(id, { key: 'idea', value: pick('chup-anh'), step: 3 });
  store.savePlanning(id, { key: 'area', value: { ...pick(), wardIds: ['00082'] }, step: 4 });
  store.savePlanning(id, { key: 'budget', value: '250000', step: 5 });
  store.savePlanning(id, { key: 'transport', value: pick('walk'), step: 6 });
  store.savePlanning(id, { key: 'places', value: pick(dropIn) });
  const trip = store.get(id);
  const calendar = calendarOf(trip.draft);
  const input = planningOptionRequest(trip, calendar, planningForm(trip).answers);
  return { store, id, trip, calendar, input, event };
}

test('verified inside/outside and unverified are distinct in Library, rule notes and model payloads', () => {
  const { trip, calendar, input } = prepareTrip();
  const expected = [
    { id: null, name: null, status: 'unverified' },
    { id: '00082', name: 'Cửa Nam', status: 'preferred' },
    { id: '00070', name: 'Hoàn Kiếm', status: 'outside' },
  ];
  const places = [dropIn, 'nha-hat-lon', 'nha-tho'].map((id) => placeById[id]);
  const geography = wardPreference(trip.wardIds);
  assert.deepEqual(places.map(geography.describe), expected);
  assert.deepEqual(places.map(({ id }) => input.candidates.find((entry) => entry.id === id).ward), expected);
  const note = geography.note(places);
  assert.match(note, /Drop In Café & Bistro · Chưa xác minh phường/u);
  assert.match(note, /Nhà hát Lớn Hà Nội · Thuộc phường ưu tiên Cửa Nam/u);
  assert.match(note, /Nhà thờ Lớn nằm ngoài các phường ưu tiên \(Hoàn Kiếm\)/u);
  assert.equal(wardPreference([]).describe(places[1]).status, 'verified');
  assert.match(wardPreference([]).note([places[0]]), /Chưa xác minh phường/u);

  const request = 'Gợi ý ghé Drop In Café & Bistro trong chuyến này?';
  const advice = calendarDemoReply(request, calendar, undefined, { wardIds: trip.wardIds });
  assert.match(advice.reply, /Chưa xác minh phường/u);
  assert.doesNotMatch(advice.reply, /nằm ngoài/u);
  assert.deepEqual(chatOptionRequest(request, advice, trip, calendar).candidates[0].ward, expected[0]);
});

test('replay the recorded OpenAI reason through an offline Responses mock and keep the valid draft proposal', async () => {
  const { store, id, trip, input, event } = prepareTrip();
  assert.match(recorded.planning.options[0].reason, /Cùng khu Cửa Nam/u);
  const ledger = createWanderLedger(':memory:');
  let recordedCalls = 0;
  const service = createWanderAi({ mode: 'openai', key: 'unit-fixture', ledger, fetcher: async (_url, { body }) => {
    recordedCalls++;
    const actual = JSON.parse(body);
    assert.match(actual.instructions, /Không suy luận phường của mục unverified/u);
    const schema = actual.text.format.schema;
    assert.deepEqual(schema.properties.options.items.required, ['ids', 'facts']);
    const candidates = JSON.parse(actual.input).candidates;
    assert.deepEqual(candidates.find(({ id }) => id === dropIn).ward, { id: null, name: null, status: 'unverified' });
    return Response.json({
      status: 'completed', usage: { input_tokens: 0, output_tokens: 0 },
      output: [{ content: [{ type: 'output_text', text: JSON.stringify(recorded.planning) }] }],
    });
  } });
  const browser = createAiClient(async () => Response.json(await service.suggest(input)));
  const { options } = await browser.options(input);
  assert.equal(recordedCalls, 1);
  assert.equal(ledger.stats()[0].spent, 0);
  ledger.close();
  assert.deepEqual(options.map(({ ids }) => ids), recorded.planning.options.map(({ ids }) => ids));
  const { ids, reason } = options[0];
  assert.doesNotMatch(reason, /Cùng khu Cửa Nam/u);
  assert.match(reason, /Drop In Café & Bistro · thời lượng gợi ý 45 phút/u);
  assert.match(reason, /Nhà hát Lớn Hà Nội · Chụp ảnh, Văn hóa/u);
  const preview = store.previewPlanning(id, ids);
  assert.match(preview.impact.notes.join(' '), /Chưa xác minh phường/u);
  assert.match(preview.impact.notes.join(' '), /Thuộc phường ưu tiên Cửa Nam/u);
  assert.deepEqual(store.get(id).draft, trip.draft);
  assert.match(store.applyPlanning(id, { candidateIds: ids }).error, /Xem trước/u);
  assert.deepEqual(store.get(id).draft, trip.draft);
  store.applyPlanning(id, { candidateIds: ids, expected: preview.fingerprint });
  const reopened = createTripStore(storage).get(id);
  assert.deepEqual(reopened.draft.calendar.events.map(({ placeId }) => placeId), [dropIn, 'nha-hat-lon', undefined]);
  assert.deepEqual(reopened.draft.calendar.events[2], event);
  assert.deepEqual(reopened.confirmed, trip.confirmed);
});

test('only exact facts for selected candidates reach the rendered reason, including old saved chat', async () => {
  const { trip, calendar, input } = prepareTrip();
  const [first, second] = recorded.planning.options;
  const valid = { id: 'nha-hat-lon', evidence: 'Kiến trúc' };
  const invalid = { id: dropIn, evidence: 'Cửa Nam' };
  const [grounded, fallback] = checkedOptions({ options: [
    { ...first, facts: [valid] }, { ...second, facts: [invalid, valid] },
  ] }, input.candidates);
  assert.deepEqual(grounded.facts, [valid]);
  assert.match(grounded.reason, /Nhà hát Lớn Hà Nội · Kiến trúc/u);
  assert.deepEqual(fallback.facts, []);
  assert.doesNotMatch(fallback.reason, /Cửa Nam|Hoàn Kiếm/u);

  const replayedChat = recorded.chat.options[0];
  const old = { author: 'demo', choices: replayedChat.ids,
    text: 'OpenAI · ' + replayedChat.reason + ' Drop In Café & Bistro nằm ngoài các phường ưu tiên.' };
  const rendered = chatRecommendationText(old, trip.wardIds, calendar);
  assert.match(rendered, /Chưa xác minh phường/u);
  assert.doesNotMatch(rendered, /nằm ngoài/u);
  assert.match(old.text, /nằm ngoài/u);
});
