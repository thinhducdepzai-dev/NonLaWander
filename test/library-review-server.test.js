import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { authenticate } from '../scripts/ci/library-review-sessions.mjs';
import { approveLibrary, currentPriceEvidence, libraryStorageKey, readLibrary, saveReviewedPin } from '../public/library-import.js';
import { cachedSharedPlaces, readSharedLibrary, sharedLibraryCacheKey } from '../public/shared-library.js';

const reviewUrl = '/api/library/review';
const at = '2026-12-05T02:00:00.000Z';
const urlA = 'https://example.invalid/quan-su';
const urlB = 'https://example.invalid/menu-quan-su';
const topic = { kind: 'topic', label: 'Cà phê trứng', basis: 'offer', sourceUrl: urlA };
const vibe = { kind: 'vibe', label: 'Yên tĩnh để đọc sách', basis: 'description', sourceUrl: urlA,
  quote: 'Không gian rất yên tĩnh. Cuối phòng có góc đọc sách.' };
// Synthetic records for the production v1 shape. The fixture-tagged record is tested separately.
const cafe = { id: 'test:quan-su', name: 'Quán thử chung', address: '38 Quán Sứ, Hà Nội',
  coordinates: { lat: 21.0284461, lon: 105.8463531 }, pricePerPersonVnd: 30_000,
  sources: [{ url: urlA, supports: ['name', 'address', 'coordinates', 'pricePerPersonVnd'], checkedOn: '2026-12-01' }],
  topicEvidence: [topic, vibe],
};
const changedPrice = { ...cafe, topicEvidence: [], pricePerPersonVnd: 50_000,
  sources: [{ url: urlB, supports: ['pricePerPersonVnd'], checkedOn: '2026-12-04' }] };
const batch = (...candidates) => ({ version: 1, candidates });
const bodyFor = (candidate, choice = 'auto', priceChoice) =>
  ({ batch: batch(candidate), selections: [[candidate.id, choice, priceChoice]] });

function memory(initial) {
  const values = new Map(initial);
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
    key: (index) => [...values.keys()][index], get length() { return values.size; } };
}

// Seed the module's first catalog just as a legacy browser would, then isolate test storage.
const legacyStorage = memory();
const [{ libraryId: legacyPlaceId }] = approveLibrary(legacyStorage, [], batch(cafe), [[cafe.id, 'auto']]);
approveLibrary(legacyStorage, [], batch(changedPrice), [[cafe.id, 'auto', { current: 30_000, incoming: 50_000 }]]);
const legacyPin = { libraryId: legacyPlaceId, lat: 21.03, lon: 105.84 };
saveReviewedPin(legacyStorage, legacyPlaceId, legacyPin.lat, legacyPin.lon);
globalThis.localStorage = legacyStorage;
const { createLibraryReviewHandler, createLibraryReviewStore } = await import('../library-review-server.mjs');
const { placeById } = await import('../public/data.js');
delete globalThis.localStorage;

function fixtureServer(store, options) {
  const handle = createLibraryReviewHandler(store, options);
  const origin = 'http://local.test';
  const request = async (route, { method = 'GET', headers, body } = {}) => {
    const incoming = Object.assign(Readable.from(body ? [Buffer.from(body)] : []), {
      method, socket: {}, headers: { host: 'local.test', ...Object.fromEntries(new Headers(headers)) },
    });
    let reply, status, responseHeaders;
    await handle(incoming, {
      writeHead(code, headers) { status = code; responseHeaders = headers; },
      end(payload) { reply = new Response(payload, { status, headers: responseHeaders }); },
    }, route);
    return reply;
  };
  return {
    request,
    get: async (route, cookie) => (await request(route, { headers: { ...(cookie && { cookie }) } })).json(),
    post: (route, body, cookie, headers = {}) => request(route, { method: 'POST',
      headers: { origin, 'Content-Type': 'application/json', ...(cookie && { cookie }), ...headers },
      body: JSON.stringify(body),
    }),
  };
}

async function scope(t) {
  const dir = await mkdtemp(join(tmpdir(), 'wander-library-review-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return join(dir, 'library.sqlite');
}

test('2.5 · server rechecks reviewer permissions before an approval or a pin', async (t) => {
  const store = createLibraryReviewStore(':memory:');
  t.after(() => store.close());
  const guestServer = fixtureServer(store);
  const server = fixtureServer(store, { authenticate });
  const input = { ...bodyFor(cafe), reviewerId: 'reviewer-a', reviewedAt: at, permissions: ['library:review'] };
  assert.deepEqual(await guestServer.get(reviewUrl, 'session=reviewer-a'), { canApprove: false });
  assert.equal((await guestServer.post(reviewUrl, input, 'session=reviewer-a')).status, 401);
  assert.equal((await server.post(reviewUrl, input, 'session=viewer')).status, 403);
  assert.equal((await server.post(reviewUrl + '/pin', input, 'session=viewer')).status, 403);
  assert.equal((await server.post(reviewUrl + '/locate', input)).status, 401);
  assert.equal((await server.post(reviewUrl, input, 'session=reviewer-a', { origin: 'http://other.invalid' })).status, 403);
  assert.deepEqual(await server.get(reviewUrl, 'session=viewer'), { canApprove: false });
  assert.deepEqual((await server.get('/api/library')).places, []);
  const fixture = { ...cafe, id: 'fixture:sample', fixture: true };
  const combined = { batch: batch(cafe, fixture), selections: [[cafe.id, 'auto'], [fixture.id, 'auto']] };
  const rejected = await server.post(reviewUrl, combined, 'session=reviewer-a');
  assert.equal(rejected.status, 400);
  assert.match((await rejected.json()).error, /Dữ liệu thử/);
  assert.deepEqual(await server.get(reviewUrl, 'session=reviewer-a'), { canApprove: true, entries: [] });
});

test('2.5 · revoking review permission blocks the same signed-in session on its next write', async (t) => {
  const database = await scope(t);
  const store = createLibraryReviewStore(database, { now: () => new Date(at) });
  t.after(() => store.close());
  const grants = new Set();
  const server = fixtureServer(store, {
    authenticate(request) {
      const session = authenticate(request);
      return session && { id: session.id, permissions: grants.has(session.id) ? ['library:review'] : [] };
    },
  });
  const cookie = 'session=viewer';
  const input = { ...bodyFor(cafe), reviewerId: 'reviewer-a', permissions: ['library:review'] };
  assert.equal((await server.post(reviewUrl, input)).status, 401);
  assert.equal((await server.post(reviewUrl, input, cookie)).status, 403);

  grants.add('viewer');
  assert.equal((await server.get(reviewUrl, cookie)).canApprove, true);
  const first = await server.post(reviewUrl, input, cookie);
  assert.equal(first.status, 200);
  const { approved: [{ libraryId }] } = await first.json();
  const published = store.published();

  grants.delete('viewer');
  assert.deepEqual(await server.get(reviewUrl, cookie), { canApprove: false });
  assert.equal((await server.post(reviewUrl, bodyFor(changedPrice), cookie)).status, 403);
  const pin = { libraryId, lat: 21.03, lon: 105.84 };
  assert.equal((await server.post(reviewUrl + '/pin', pin, cookie)).status, 403);
  assert.equal((await server.post(reviewUrl + '/locate', { libraryId }, cookie)).status, 403);
  assert.deepEqual(store.published(), published);

  const audit = new DatabaseSync(database, { readOnly: true });
  t.after(() => audit.close());
  const decisions = audit.prepare('SELECT candidate_id, library_id, reviewer_id, reviewed_at FROM library_review_decisions').all();
  assert.deepEqual(decisions.map(Object.values), [[cafe.id, libraryId, 'viewer', at]]);
});

test('2.5 · two sessions share one SQLite catalog and retain decisions, branches, evidence and pins', async (t) => {
  const database = await scope(t);
  const store = createLibraryReviewStore(database, { now: () => new Date(at) });
  t.after(() => store.close());
  const replica = createLibraryReviewStore(database);
  t.after(() => replica.close());
  const pending = { ...cafe, id: 'test:other-address', address: '49 Quán Sứ, Hà Nội',
    sources: [{ url: 'https://example.invalid/other-address', supports: ['name', 'address'] }] };
  delete pending.topicEvidence;
  delete pending.coordinates;
  delete pending.pricePerPersonVnd;
  const findLocation = (name, address) => {
    assert.deepEqual([name, address], [pending.name, pending.address]);
    return { lat: 21.02, lon: 105.85, url: 'https://www.openstreetmap.org/node/1234' };
  };
  const a = fixtureServer(store, { authenticate, findLocation });
  const b = fixtureServer(replica, { authenticate });
  const reviewer = 'session=reviewer-a';
  const secondReviewer = 'session=reviewer-b';
  const approvals = await Promise.all([a.post(reviewUrl, {
    ...bodyFor(cafe), reviewerId: 'forged', reviewedAt: '2000-01-01T00:00:00.000Z',
  }, reviewer), b.post(reviewUrl, bodyFor(cafe), secondReviewer)]);
  assert.deepEqual(approvals.map(({ status }) => status), [200, 200]);
  const [saved, repeated] = await Promise.all(approvals.map((response) => response.json()));
  const id = saved.approved[0].libraryId;
  assert.deepEqual(saved.approved, repeated.approved);
  const [sessionA, sessionB] = await Promise.all([
    readSharedLibrary(a.request).then(({ places }) => places), readSharedLibrary(b.request).then(({ places }) => places),
  ]);
  assert.deepEqual(sessionA, sessionB);
  assert.deepEqual(sessionA.map(({ id, address }) => [id, address]), [[id, cafe.address]]);
  assert.deepEqual(sessionA[0].topicEvidence, cafe.topicEvidence);
  assert.deepEqual([sessionA[0].lat, sessionA[0].lon], [cafe.coordinates.lat, cafe.coordinates.lon]);
  assert.equal((await a.post(reviewUrl, bodyFor(pending, id), reviewer)).status, 400);
  const badRepeat = { ...pending, id: cafe.id };
  assert.equal((await a.post(reviewUrl, bodyFor(badRepeat), reviewer)).status, 400);
  const next = await a.post(reviewUrl, bodyFor(pending, 'new'), reviewer);
  assert.equal(next.status, 200);
  const otherId = (await next.json()).approved[0].libraryId;
  assert.notEqual(otherId, id);
  assert.equal((await a.post(reviewUrl, bodyFor(changedPrice), reviewer)).status, 200);
  assert.equal((await b.get('/api/library')).places.find((place) => place.id === id).cost, 30_000);
  assert.equal((await a.post(reviewUrl, bodyFor(changedPrice, 'auto', { current: 30_000, incoming: 50_000 }), reviewer)).status, 200);
  assert.equal((await a.post(reviewUrl, bodyFor(cafe), reviewer)).status, 200);
  const manualPin = { libraryId: id, lat: 21.03, lon: 105.84 };
  assert.equal((await a.post(reviewUrl + '/pin', manualPin, reviewer)).status, 200);
  assert.equal((await a.post(reviewUrl, bodyFor(cafe), reviewer)).status, 200);
  const located = await a.post(reviewUrl + '/locate', { libraryId: otherId }, reviewer);
  assert.equal((await located.json()).found, true);
  const restarted = createLibraryReviewStore(database);
  t.after(() => restarted.close());
  const place = restarted.published().find((record) => record.id === id);
  assert.equal(restarted.read().filter(({ libraryId }) => libraryId === id).length, 1);
  assert.equal(place.cost, 50_000);
  assert.deepEqual(currentPriceEvidence(place).map(({ url }) => url), [urlB]);
  assert.deepEqual(place.priceEvidence.map(({ amount, url }) => [amount, url]), [[30_000, urlA], [50_000, urlB]]);
  assert.deepEqual(place.topicEvidence, [topic, vibe]);
  assert.deepEqual([place.lat, place.lon], [manualPin.lat, manualPin.lon]);
  assert.equal(restarted.published().find((record) => record.id === otherId).cost, undefined);
  assert.deepEqual(restarted.published().find((record) => record.id === otherId).sources.map(({ url }) => url),
    [pending.sources[0].url, 'https://www.openstreetmap.org/node/1234']);

  const log = new DatabaseSync(database, { readOnly: true });
  t.after(() => log.close());
  const decisions = log.prepare('SELECT * FROM library_review_decisions ORDER BY id').all();
  assert.equal(decisions.length, 7);
  assert.deepEqual(new Set(decisions.map(({ reviewer_id }) => reviewer_id)), new Set(['reviewer-a', 'reviewer-b']));
  const original = decisions.find(({ reviewer_id, candidate_id }) => reviewer_id === 'reviewer-a' && candidate_id === cafe.id);
  assert.deepEqual([original.candidate_id, original.library_id, original.reviewed_at], [cafe.id, id, at]);
  assert.deepEqual(JSON.parse(original.decision).candidate, cafe);
  assert.ok(decisions.some(({ decision }) => JSON.parse(decision).priceChoice?.incoming === 50_000));
});

test('2.5 · old v1 and a copy of browser Library retain the placeId on reopen', async (t) => {
  const store = createLibraryReviewStore(':memory:');
  t.after(() => store.close());
  const server = fixtureServer(store, { authenticate });
  const example = JSON.parse(await readFile(new URL('../examples/library-handoff-v1.json', import.meta.url)));
  const legacy = example.candidates.find(({ fixture }) => !fixture);
  assert.equal(legacy.topicEvidence, undefined);
  const legacyResponse = await server.post(reviewUrl, bodyFor(legacy), 'session=reviewer-a');
  assert.equal(legacyResponse.status, 200);
  assert.equal((await legacyResponse.json()).approved[0].libraryId, 'nha-hat-lon');

  const [{ libraryId }] = readLibrary(legacyStorage);
  const oldSnapshot = legacyStorage.getItem(libraryStorageKey);
  const copied = memory([[libraryStorageKey, oldSnapshot]]);
  assert.equal(readLibrary(copied)[0].libraryId, libraryId);
  const originalFetch = globalThis.fetch;
  const nodeFetch = (url, options) => url === '/api/library' ? server.request(url, options) : originalFetch(url, options);
  t.mock.method(globalThis, 'fetch', nodeFetch);
  function browser(storage) {
    for (const [key, value] of Object.entries({ document: {}, localStorage: storage })) {
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
  }
  t.after(() => { delete globalThis.localStorage; delete globalThis.document; });
  browser(copied);
  const { createTripStore } = await import('../public/trips.js');
  const { calendarOf, calendarCosts, wallMinute } = await import('../public/calendar.js');
  const tripStore = createTripStore(copied);
  const { id } = tripStore.create();
  const hour = (time) => wallMinute('2026-12-18', time);
  tripStore.setCalendarRange(id, hour('09:00'), hour('18:00'));
  tripStore.setCalendarMode(id, 'manual');
  const event = { title: cafe.name, placeId: libraryId, category: 'cafe', start: hour('10:00'), end: hour('11:00') };
  assert.deepEqual(tripStore.changeCalendar(id, { type: 'create', event }).issues, []);
  const confirmed = structuredClone(tripStore.confirm(id).confirmed);
  assert.equal(placeById[libraryId].address, cafe.address);

  // Replay the archived inputs and the verified decisions against a fresh shared store.
  const replay = await server.post(reviewUrl, bodyFor(readLibrary(copied)[0].candidate), 'session=reviewer-a');
  assert.equal(replay.status, 200);
  assert.equal((await replay.json()).approved[0].libraryId, libraryId);
  const choosePrice = bodyFor(changedPrice, 'auto', { current: 30_000, incoming: 50_000 });
  assert.equal((await server.post(reviewUrl, choosePrice, 'session=reviewer-a')).status, 200);
  assert.equal((await server.post(reviewUrl + '/pin', legacyPin, 'session=reviewer-a')).status, 200);
  assert.equal(copied.getItem(libraryStorageKey), oldSnapshot);
  const second = memory();
  browser(second);
  const reopenedCatalog = await import('../public/data.js?second-session');
  const place = reopenedCatalog.placeById[libraryId];
  assert.equal(place.address, cafe.address);
  assert.deepEqual([place.lat, place.lon], [legacyPin.lat, legacyPin.lon]);
  assert.deepEqual(place.topicEvidence, cafe.topicEvidence);
  assert.deepEqual(currentPriceEvidence(place).map(({ url }) => url), [urlB]);
  assert.deepEqual(createTripStore(second).list(), []);
  const fallback = cachedSharedPlaces(second);
  assert.ok(fallback.some(({ id }) => id === libraryId));
  assert.ok(second.getItem(sharedLibraryCacheKey));
  const readUnavailable = async () => new Response(null, { status: 503 });
  await assert.rejects(readSharedLibrary(readUnavailable), /Library dùng chung/u);
  const blocked = await reopenedCatalog.refreshAgentLibrary([libraryId], readUnavailable);
  assert.match(blocked.reason, /Chưa đọc được Library/u);
  const missing = await reopenedCatalog.refreshAgentLibrary([libraryId],
    async () => Response.json({ version: 1, places: [] }));
  assert.match(missing.reason, /Chưa xác minh được/u);
  const local = await reopenedCatalog.refreshAgentLibrary(['ho-guom'], async () => assert.fail('Demo must not fetch shared data'));
  assert.ok(!local.library.some(({ id }) => id === 'ho-guom'));
  browser(copied);
  const reopened = createTripStore(copied).get(id);
  assert.deepEqual(reopened.confirmed, confirmed);
  assert.deepEqual(calendarOf(reopened.draft).events.map(({ placeId }) => placeId), [libraryId]);
  assert.equal(calendarCosts(calendarOf(reopened.draft).events, undefined, reopenedCatalog.placeById).total, 50_000);
});
