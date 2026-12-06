import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { createLibraryReviewStore } from '../library-review-server.mjs';
import { seedPilotLibrary } from '../scripts/agent-pilot-27e-server.mjs';

const branch = {
  id: 'test:catalog-boundary',
  name: 'Quán kiểm tra',
  address: '20 Hàng Bạc, Hà Nội',
  sources: [{ url: 'https://example.invalid/branch', supports: ['name', 'address'] }],
};

test('a populated pilot SQLite catalog stays out of regular publication, including a pre-marker pilot database', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'nonla-test-boundary-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, 'library.sqlite');
  seedPilotLibrary(path);
  const pilot = createLibraryReviewStore(path, { testData: true });
  try {
    assert.ok(pilot.published().some(({ id }) => id === 'discovery-pilot-lau'));
  } finally { pilot.close(); }

  const normal = createLibraryReviewStore(path);
  try {
    assert.deepEqual(normal.published(), []);
    assert.throws(() => normal.approve({ version: 1, candidates: [branch] }, [[branch.id, 'new']], 'reviewer'), /launcher/u);
  } finally { normal.close(); }

  const db = new DatabaseSync(path);
  db.exec('PRAGMA application_id=0');
  db.close();
  const old = createLibraryReviewStore(path);
  try {
    assert.ok(old.read().some(({ candidate }) => candidate.id === 'pilot:lau'));
    assert.deepEqual(old.published(), []);
  } finally { old.close(); }
});

test('ordinary Library exposes only current approved places and preserves historical client IDs and coordinates', async (t) => {
  const store = createLibraryReviewStore(':memory:');
  t.after(() => store.close());
  assert.deepEqual(store.published(), []);
  assert.throws(() => store.approve({ version: 1, candidates: [{ ...branch, id: 'pilot:sample' }] },
    [['pilot:sample', 'new']], 'reviewer'), /môi trường thử/u);
  const result = store.approve({ version: 1, candidates: [branch] }, [[branch.id, 'new']], 'reviewer');
  const id = result.approved[0].libraryId;
  store.pin(id, 21.03, 105.85, 'reviewer');

  const oldPin = { id: 'old-pin', name: 'Ghim riêng', lat: 21.02, lon: 105.84, vibes: [], duration: 45 };
  const cache = new Map([['nonla-wander-shared-library-v1', JSON.stringify({ version: 1, places: [oldPin] })]]);
  t.mock.method(globalThis, 'fetch', async () => Response.json({ version: 1, places: store.published() }));
  Object.defineProperties(globalThis, {
    document: { configurable: true, value: {} },
    localStorage: { configurable: true, value: { getItem: (key) => cache.get(key), setItem: (key, value) => cache.set(key, value) } },
  });
  t.after(() => { delete globalThis.document; delete globalThis.localStorage; });
  const normal = await import('../public/data.js?normal-boundary');
  assert.deepEqual(normal.loadLibrary().map(({ id }) => id), [id]);
  assert.equal(normal.placeById[id].sources[0].url, branch.sources[0].url);
  assert.deepEqual(normal.placeById['old-pin'], oldPin);
  assert.equal(normal.placeById['giang-cafe'].name, 'Cà phê Giảng');
  assert.deepEqual(normal.eventSessions, []);
  assert.ok(normal.eventSessionById['hoa-nhac-20261218-1930']);

  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
  const unavailable = await import('../public/data.js?unavailable-boundary');
  assert.equal(unavailable.libraryReadFailed, true);
  assert.deepEqual(unavailable.loadLibrary(), []);
  assert.ok(unavailable.placeById[id], 'Last published place is available only to resolve trip history');
  assert.deepEqual(unavailable.placeById['old-pin'], oldPin);
});
