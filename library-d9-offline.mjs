// Server-side integration harness only. No API route or production DB option.
import { DatabaseSync } from 'node:sqlite';
import { createPublicKey, randomBytes } from 'node:crypto';
import { mkdtempSync, realpathSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { createLibraryReviewStore } from './library-review-server.mjs';
import { approveLibrary, readLibrary, libraryStorageKey } from './public/library-import.js';
import { sameBranchAddress } from './public/library-handoff.js';
import { actor, authenticate, check, hash, mergeFacts, project, validateClaims } from './library-d9-contract.mjs';

const root = realpathSync(tmpdir());
const schema = `
  CREATE TABLE d9_config(audience TEXT PRIMARY KEY, verifier TEXT NOT NULL);
  CREATE TABLE d9_sources(ref TEXT PRIMARY KEY, record TEXT NOT NULL);
  CREATE TABLE d9_receipts(decision TEXT PRIMARY KEY, key TEXT UNIQUE, branch TEXT, reviewed TEXT,
    content TEXT, message TEXT, receipt TEXT, blocked INTEGER);
  CREATE TABLE d9_branches(branch TEXT PRIMARY KEY, place TEXT UNIQUE, facts TEXT NOT NULL);
  CREATE TABLE d9_history(version INTEGER PRIMARY KEY, branch TEXT, operation TEXT, decision TEXT,
    previous TEXT, current TEXT, priorCatalog TEXT, catalogHash TEXT, written TEXT);
  CREATE TABLE d9_fields(version INTEGER, slot TEXT, previous TEXT, current TEXT, PRIMARY KEY(version,slot));`;

export function createD9Sandbox(publicKey, sources) {
  check(publicKey.type === 'public' && publicKey.asymmetricKeyType === 'ed25519', 'key');
  const path = join(mkdtempSync(join(root,'wander-d9-')), 'test.sqlite');
  const audience = 'd9-test-'+randomBytes(16).toString('hex');
  createLibraryReviewStore(path,{testData:true,base:[]}).close();
  const db = new DatabaseSync(path);
  try {
    db.exec('BEGIN IMMEDIATE;'+schema);
    db.prepare('INSERT INTO d9_config VALUES(?,?)').run(audience,publicKey.export({format:'pem',type:'spki'}));
    const put = db.prepare('INSERT INTO d9_sources VALUES(?,?)');
    for (const source of sources) put.run(source.authority.reference,JSON.stringify(source));
    db.exec('COMMIT');
  } finally { db.close(); }
  return {path,audience};
}

export function openD9Sandbox({path,audience}, {clock=Date.now, interrupt}={}) {
  check(/^wander-d9-[a-zA-Z0-9]{6}\/test\.sqlite$/.test(relative(root,path)) &&
    realpathSync(path) === path && statSync(path).nlink === 1, 'sandbox-only');
  const db = new DatabaseSync(path);
  let verifier;
  try {
    check(db.prepare('PRAGMA application_id').get().application_id === 0x4e4c5754, 'test-catalog');
    const config = db.prepare('SELECT * FROM d9_config').get();
    check(config?.audience === audience,'audience');
    verifier = createPublicKey(config.verifier);
    db.exec('PRAGMA busy_timeout=5000');
  } catch (e) { db.close(); throw e; }

  function atomic(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  const latest = () => db.prepare('SELECT * FROM d9_history ORDER BY version DESC LIMIT 1').get();
  const catalog = () => db.prepare('SELECT snapshot FROM library_catalog WHERE id=1').get()?.snapshot ?? null;
  const branch = id => db.prepare('SELECT * FROM d9_branches WHERE branch=?').get(id) ?? null;
  const lookup = ref => JSON.parse(db.prepare('SELECT record FROM d9_sources WHERE ref=?').get(ref)?.record ?? 'null');

  function current(expected) {
    const head = latest();
    check((head?.version ?? 0) === expected,'version-conflict');
    check(!head || head.catalogHash === hash(catalog()),'catalog-changed');
    return head;
  }
  function append(version,id,operation,decision,before,after,snapshot,now) {
    const prior = catalog();
    if (snapshot === null) db.exec('DELETE FROM library_catalog WHERE id=1');
    else db.prepare('INSERT OR REPLACE INTO library_catalog VALUES(1,?)').run(snapshot);
    interrupt?.('after-catalog');
    if (after) db.prepare(`INSERT INTO d9_branches VALUES(?,?,?) ON CONFLICT(branch)
      DO UPDATE SET facts=excluded.facts`).run(id,after.place,after.facts);
    else db.prepare('DELETE FROM d9_branches WHERE branch=?').run(id);
    const a = JSON.parse(before?.facts ?? '{}'), b = JSON.parse(after?.facts ?? '{}');
    const change = db.prepare('INSERT INTO d9_fields VALUES(?,?,?,?)');
    for (const slot of new Set([...Object.keys(a),...Object.keys(b)])) {
      if (hash(a[slot] ?? null) !== hash(b[slot] ?? null))
        change.run(version,slot,JSON.stringify(a[slot] ?? null),JSON.stringify(b[slot] ?? null));
    }
    db.prepare('INSERT INTO d9_history VALUES(?,?,?,?,?,?,?,?,?)').run(version,id,operation,decision,
      JSON.stringify(before),JSON.stringify(after),prior,hash(snapshot),new Date(now).toISOString());
    return {version,operation,decision,branchId:id,libraryId:after?.place ?? before.place};
  }

  // A new signature cannot rehabilitate pre-closure or quarantined facts.
  // The trial has day-level evidence, so ambiguous same-day updates wait.
  function afterBlock(id, facts) {
    const last = db.prepare(`SELECT max(reviewed) AS at FROM d9_receipts
      WHERE branch=? AND blocked=1 AND json_extract(receipt,'$.reason') IN ('QUARANTINE','REJECT')`).get(id).at;
    if (!last) return;
    const day = new Date(Date.parse(last) + 7*3600000).toISOString().slice(0,10);
    check(Object.values(facts).every(f => f.publishedAt > day), 'blocked-evidence');
  }

  function apply(message) {
    // Snapshot the exact bytes once, including across getters and the transaction.
    const signed = {body:message.body,signature:message.signature};
    const result = atomic(() => {
      const now = clock();
      const p = authenticate(signed,verifier,audience,now);
      const {decisionId,branchId:id,contentHash,expectedLibraryVersion:v} = p;
      const prior = db.prepare('SELECT * FROM d9_receipts WHERE decision=?').get(decisionId);
      if (prior) {
        check(prior.message === JSON.stringify(signed),'replay-mismatch');
        return {...JSON.parse(prior.receipt),duplicate:true};
      }
      function record(receipt,blocked) {
        db.prepare('INSERT INTO d9_receipts VALUES(?,?,?,?,?,?,?,?)').run(decisionId,p.idempotencyKey,
          id,p.reviewedAt,contentHash,JSON.stringify(signed),JSON.stringify(receipt),Number(blocked));
        return receipt;
      }
      if (!p.claims.length) return record({operation:'withheld',decision:decisionId,reason:p.decision,branchId:id},true);
      current(v);
      check(!db.prepare(`SELECT 1 FROM d9_receipts WHERE branch=? AND
        (reviewed>=? OR (blocked=1 AND content=?))`).get(id,p.reviewedAt,contentHash),'superseded');
      const incoming = validateClaims(p,lookup);
      const old = branch(id);
      const facts = mergeFacts(JSON.parse(old?.facts ?? '{}'),incoming,now);
      afterBlock(id,facts);
      const batch = project(id,facts);
      const [candidate] = batch.candidates;
      let snapshot = catalog();
      const storage = {
        getItem: () => snapshot,
        setItem(k,s) { check(k === libraryStorageKey,'storage'); snapshot=s; },
      };
      const entries = readLibrary(storage);
      const saved = entries.find(e => e.candidate.id === candidate.id);
      check(old ? saved?.libraryId === old.place && saved.approvedBy === actor : !saved,'binding');
      check(!entries.some(e => e !== saved && (e.libraryId === old?.place ||
        sameBranchAddress(e.candidate.address,candidate.address))),'identity-collision');
      const incomingPrice = candidate.pricePerPersonVnd;
      const choice = saved?.activePrice != null && incomingPrice != null && saved.activePrice !== incomingPrice ?
        {current:saved.activePrice,incoming:incomingPrice} : undefined;
      const [{libraryId}] = approveLibrary(storage,[],batch,[[candidate.id,'new',choice]],{reviewerId:actor});
      check(!old || old.place === libraryId,'wrong-place');
      // v1 manual merge keeps the first approved candidate. Here the authoritative
      // projection was rebuilt from the complete field state, including prior facts.
      const updated = readLibrary(storage);
      updated.find(e=>e.candidate.id === candidate.id).candidate = candidate;
      snapshot = JSON.stringify({version:1,entries:updated});
      readLibrary(storage);
      const after = {branch:id,place:libraryId,facts:JSON.stringify(facts)};
      const receipt = append(v+1,id,old?'update':'insert',decisionId,old,after,snapshot,now);
      db.prepare(`INSERT INTO library_review_decisions
        (candidate_id,library_id,reviewer_id,reviewed_at,decision) VALUES(?,?,?,?,?)`)
        .run(candidate.id,libraryId,actor,p.reviewedAt,JSON.stringify({candidate,decisionId,version:v+1}));
      return record(receipt,false);
    });
    interrupt?.('after-commit');
    return result;
  }

  // Separate local operator capability. Never selectable by a signed message.
  function rollback(expected) {
    return atomic(() => {
      const head = current(expected), now = clock();
      check(head && head.operation !== 'rollback','no-rollback');
      const previous = JSON.parse(head.previous);
      if (previous) afterBlock(head.branch, JSON.parse(previous.facts));
      check(!previous || Object.values(JSON.parse(previous.facts)).every(f => Date.parse(f.recheckAt)>now),
        'expired-rollback');
      check(!db.prepare(`SELECT 1 FROM d9_receipts WHERE branch=? AND blocked=1 AND
        rowid > (SELECT rowid FROM d9_receipts WHERE decision=?)`)
        .get(head.branch,head.decision),'blocked-rollback');
      return append(expected+1,head.branch,'rollback',head.decision,branch(head.branch),
        previous,head.priorCatalog,now);
    });
  }
  return {apply,rollback,version:()=>latest()?.version ?? 0,close:()=>db.close()};
}
