import { visibleCatalog } from './library-d10.mjs';
import { DatabaseSync } from 'node:sqlite';
import { baseLibraryPlaces, reviewLibraryBase } from './public/data.js';
import { fields, isVnd, validateBatch } from './public/library-handoff.js';
import {
  approveLibrary, hasCoordinates, libraryStorageKey, materializeLibrary, priceEvidenceFor, readLibrary, saveLocatedPin, saveReviewedPin,
} from './public/library-import.js';

const reviewPermission = 'library:review';
const reviewPath = '/api/library/review';
const testCatalogId = 0x4e4c5754; // NLWT

class ReviewError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function inputError(work) {
  try { return work(); }
  catch (error) { throw new ReviewError(400, error.message); }
}

// Keep only v1 fields. The browser supplies evidence and choices, never the actor or decision time.
function checkedBatch(batch) {
  inputError(() => validateBatch(batch));
  const pick = (item, keys) => Object.fromEntries(keys.filter((key) => Object.hasOwn(item, key)).map((key) => [key, item[key]]));
  return {
    version: 1,
    candidates: batch.candidates.map((candidate) => ({
      ...pick(candidate, ['id', ...Object.keys(fields), 'fixture']),
      sources: candidate.sources.map((source) => pick(source, ['url', 'supports', 'title', 'checkedOn', 'note'])),
      ...(candidate.coordinates && { coordinates: pick(candidate.coordinates, ['lat', 'lon']) }),
      ...(candidate.topicEvidence && { topicEvidence: candidate.topicEvidence.map((fact) =>
        pick(fact, ['kind', 'label', 'basis', 'sourceUrl', 'quote', 'checkedOn'])) }),
      ...(candidate.image && { image: {
        referenceUrl: candidate.image.referenceUrl,
        ...(candidate.image.displayPermission && { displayPermission: pick(candidate.image.displayPermission,
          ['basis', 'evidenceUrl', 'license', 'author', 'note']) }),
      } }),
    })),
  };
}

function checkedSelections(value) {
  const ids = new Set();
  if (!Array.isArray(value) || !value.length || !value.every((entry) => {
    if (!Array.isArray(entry) || entry.length < 2 || entry.length > 3) return false;
    const [id, choice, price] = entry;
    if (typeof id !== 'string' || typeof choice !== 'string' || ids.has(id)) return false;
    ids.add(id);
    return price == null || (isVnd(price.current) && isVnd(price.incoming) && price.current !== price.incoming);
  })) throw new ReviewError(400, 'Các lựa chọn duyệt không hợp lệ.');
  return value;
}

const pilotCandidate = (candidate) => /^pilot(?:[-_.:]|$)/i.test(candidate.id);

export function createLibraryReviewStore(path, { testData = false, base = testData ? baseLibraryPlaces : reviewLibraryBase,
  now = () => new Date() } = {}) {
  const db = new DatabaseSync(path);
  if (testData) db.exec(`PRAGMA application_id=${testCatalogId}`);
  const testCatalog = db.prepare('PRAGMA application_id').get().application_id === testCatalogId;
  const wrongCatalog = testCatalog && !testData;
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS library_catalog (
      id INTEGER PRIMARY KEY CHECK (id = 1), snapshot TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS library_review_decisions (
      id INTEGER PRIMARY KEY, candidate_id TEXT NOT NULL, library_id TEXT NOT NULL,
      reviewer_id TEXT NOT NULL, reviewed_at TEXT NOT NULL, decision TEXT NOT NULL
    );`);
  const readSnapshot = db.prepare('SELECT snapshot FROM library_catalog WHERE id = 1');
  const saveSnapshot = db.prepare('INSERT OR REPLACE INTO library_catalog (id, snapshot) VALUES (1, ?)');
  const recordDecision = db.prepare(`INSERT INTO library_review_decisions
    (candidate_id, library_id, reviewer_id, reviewed_at, decision) VALUES (?, ?, ?, ?, ?)`);

  const lifecycle = testData && db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='d10_revoked'").get();
  function view() {
    const snapshot = () => wrongCatalog ? [] : readLibrary({ getItem: () => readSnapshot.get()?.snapshot });
    if (!lifecycle) return { entries: snapshot(), retired: [] };
    db.exec('BEGIN');
    try { return visibleCatalog(db,snapshot(),now().getTime()); }
    finally { db.exec('COMMIT'); }
  }
  const read = () => view().entries;
  function transact(run) {
    if (wrongCatalog) throw new ReviewError(409, 'Kho Library thử chỉ ghi được qua launcher thử nghiệm.');
    db.exec('BEGIN IMMEDIATE');
    try {
      const before = readSnapshot.get()?.snapshot;
      let snapshot = before;
      const storage = {
        getItem: (key) => key === libraryStorageKey ? snapshot : null,
        setItem: (key, value) => {
          if (key !== libraryStorageKey) throw new Error('Invalid Library storage key');
          snapshot = value;
        },
      };
      const result = run(storage);
      if (snapshot !== before) saveSnapshot.run(snapshot);
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return {
    close: () => db.close(),
    read,
    publicSnapshot() {
      const {entries,retired} = view();
      return { places: this.published(entries), ...(retired.length && { retired }) };
    },
    published(current = read()) {
      const entries = current.filter(({ candidate, approvedBy }) => testData ||
        (!pilotCandidate(candidate) && approvedBy !== 'pilot-fixture'));
      const prices = new Map();
      if (!testData) for (const { libraryId, candidate, priceEvidence } of entries) {
        prices.set(libraryId, [...(prices.get(libraryId) ?? []), ...(priceEvidence ?? priceEvidenceFor(candidate))]);
      }
      const published = entries.map((entry) => testData || entry.activePrice === undefined ||
        prices.get(entry.libraryId)?.some(({ amount }) => amount === entry.activePrice)
        ? entry : { ...entry, activePrice: undefined });
      const ids = new Set(entries.map(({ libraryId }) => libraryId));
      return materializeLibrary(base, published).filter(({ id }) => ids.has(id));
    },
    approve(rawBatch, rawSelections, reviewerId) {
      const batch = checkedBatch(rawBatch);
      const selections = checkedSelections(rawSelections);
      if (!testData && batch.candidates.some(pilotCandidate)) throw new ReviewError(400, 'Dữ liệu pilot chỉ dùng trong môi trường thử.');
      const candidates = new Map(batch.candidates.map((candidate) => [candidate.id, candidate]));
      return transact((storage) => {
        const approved = inputError(() => approveLibrary(storage, base, batch, selections, { reviewerId }));
        const entries = readLibrary(storage);
        const current = new Map(materializeLibrary(base, entries).map((place) => [place.id, place]));
        const reviewedAt = now().toISOString();
        for (const [index, { candidateId, libraryId }] of approved.entries()) {
          const [,, price] = selections[index];
          const decision = { candidate: candidates.get(candidateId), activePrice: current.get(libraryId).cost ?? null,
            ...(price && { priceChoice: { current: price.current, incoming: price.incoming } }) };
          recordDecision.run(candidateId, libraryId, reviewerId, reviewedAt, JSON.stringify(decision));
        }
        return { approved, entries };
      });
    },
    pin(id, lat, lon, reviewerId) {
      return transact((storage) => {
        inputError(() => saveReviewedPin(storage, id, lat, lon, { reviewerId, reviewedAt: now().toISOString() }));
        return { entries: readLibrary(storage) };
      });
    },
    async locate(id, findLocation) {
      const entries = read();
      if (!entries.some(({ libraryId }) => libraryId === id)) throw new ReviewError(404, 'Địa điểm chưa được duyệt.');
      const place = materializeLibrary(base, entries).find((item) => item.id === id);
      if (hasCoordinates(place) || !place.address) return { entries, found: false };
      let point;
      try { point = await findLocation(place.name, place.address); }
      catch { throw new ReviewError(503, 'Chưa tra được vị trí. Bạn có thể thử lại hoặc đặt ghim.'); }
      return transact((storage) => {
        const found = saveLocatedPin(storage, base, place, point);
        return { entries: readLibrary(storage), found };
      });
    },
  };
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 1024 * 1024) throw new ReviewError(413, 'Tệp bàn giao vượt quá 1 MB.');
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new ReviewError(400, 'Yêu cầu cần một đối tượng JSON.');
  }
}

// Resolve the verified server-side principal and its current grant for each request.
export function createLibraryReviewHandler(store, { authenticate = () => null, findLocation, origin, testData = false } = {}) {
  return async (request, response, path) => {
    const send = (status, payload) => {
      response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(payload));
    };
    try {
      if (request.method === 'GET' && path === '/api/library') return send(200, { version: 1, ...store.publicSnapshot(), ...(testData && { testData }) });
      if (![reviewPath, reviewPath + '/pin', reviewPath + '/locate'].includes(path)) return send(404, {});
      const actor = await authenticate(request);
      const identified = typeof actor?.id === 'string' && !!actor.id.trim();
      const canApprove = identified && Array.isArray(actor.permissions) && actor.permissions.includes(reviewPermission);
      if (request.method === 'GET' && path === reviewPath) {
        return send(200, canApprove ? { canApprove, entries: store.read() } : { canApprove });
      }
      if (request.method !== 'POST') return send(405, {});
      if (!identified) return send(401, { error: 'Cần phiên xác thực để ghi vào Library dùng chung.' });
      if (!canApprove) return send(403, { error: 'Phiên này chưa có quyền duyệt Library.' });
      const expectedOrigin = origin ?? (request.socket.encrypted ? 'https://' : 'http://') + request.headers.host;
      if (request.headers.origin !== expectedOrigin ||
          (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin')) {
        return send(403, { error: 'Thao tác duyệt cần gửi từ cùng địa chỉ web.' });
      }
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) {
        return send(415, { error: 'Yêu cầu duyệt cần dữ liệu JSON.' });
      }
      const body = await readJson(request);
      if (path === reviewPath) return send(200, store.approve(body.batch, body.selections, actor.id));
      if (path.endsWith('/pin')) return send(200, store.pin(body.libraryId, body.lat, body.lon, actor.id));
      return send(200, await store.locate(body.libraryId, findLocation));
    } catch (error) {
      if (response.headersSent) return response.destroy();
      if (error instanceof ReviewError) {
        request.resume();
        return send(error.status, { error: error.message });
      }
      return send(503, { error: 'Kho Library dùng chung chưa sẵn sàng.' });
    }
  };
}
