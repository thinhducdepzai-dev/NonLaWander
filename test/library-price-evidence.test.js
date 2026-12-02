import assert from 'node:assert/strict';
import test from 'node:test';
import { approveLibrary, currentPriceEvidence, libraryStorageKey, materializeLibrary, readLibrary } from '../public/library-import.js';

const id = 'live:price-test';
const urlA = 'https://example.invalid/menu-a';
const urlB = 'https://example.invalid/menu-b';
const topic = { kind: 'topic', label: 'cà phê trứng', basis: 'offer', sourceUrl: urlA };

function candidate(amount, url = urlA, checkedOn = '2026-11-25') {
  return {
    id, name: 'Quán thử giá', address: '38 Quán Sứ, Hà Nội',
    ...(amount !== undefined && { pricePerPersonVnd: amount }),
    sources: [{ url, checkedOn, supports: ['name', 'address', ...(amount !== undefined ? ['pricePerPersonVnd'] : [])] }],
  };
}

function setup() {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    key: (index) => [...values.keys()][index],
    get length() { return values.size; },
  };
  const approve = (item, priceChoice) => approveLibrary(storage, [], { version: 1, candidates: [item] },
    [[item.id, 'auto', priceChoice]])[0].libraryId;
  const places = () => materializeLibrary([], readLibrary(storage));
  return { storage, approve, places };
}

test('2.1b · lưu giá theo đúng nguồn, mặc định giữ giá cũ và chỉ đổi khi admin chọn', () => {
  const { storage, approve, places } = setup();
  const a = { ...candidate(30_000), topicEvidence: [topic] };
  const b = candidate(50_000, urlB, '2026-12-01');
  b.sources[0].supports = ['pricePerPersonVnd'];
  const libraryId = approve(a);
  assert.equal(approve(b), libraryId);
  let [place] = places();
  assert.equal(place.cost, 30_000);
  assert.deepEqual(currentPriceEvidence(place).map(({ url }) => url), [urlA]);
  assert.deepEqual(place.priceEvidence.map(({ amount, url }) => [amount, url]), [[30_000, urlA], [50_000, urlB]]);
  assert.deepEqual(place.sources.map(({ url }) => url), [urlA, urlB]);
  assert.ok(place.sources.every(({ supports }) => !supports?.includes('pricePerPersonVnd')));
  const saved = storage.getItem(libraryStorageKey);
  assert.equal(approve(b), libraryId);
  assert.equal(storage.getItem(libraryStorageKey), saved);
  assert.throws(() => approve(b, { current: 20_000, incoming: 50_000 }), /vừa thay đổi/u);
  assert.equal(storage.getItem(libraryStorageKey), saved);
  assert.equal(approve(b, { current: 30_000, incoming: 50_000 }), libraryId);
  assert.equal(approve(a), libraryId);
  [place] = places();
  assert.equal(places().length, 1);
  assert.equal(place.id, libraryId);
  assert.equal(place.cost, 50_000);
  assert.deepEqual(currentPriceEvidence(place).map(({ url }) => url), [urlB]);
  assert.deepEqual(place.topicEvidence, [topic]);
});

test('2.1b · cùng URL giữ ngày của từng mức khi giá đổi rồi duyệt lại lô cũ', () => {
  const { approve, places } = setup();
  const first = candidate(30_000);
  first.sources[0].note = '30.000 đồng tại thời điểm đối chiếu.';
  const later = candidate(50_000, urlA, '2026-12-02');
  later.sources[0].note = '50.000 đồng tại thời điểm đối chiếu.';
  const libraryId = approve(first);
  assert.equal(approve(later), libraryId);
  assert.equal(approve(first), libraryId);
  assert.equal(approve(later), libraryId);
  const [place] = places();
  assert.equal(place.sources.length, 1);
  assert.deepEqual(place.priceEvidence, [
    { amount: 30_000, url: urlA, checkedOn: '2026-11-25', note: first.sources[0].note },
    { amount: 50_000, url: urlA, checkedOn: '2026-12-02', note: later.sources[0].note },
  ]);
  assert.equal(currentPriceEvidence(place)[0].checkedOn, '2026-11-25');
  assert.equal(place.cost, 30_000);
});

test('2.1b · nhiều ứng viên cùng chi nhánh vẫn giữ mức đầu tiên đã dùng', () => {
  const { approve, places } = setup();
  const first = candidate();
  const second = { ...candidate(30_000), id: 'live:another-id' };
  const libraryId = approve(first);
  assert.equal(approve(second), libraryId);
  assert.equal(approve(candidate(50_000, urlB)), libraryId);
  const [place] = places();
  assert.equal(place.cost, 30_000);
  assert.deepEqual(currentPriceEvidence(place).map(({ url }) => url), [urlA]);
  const wrongBranch = { ...candidate(50_000, urlB), address: '10 Hàng Bạc, Hà Nội' };
  assert.throws(() => approve(wrongBranch), /địa chỉ.*không khớp/iu);
});

test('2.1b · đọc Library cũ giữ giá, cần duyệt lại nguồn để khôi phục bằng chứng', () => {
  const { storage, approve, places } = setup();
  const a = candidate(30_000);
  const b = candidate(50_000, urlB);
  const libraryId = 'old-branch';
  storage.setItem(libraryStorageKey, JSON.stringify({
    version: 1, entries: [{ libraryId, candidate: { ...a, sources: [...a.sources, ...b.sources] } }],
  }));
  let [place] = places();
  assert.equal(place.cost, 30_000);
  assert.equal(place.importedPrice, true);
  assert.deepEqual(currentPriceEvidence(place), []);
  assert.equal(approve(b), libraryId);
  [place] = places();
  assert.equal(place.cost, 30_000);
  assert.deepEqual(currentPriceEvidence(place), []);
  assert.equal(approve(a), libraryId);
  [place] = places();
  assert.deepEqual(currentPriceEvidence(place).map(({ url }) => url), [urlA]);
});

test('2.1b · bộ tính lịch sau khi đọc Library dùng giá đang duyệt, phân biệt thiếu giá và 0 đồng', async (t) => {
  const { storage, approve } = setup();
  const pricedId = approve(candidate(30_000));
  approve(candidate(50_000, urlB));
  const changed = { id: 'live:updated-price', name: 'Quán đã chọn giá mới', address: '25 Hàng Bạc, Hà Nội' };
  const changedId = approve({ ...candidate(30_000), ...changed });
  approve({ ...candidate(50_000, urlB), ...changed }, { current: 30_000, incoming: 50_000 });
  const unknown = { ...candidate(20_000), id: 'live:unknown', name: 'Giá chưa biết', address: '10 Hàng Bạc, Hà Nội' };
  unknown.sources[0].supports = ['name', 'address'];
  const unknownId = approve(unknown);
  const freeId = approve({ ...candidate(0), id: 'live:free', name: 'Miễn phí', address: '15 Hàng Bạc, Hà Nội' });
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => originalStorage ? Object.defineProperty(globalThis, 'localStorage', originalStorage) : delete globalThis.localStorage);
  const { placeById } = await import('../public/data.js');
  const { calendarCommand, calendarCosts, wallMinute } = await import('../public/calendar.js');
  assert.equal(placeById[pricedId].cost, 30_000);
  assert.equal(placeById[changedId].cost, 50_000);
  assert.equal(placeById[unknownId].cost, undefined);
  assert.equal(placeById[freeId].cost, 0);

  const at = (time) => wallMinute('2026-12-18', time);
  const calendar = { start: at('08:00'), end: at('18:00'), mode: 'manual', events: [] };
  const event = { category: 'cafe', title: 'Ghé quán', placeId: pricedId, start: at('10:00'), end: at('11:00') };
  const booked = calendarCommand(calendar, { type: 'create', event }, 40_000);
  assert.deepEqual(booked.issues, []);
  const costs = calendarCosts([...booked.calendar.events, { placeId: unknownId }, { placeId: freeId }]);
  assert.equal(costs.total, 30_000);
  assert.equal(costs.missingCostCount, 1);
  const updatedEvent = { ...event, placeId: changedId };
  assert.ok(calendarCommand(calendar, { type: 'create', event: updatedEvent }, 40_000).issues.length);
  assert.equal(calendarCosts([updatedEvent]).total, 50_000);
  assert.equal(calendarCosts([updatedEvent], { [changedId]: 30_000 }).total, 30_000);
});
