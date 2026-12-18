// Server-side integration harness only. No API route or production DB option.
import { DatabaseSync } from 'node:sqlite';
import { createPublicKey, randomBytes } from 'node:crypto';
import { mkdtempSync, realpathSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { createLibraryReviewStore } from './library-review-server.mjs';
import { approveLibrary, readLibrary, materializeLibrary, libraryStorageKey } from './public/library-import.js';
import { sameBranchAddress } from './public/library-handoff.js';
import { actor as fixtureActor, sandboxActor, realAudience, authenticate, check, hash, mergeFacts, project, validateClaims, verifyEnvelope } from './library-d9-contract.mjs';
import { corePresent, liveFacts, projectedEntry, verifyNotice, visibleCatalog } from './library-d10.mjs';

const root = realpathSync(tmpdir());
const schema = `
  CREATE TABLE d9_config(audience TEXT PRIMARY KEY, verifier TEXT NOT NULL);
  CREATE TABLE d9_sources(ref TEXT PRIMARY KEY, record TEXT NOT NULL);
  CREATE TABLE d9_receipts(decision TEXT PRIMARY KEY, key TEXT UNIQUE, branch TEXT, reviewed TEXT,
    content TEXT, message TEXT, receipt TEXT, blocked INTEGER);
  CREATE TABLE d9_branches(branch TEXT PRIMARY KEY, place TEXT UNIQUE, facts TEXT NOT NULL, reason TEXT);
  CREATE TABLE d10_revoked(ref TEXT,claim TEXT,effective INTEGER,PRIMARY KEY(ref,claim));
  CREATE TABLE d10_duplicates(decision TEXT);
  CREATE TABLE d9_history(version INTEGER PRIMARY KEY, branch TEXT, operation TEXT, decision TEXT,
    previous TEXT, current TEXT, priorCatalog TEXT, catalogHash TEXT, written TEXT);
  CREATE TABLE d9_fields(version INTEGER, slot TEXT, previous TEXT, current TEXT, PRIMARY KEY(version,slot));`;

export function createD9Sandbox(publicKey, sources, revocations=[]) {
  return createStore(publicKey,sources,revocations);
}

export function createRealSandbox(publicKey,sources,manifest,revocations=[]) {
  check(/^[a-f0-9]{64}$/.test(manifest),'manifest');
  return createStore(publicKey,sources,revocations,manifest);
}

function createStore(publicKey,sources,revocations,manifest) {
  check(publicKey.type === 'public' && publicKey.asymmetricKeyType === 'ed25519', 'key');
  const path = join(mkdtempSync(join(root,manifest?'wander-d11-':'wander-d9-')), 'test.sqlite');
  const audience = (manifest?'d11-sandbox-'+manifest+'-':'d9-test-')+randomBytes(16).toString('hex');
  createLibraryReviewStore(path,{testData:true,base:[]}).close();
  const db = new DatabaseSync(path);
  try {
    db.exec('BEGIN IMMEDIATE;'+schema);
    db.prepare('INSERT INTO d9_config VALUES(?,?)').run(audience,publicKey.export({format:'pem',type:'spki'}));
    const put = db.prepare('INSERT INTO d9_sources VALUES(?,?)');
    for (const source of sources) put.run(source.authority.reference,JSON.stringify(source));
    for (const {reference,claimId,effective} of revocations) {
      check(Number.isSafeInteger(effective),'revocation-time');
      db.prepare('INSERT INTO d10_revoked VALUES(?,?,?)').run(reference,claimId,effective);
    }
    db.exec('COMMIT');
  } finally { db.close(); }
  return {path,audience};
}

export function openD9Sandbox(handle,options) {
  return openStore(handle,options,false);
}

export function openRealSandbox(handle,options) {
  return openStore(handle,options,true);
}

function openStore({path,audience},{clock=Date.now, interrupt}={},real) {
  const actor=real?sandboxActor:fixtureActor;
  const pattern=real?/^wander-d11-[a-zA-Z0-9]{6}\/test\.sqlite$/:/^wander-d9-[a-zA-Z0-9]{6}\/test\.sqlite$/;
  check(real===realAudience(audience)&&pattern.test(relative(root,path)) &&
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
    if (after) db.prepare(`INSERT INTO d9_branches VALUES(?,?,?,?) ON CONFLICT(branch)
      DO UPDATE SET facts=excluded.facts,reason=excluded.reason`).run(id,after.place,after.facts,after.reason??null);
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
  const evidenceDay = f => f.verifiedAt ? new Date(Date.parse(f.verifiedAt)+25200000).toISOString().slice(0,10) : f.publishedAt;
  function afterBlock(id, facts) {
    const last = db.prepare(`SELECT max(reviewed) AS at FROM d9_receipts
      WHERE branch=? AND blocked=1 AND json_extract(receipt,'$.reason') IN ('QUARANTINE','REJECT','closed','permanent','temporary','moved')`).get(id).at;
    if (!last) return;
    const day = new Date(Date.parse(last) + 7*3600000).toISOString().slice(0,10);
    check(Object.values(facts).every(f => evidenceDay(f) > day), 'blocked-evidence');
  }

  function restrict(old, facts, reason, decision, v, now, operation) {
    const entries = readLibrary({getItem:catalog});
    const next = entries.flatMap(entry=>entry.libraryId !== old.place ? [entry] :
      reason ? [] : [projectedEntry(entry,old.branch,facts)]);
    // Preserve identity for future binding, even when its proof has expired.
    const after = {...old,reason,facts:reason ? old.facts : JSON.stringify(facts)};
    return append(v+1,old.branch,operation,decision,old,after,JSON.stringify({version:1,entries:next}),now);
  }

  function withdraw(p,old,now) {
    check(p.decision==='REJECT' && Array.isArray(p.withdrawals) && p.withdrawals.length &&
      p.withdrawals.length<=p.withheld,'withdrawal');
    if (!old) return null;
    const saved = JSON.parse(old.facts);
    const facts = liveFacts(db,saved,now);
    let reason = old.reason, removed = false;
    for (const f of p.withdrawals) {
      const ref = f.evidence.reference;
      if (f.closure) {
        const day = verifyNotice(p,f,lookup(ref),saved);
        if (Object.values(saved).some(x=>evidenceDay(x)>day)) continue;
        check(!reason || reason===f.closure || reason==='expired' || reason==='temporary','closure-conflict');
        reason = f.closure;
        removed = true;
      } else {
        const prior = Object.values(saved).find(x=>x.claimId===f.claimId && x.field===f.field &&
          x.evidence.reference===ref && hash(x.evidence)===hash(f.evidence));
        check(f.status==='rejected' && prior && db.prepare(
          'SELECT 1 FROM d10_revoked WHERE ref=? AND claim=? AND effective<=?'
        ).get(ref,f.claimId,Date.parse(p.reviewedAt)),'unbound-revocation');
        removed = true;
      }
    }
    if (!removed) return null;
    if (!corePresent(facts) || saved.branch && !facts.branch) reason ||= 'revoked';
    const operation = !reason ? 'revoke-field' : reason==='temporary' ? 'suspend' : 'revoke-branch';
    return {...restrict(old,facts,reason,p.decisionId,p.expectedLibraryVersion,now,operation),reason:reason||'revoked'};
  }

  function sweep(expected) {
    return atomic(()=>{
      current(expected);
      const now=clock(), receipts=[];
      for (const old of db.prepare('SELECT * FROM d9_branches WHERE reason IS NULL ORDER BY branch').all()) {
        const saved=JSON.parse(old.facts), facts=liveFacts(db,saved,now);
        if (hash(saved)===hash(facts)) continue;
        const reason=corePresent(facts) && (!saved.branch || facts.branch) ? null : 'expired';
        const v=expected+receipts.length;
        receipts.push(restrict(old,facts,reason,hash(['expiry',old.branch,v,now]),v,now,'expire'));
      }
      return receipts;
    });
  }

  // Read-only proof of a prior commit, never an authorization for a write.
  function reconcile({body,signature}) {
    const p=verifyEnvelope({body,signature},verifier,audience);
    const row=db.prepare('SELECT message,receipt FROM d9_receipts WHERE decision=?').get(p.decisionId);
    if (!row) return null;
    check(row.message===JSON.stringify({body,signature}),'replay-mismatch');
    return JSON.parse(row.receipt);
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
        db.prepare('INSERT INTO d10_duplicates VALUES(?)').run(decisionId);
        return {...JSON.parse(prior.receipt),duplicate:true};
      }
      function record(receipt,blocked) {
        db.prepare('INSERT INTO d9_receipts VALUES(?,?,?,?,?,?,?,?)').run(decisionId,p.idempotencyKey,
          id,p.reviewedAt,contentHash,JSON.stringify(signed),JSON.stringify(receipt),Number(blocked));
        return receipt;
      }
      if (p.withdrawals || !p.claims.length) {
        current(v);
        check(!db.prepare('SELECT 1 FROM d9_receipts WHERE branch=? AND reviewed>=?').get(id,p.reviewedAt),'superseded');
        const receipt = p.withdrawals && withdraw(p,branch(id),now);
        return record(receipt || {operation:'withheld',decision:decisionId,reason:p.decision,branchId:id,...(p.cause?{cause:p.cause}:{})},true);
      }
      current(v);
      check(!db.prepare(`SELECT 1 FROM d9_receipts WHERE branch=? AND
        (reviewed>=? OR (blocked=1 AND content=?))`).get(id,p.reviewedAt,contentHash),'superseded');
      const incoming = validateClaims(p,lookup);
      const old = branch(id);
      const savedFacts=JSON.parse(old?.facts ?? '{}');
      const merged=mergeFacts(savedFacts,incoming,now);
      const facts=liveFacts(db,old?.reason ? incoming : merged,now);
      check(Object.keys(incoming).every(k=>facts[k]),'revoked-proof');
      check(!savedFacts.branch || facts.branch,'missing-branch');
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
      check(old && !old.reason ? saved?.libraryId === old.place && saved.approvedBy === actor : !saved,'binding');
      check(!entries.some(e => e !== saved && (e.libraryId === old?.place ||
        sameBranchAddress(e.candidate.address,candidate.address))),'identity-collision');
      // Retired identities are still reserved even though they are no longer
      // present in the active catalogue. A fresh alias must not bypass a closure.
      const retired=db.prepare('SELECT facts FROM d9_branches WHERE reason IS NOT NULL AND branch<>?').all(id);
      check(!retired.some(row=>sameBranchAddress(JSON.parse(row.facts).address.value,candidate.address)),
        'identity-collision');
      const incomingPrice = candidate.pricePerPersonVnd;
      const choice = saved?.activePrice != null && incomingPrice != null && saved.activePrice !== incomingPrice ?
        {current:saved.activePrice,incoming:incomingPrice} : undefined;
      const [{libraryId}] = approveLibrary(storage,[],batch,[[candidate.id,'new',choice]],{reviewerId:actor});
      check(!old || old.place === libraryId,'wrong-place');
      // v1 manual merge keeps the first approved candidate. Here the authoritative
      // projection was rebuilt from the complete field state, including prior facts.
      const updated = readLibrary(storage);
      const index = updated.findIndex(e=>e.candidate.id === candidate.id);
      updated[index] = projectedEntry(updated[index],id,facts);
      snapshot = JSON.stringify({version:1,entries:updated});
      readLibrary(storage);
      const after = {branch:id,place:libraryId,facts:JSON.stringify(facts)};
      const receipt = append(v+1,id,old?.reason?'restore':old?'update':'insert',decisionId,old,after,snapshot,now);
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
      check(head && ['insert','update'].includes(head.operation),'no-rollback');
      const previous = JSON.parse(head.previous);
      if (previous) afterBlock(head.branch, JSON.parse(previous.facts));
      check(!previous || Object.values(JSON.parse(previous.facts)).every(f => Date.parse(f.recheckAt)>now),
        'expired-rollback');
      check(!db.prepare(`SELECT 1 FROM d9_receipts WHERE branch=? AND blocked=1 AND
        rowid > (SELECT rowid FROM d9_receipts WHERE decision=?)`)
        .get(head.branch,head.decision),'blocked-rollback');
      if (previous) {
        const facts=JSON.parse(previous.facts);
        const disputed=JSON.parse(branch(head.branch).facts).name?.checks?.disputed??[];
        check(!Object.values(facts).some(f=>disputed.includes(f.field)),'disputed-rollback');
        check(!previous.reason && hash(liveFacts(db,facts,now))===hash(facts),'revoked-rollback');
      }
      return append(expected+1,head.branch,'rollback',head.decision,branch(head.branch),
        previous,head.priorCatalog,now);
    });
  }
  function monitor() {
    const rows=db.prepare('SELECT * FROM d9_branches WHERE reason IS NULL').all();
    const active=rows.filter(row=>{
      const saved=JSON.parse(row.facts),live=liveFacts(db,saved,clock());
      return corePresent(live) && (!saved.branch || live.branch);
    });
    return {active:active.length,duplicates:db.prepare('SELECT count(*) n FROM d10_duplicates').get().n,
      operations:Object.fromEntries(db.prepare('SELECT operation,count(*) n FROM d9_history GROUP BY operation')
        .all().map(r=>[r.operation,r.n])),
      decisions:db.prepare('SELECT decision FROM d9_receipts ORDER BY rowid').all().map(r=>r.decision)};
  }
  function entries(){
    return atomic(()=>{
      current(latest()?.version??0);
      const rows=readLibrary({getItem:catalog});
      return materializeLibrary([],visibleCatalog(db,rows,clock()).entries);
    });
  }

  return {apply,rollback,sweep,reconcile,monitor,...(real?{entries}:{}),version:()=>latest()?.version ?? 0,close:()=>db.close()};
}
