import assert from 'node:assert/strict';
import { test } from 'node:test';
import { approveLibrary, readLibrary } from '../public/library-import.js';
import { validateBatch } from '../public/library-handoff.js';

const source = (key) => `https://example.invalid/${key}`;
const dish = { kind: 'topic', label: 'cà phê trứng', basis: 'offer', sourceUrl: source('menu-quan-su'),
  quote: 'Thực đơn tại đây có cà phê trứng.' };
const vibe = { kind: 'vibe', label: 'yên tĩnh để đọc sách', basis: 'description', sourceUrl: source('doc-sach-hang-bac'),
  quote: 'Không gian yên tĩnh, có góc đọc sách.' };

function candidate(key, number, street, fact, note) {
  return { id: `live:${key}`, name: 'Quán Gió Giấy', address: `${number} ${street}, Hà Nội`,
    sources: [{ url: source(`dia-chi-${key}`), supports: ['name', 'address'], ...(note && { note }) }],
    ...(fact && { topicEvidence: [fact] }) };
}

function storage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
    key: (index) => [...values.keys()][index], get length() { return values.size; } };
}

test('2.1a · sau duyệt và tải lại, Library và hai công cụ dùng bằng chứng của đúng chi nhánh', async (t) => {
  const dishBranch = candidate('quan-su', 6, 'Quán Sứ', dish);
  const vibeBranch = candidate('hang-bac', 20, 'Hàng Bạc', vibe);
  const old = candidate('hang-giay', 38, 'Hàng Giấy', undefined, 'Ghi chú tham khảo: cà phê trứng, yên tĩnh để đọc sách.');
  const local = storage();
  const [{ libraryId: oldId }] = approveLibrary(local, [], { version: 1, candidates: [old] }, [[old.id, 'auto']]);
  const batch = { version: 1, candidates: [dishBranch, vibeBranch] };
  const selection = [[dishBranch.id, 'new'], [vibeBranch.id, 'new']];
  const [{ libraryId: dishId }, { libraryId: vibeId }] = approveLibrary(local, [], batch, selection);
  assert.notEqual(dishId, vibeId);
  const wrongBranch = candidate('other', 32, 'Hàng Bạc', dish);
  assert.throws(() => approveLibrary(local, [], { version: 1, candidates: [wrongBranch] }, [[wrongBranch.id, vibeId]]), /địa chỉ.*không khớp/iu);
  assert.deepEqual(approveLibrary(local, [], batch, selection).map(({ libraryId }) => libraryId), [dishId, vibeId]);
  const oldNoteOnly = candidate('quan-su', 6, 'Quán Sứ');
  approveLibrary(local, [], { version: 1, candidates: [oldNoteOnly] }, [[dishBranch.id, 'auto']]);
  assert.deepEqual(readLibrary(local).map(({ candidate }) => candidate.topicEvidence), [undefined, [dish], [vibe]]);

  const localStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: local });
  t.after(() => localStorage ? Object.defineProperty(globalThis, 'localStorage', localStorage) : delete globalThis.localStorage);
  const { experienceById, experiencePlaces, placeById, searchLibraryPlaces } = await import('../public/data.js');
  const { calendarDemoReply, chatOptionRequest } = await import('../public/calendar-ai.js');
  const { calendarOf, wallMinute } = await import('../public/calendar.js');
  const { planningForm, planningOptionRequest } = await import('../public/calendar-planning.js');
  const { createTripStore } = await import('../public/trips.js');
  const { createWanderAi } = await import('../wander-ai.mjs');
  assert.deepEqual(searchLibraryPlaces('CAFE TRUNG').map(({ id }) => id), [dishId]);
  assert.deepEqual(searchLibraryPlaces('quán yên tĩnh để đọc sách').map(({ id }) => id), [vibeId]);
  assert.deepEqual(experiencePlaces(experienceById['ca-phe-trung']).map(({ id }) => id), [dishId]);
  assert.equal(placeById[oldId].topicEvidence, undefined);
  assert.equal(placeById[dishId].sources.at(-1).url, dish.sourceUrl);
  assert.equal(placeById[vibeId].sources.at(-1).url, vibe.sourceUrl);

  const store = createTripStore(local);
  const { id } = store.create();
  const at = (time) => wallMinute('2026-12-18', time);
  store.setCalendarRange(id, at('08:00'), at('22:00'));
  store.setCalendarMode(id, 'manual');
  const before = store.get(id);
  const calendar = calendarOf(before.draft);
  const ai = createWanderAi({ mode: 'mock' });
  for (const [query, fact, libraryId] of [
    ['Gợi ý quán có ca phe trung', dish, dishId],
    ['Gợi ý quán yen tinh de doc sach', vibe, vibeId],
  ]) {
    const advice = calendarDemoReply(query, calendar, undefined, {}, 8);
    assert.deepEqual(advice.choices, [libraryId]);
    assert.equal(advice.command, undefined);
    assert.equal(advice.citations[0].sourceUrl, fact.sourceUrl);
    const input = chatOptionRequest(query, advice, before, calendar);
    assert.deepEqual(input.candidates.map(({ id, topicEvidence }) => [id, topicEvidence]), [[libraryId, [fact]]]);
    const { options } = await ai.suggest(input);
    assert.deepEqual(options[0].ids, [libraryId]);
    assert.ok(options[0].reason.includes(fact.label));
    assert.equal(options[0].citations[0].sourceUrl, fact.sourceUrl);
  }
  assert.deepEqual(store.get(id), before);

  for (const [key, value, fact, libraryId] of [
    ['idea', { ids: ['ca-phe-trung'], custom: '' }, dish, dishId],
    ['vibe', { ids: [], custom: 'yen tinh de doc sach' }, vibe, vibeId],
  ]) {
    const { id: planningId } = store.create();
    store.setCalendarRange(planningId, at('08:00'), at('22:00'));
    store.setCalendarMode(planningId, 'manual');
    store.savePlanning(planningId, { key: 'people', value: '1', step: 1 });
    store.savePlanning(planningId, { key: 'vibe', value: key === 'vibe' ? value : { ids: [], custom: '' }, step: 2 });
    store.savePlanning(planningId, { key: 'idea', value: key === 'idea' ? value : { ids: [], custom: '' }, step: 6 });
    const trip = store.get(planningId);
    const input = planningOptionRequest(trip, calendarOf(trip.draft), planningForm(trip).answers);
    assert.deepEqual(input.candidates.map(({ id }) => id), [libraryId]);
    assert.equal((await ai.suggest(input)).options[0].citations[0].sourceUrl, fact.sourceUrl);
    const preview = store.previewPlanning(planningId);
    assert.equal(preview.impact.citations[0].sourceUrl, fact.sourceUrl);
    assert.deepEqual(store.get(planningId).draft.calendar.events, []);
  }
  assert.ok(ai.stats().every(({ spent }) => spent === 0));
});

test('2.1a · trường mới cần URL hợp lệ, nguồn địa chỉ và trích đoạn cho vibe', () => {
  const entry = candidate('branch', 6, 'Quán Sứ', vibe);
  const batch = (overrides) => ({ version: 1, candidates: [{ ...entry, ...overrides }] });
  assert.doesNotThrow(() => validateBatch(batch({ topicEvidence: [] })));
  assert.throws(() => validateBatch(batch({ topicEvidence: [{ ...vibe, sourceUrl: 'javascript:alert(1)' }] })), /topicEvidence/u);
  assert.throws(() => validateBatch(batch({ topicEvidence: [{ ...vibe, quote: '' }] })), /topicEvidence/u);
  assert.throws(() => validateBatch(batch({ sources: [{ ...entry.sources[0], supports: ['name'] }] })), /địa chỉ chi nhánh/u);
});
