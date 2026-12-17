// A deliberately narrow offline profile of D8. This module never imports
// Discovery, accepts a caller's key, or fetches an evidence URL.
import { createHash, verify } from 'node:crypto';
import { validateBatch } from './public/library-handoff.js';

export const actor = 'discovery:d8:shadow';
export const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function check(ok, reason) {
  if (!ok) throw new Error(reason);
}
const days = { name:180, address:180, city:180, branch:180, topic:90, amenity:30, price:30 };
const core = ['name', 'address', 'city', 'topic'];
const hex = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const iso = value => Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const release = decision => ['APPROVE', 'PARTIAL_APPROVE'].includes(decision);

export function authenticate(message, key, audience, now) {
  const p = verifyEnvelope(message,key,audience);
  check(Date.parse(p.reviewedAt) <= now && now < Date.parse(p.expiresAt), 'expired');
  return p;
}

// Signature and immutable envelope for receipt lookup. Writes must authenticate at the current time.
export function verifyEnvelope(message, key, audience) {
  const { body, signature } = message;
  check(typeof body === 'string' && Buffer.byteLength(body) <= 100000 &&
    typeof signature === 'string' && /^[\w-]{86}$/.test(signature) &&
    Buffer.from(signature, 'base64url').toString('base64url') === signature &&
    verify(null, Buffer.from(body), key, Buffer.from(signature, 'base64url')), 'signature');
  const p = JSON.parse(body);
  check(JSON.stringify(p) === body && p.issuer === actor && p.audience === audience &&
    p.schema === 'nonla.d9.offline.v1' && p.policyVersion === 'd8.backend.1' && p.d6Version === 'd6.1', 'policy');
  const { branchId, decisionId, contentHash, reviewedAt, expiresAt, expectedLibraryVersion:version } = p;
  check(/^fixture:[a-z0-9-]{1,80}$/.test(branchId) && hex(contentHash) &&
    decisionId === hash([audience, branchId, contentHash, reviewedAt]) &&
    Number.isSafeInteger(version) && version >= 0 && p.idempotencyKey === hash([decisionId, version]), 'identity');
  check(iso(reviewedAt) && iso(expiresAt) && Date.parse(reviewedAt) < Date.parse(expiresAt) && Date.parse(expiresAt) <= Date.parse(reviewedAt) + 300000, 'expired');
  check(Array.isArray(p.claims) && Number.isSafeInteger(p.withheld) && p.withheld >= 0 &&
    p.claims.length + p.withheld <= 40, 'claims');
  if (!release(p.decision)) {
    check(['QUARANTINE', 'ENRICH', 'REJECT'].includes(p.decision) && !p.claims.length, 'denied');
  } else {
    check(p.claims.length && (p.decision === 'APPROVE') === (p.withheld === 0), 'decision');
  }
  return p;
}

// Only pre-provisioned direct sources, exact passages, simple civil dates
// and supported roles are admitted. Missing proof fails closed.
function bind(p, c, source) {
  const { field, value, state, unit, evidence:e, scope } = c;
  check(source && Object.hasOwn(days, field) && c.action === 'APPROVE' && c.status === 'verified' &&
    typeof value === 'string' && value.trim() && e.known === true && e.passageId === 'p0', 'unverified');
  const { target, text, rights, authority:a, claims } = source;
  check(a.branchId === p.branchId && target.id === p.branchId &&
    (!['name','address','city','branch'].includes(field) || value === target[field]), 'branch');
  check(rights.license === 'owned-d9' && ['read','store','extract','review','display'].every(k => rights[k] === true) &&
    a.origin && a.direct === true && a.scope === 'branch' && !a.revoked && !a.advertising && !a.repost &&
    ['venue','menu','organizer'].includes(a.role), 'authority');
  check(/^https:\/\/[a-z0-9.-]+\.invalid\/[a-z0-9/-]+$/.test(e.url) && e.originalUrl === e.url &&
    e.sourceId === hash(e.url).slice(0,20) && e.documentId === hash(text) &&
    ['sourceId','documentId','reference','url','role'].every(k => a[k] && e[k] === a[k]), 'provenance');
  // Only complete single-venue evidence from the server catalogue. An
  // unaccounted sentence (including instructions) needs another review.
  const covered = new Set();
  for (const [,,quote] of claims) {
    const start = text.indexOf(quote);
    check(start >= 0, 'catalogue-quote');
    for (let i=start; i<start+quote.length; i++) covered.add(i);
  }
  for (let i=0; i<text.length; i++) check(covered.has(i) || /[.\s]/u.test(text[i]), 'unscoped-source');
  const proof = claims.find(([k,v,q,u,s]) => k === field && v === value && unit === u && state === s &&
    q.includes(v) && Number.isSafeInteger(e.offset) && e.offset >= 0 && e.length === q.length &&
    text.slice(e.offset,e.offset+e.length) === q);
  check(proof && (state === 'yes' || (field === 'amenity' && state === 'no')) &&
    (field === 'price' || unit === 'none') && (!target.branch || claims.some(([k]) => k === 'branch')), 'evidence');
  const ref = hash([e.sourceId,e.documentId,e.passageId]).slice(0,20);
  check(c.claimId === hash([p.branchId,field,value,unit,scope,state,ref,e.offset]).slice(0,20), 'claim-id');
  const published = Date.parse(a.publishedAt + 'T00:00:00+07:00');
  check(/^\d{4}-\d\d-\d\d$/.test(a.publishedAt) && Number.isFinite(published) &&
    new Date(published + 7*3600000).toISOString().startsWith(a.publishedAt) &&
    published <= Date.parse(p.reviewedAt) && iso(c.recheckAt) && Date.parse(p.expiresAt) <= Date.parse(c.recheckAt) &&
    Date.parse(c.recheckAt) <= published + days[field]*86400000, 'freshness');
  let amount;
  if (field === 'price') {
    const match = /^Cả lượt ghé mỗi người (\d+)k$/iu.exec(value);
    if (unit === 'visit') {
      check(a.role === 'venue' && match && Number.isSafeInteger(+match[1]*1000) &&
        !scope.partySize && !scope.conditions && !scope.channel && !scope.occurrence, 'visit-price');
      amount = +match[1]*1000;
    } else check(a.role === 'menu' && ['item','group','person'].includes(unit), 'unit');
  }
  if (field === 'amenity') check(a.role === 'venue' && (state === 'no' ? /^Không có /iu : /^Có /iu).test(value), 'amenity');
  const slot = field === 'amenity' ? field+':'+value.replace(/^(không )?có /iu,'').toLowerCase()
    : field === 'topic' ? field+':'+value.toLowerCase() : field === 'price' ? field+':'+unit : field;
  return { ...c, slot, amount, actor:a.origin, publishedAt:a.publishedAt, decisionId:p.decisionId,
    reviewedAt:p.reviewedAt, license:rights.license };
}

export function validateClaims(p, lookup) {
  const seen = new Set(), facts = {};
  let needsBranch = false;
  for (const c of p.claims) {
    check(!seen.has(c.claimId), 'duplicate-claim');
    seen.add(c.claimId);
    const source = lookup(c.evidence.reference);
    const fact = bind(p,c,source);
    needsBranch ||= Boolean(source.target.branch);
    const old = facts[fact.slot];
    check(!old || old.value === fact.value && old.state === fact.state, 'conflicting');
    if (!old || old.publishedAt < fact.publishedAt) facts[fact.slot] = fact;
  }
  check((!needsBranch || facts.branch) && core.every(k => Object.values(facts).some(f => f.field === k && f.state === 'yes')) &&
    facts.address.value.endsWith(', '+facts.city.value), 'core');
  return facts;
}

export function mergeFacts(previous, incoming, now) {
  const merged = { ...previous };
  for (const [slot,fact] of Object.entries(incoming)) {
    const old = previous[slot];
    if (old) {
      const same = old.value === fact.value && old.state === fact.state;
      if (['name','address','branch','city'].includes(slot)) check(same,'identity-change');
      check(fact.actor === old.actor && fact.evidence.role === old.evidence.role &&
        fact.publishedAt >= old.publishedAt && (same || fact.publishedAt > old.publishedAt), 'weaker-or-ambiguous');
    }
    merged[slot] = fact;
  }
  return Object.fromEntries(Object.entries(merged).filter(([,f]) => Date.parse(f.recheckAt) > now));
}

// Project only meanings supported by JSON v1. Negative amenities and non-visit
// prices remain typed in the private journal, never converted into a visit cost.
export function project(branchId, facts) {
  const candidate = { id:'pilot:d9:'+hash(branchId).slice(0,24), sources:[], topicEvidence:[] };
  const sources = new Map();
  for (const f of Object.values(facts)) {
    const url = f.evidence.url;
    const checkedOn = f.reviewedAt.slice(0,10);
    if (f.field === 'topic') {
      candidate.topicEvidence.push({kind:'topic',label:f.value,basis:'offer',sourceUrl:url,checkedOn});
      continue;
    }
    const field = f.amount !== undefined ? 'pricePerPersonVnd' : f.field;
    if (!['name','address','branch','pricePerPersonVnd'].includes(field)) continue;
    candidate[field] = f.amount ?? f.value;
    if (!sources.has(url)) sources.set(url,{url,checkedOn,supports:[]});
    sources.get(url).supports.push(field);
  }
  candidate.sources = [...sources.values()];
  const batch = {version:1,candidates:[candidate]};
  validateBatch(batch);
  return batch;
}
