// A deliberately narrow offline profile of D8. This module never imports
// Discovery, accepts a caller's key, or fetches an evidence URL.
import { createHash, verify } from 'node:crypto';
import { validateBatch } from './public/library-handoff.js';

export const actor = 'discovery:d8:shadow';
export const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function check(ok, reason) {
  if (!ok) throw new Error(reason);
}
export const sandboxActor = 'discovery:d11:sandbox';
export const realAudience = value => /^d11-sandbox-[a-f0-9]{64}-[a-f0-9]{32}$/.test(value);

// The receiving store provisions this catalogue independently of messages.
// Restrict D11 to single-branch, licensed, exact versions of direct sources.
export function sandboxProof(p,source,e,field,recheckAt) {
  const {rights:r,authority:a,text}=source;
  const url=new URL(e.url);
  const boundary=(s,end=false)=>/^\d{4}-\d\d-\d\d$/.test(s)?
    Date.parse(s+'T00:00:00+07:00')+(end?86400000:0):Date.parse(s);
  const start=boundary(r.validFrom),end=boundary(r.validUntil,true);
  const retrieved=Date.parse(source.retrievedAt),reviewed=Date.parse(p.reviewedAt);
  const typed=a.profile==='d11-structured-1';
  if(typed){
    const {reference,...unsigned}=a;
    const verified=Date.parse(a.verifiedAt);
    check(r.sandboxOnly===true&&r.product===false&&r.llm===false&&r.material==='structured'&&
      iso(a.verifiedAt)&&retrieved<verified&&verified<=reviewed&&
      (!a.publishedAt||Date.parse(a.publishedAt+'T00:00:00+07:00')<=retrieved)&&
      (!a.validFrom||Date.parse(a.validFrom+'T00:00:00+07:00')<=verified)&&
      (!a.updatedAt||Date.parse(a.updatedAt)<=retrieved)&&
      reference===hash([a.profile,source.target,r,source.retrievedAt,unsigned])&&
      hash(a.claims)===hash(source.claims)&&a.claims.map(c=>c[1]).join('\n')===text&&
      a.checks?.operator===a.branchProof&&a.checks.control===a.ownerProof&&
      [a.checks.map,a.checks.corroboration,a.checks.comparison,a.checks.authorization,a.checks.mapHash,a.checks.entityHash].every(hex)&&
      [a.checks.operator,a.checks.control,a.checks.entity].every(u=>/^https:\/\//.test(u)&&URL.canParse(u))&&
      Array.isArray(a.checks.disputed)&&!a.checks.disputed.includes(field)&&
      a.validUntil===a.checks.validUntil&&Date.parse(a.validUntil)>reviewed&&
      new URL(a.checks.operator).hostname.replace(/^(?:www|m)\./,'').replace(/\.$/,'')!==
        new URL(a.checks.control).hostname.replace(/^(?:www|m)\./,'').replace(/\.$/,'')&&
      (a.checks.supplement?['coordinates','event','time','date','duration'].includes(field)&&hex(a.checks.supplement)&&url.origin===new URL(a.checks.operator).origin:
        field==='price'?a.checks.tariff?.url===e.url&&a.checks.tariff.unit==='ticket'&&a.checks.tariff.per==='visitor'&&
          a.checks.tariff.currency==='VND'&&a.checks.tariff.admission==='day-standard'&&r.license==='VN-administrative-facts'&&a.role==='organizer':
        ['name','address','city','topic','hours'].includes(field)&&r.license==='ODbL-1.0'&&
          url.hostname==='www.openstreetmap.org'&&url.pathname==='/way/'+p.branchId.replace(/^live:osm-way-/,'')),
      'structured-proof');
  }
  check(url.protocol==='https:'&&url.href===e.url&&!url.username&&!url.password&&!url.port&&!url.hash&&!url.search&&
    !/(^|\.)(invalid|youtube\.com|youtu\.be|tiktok\.com|youtube-nocookie\.com)$/.test(url.hostname)&&
    r.license&&r.license!=='owned-d9'&&(typed||r.product===true)&&r.grantRef&&r.attribution&&
    ['fact','excerpt','full_text','structured'].includes(r.material)&&
    (r.material==='structured'||r.llm===true)&&a.ownerProof&&a.branchProof&&a.fields?.includes(field)&&
    !a.facts?.[field+'@'+e.offset]?.revoked&&
    a.url===e.url&&a.documentId===hash(text)&&a.sourceId===hash(e.url).slice(0,20)&&
    start<=retrieved&&retrieved<=reviewed&&(typed||Date.parse(a.publishedAt+'T00:00:00+07:00')<=retrieved)&&
    Date.parse(recheckAt)<=end&&reviewed<end&&
    (!a.validUntil||Date.parse(recheckAt)<=Date.parse(a.validUntil)),'sandbox-proof');
}

const days = { name:180, address:180, city:180, branch:180, topic:90, amenity:30, price:30 };
const extraDays={coordinates:180,hours:30,event:1,date:1,time:1,duration:1};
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
  const real=realAudience(audience);
  check(JSON.stringify(p) === body && p.issuer === (real?sandboxActor:actor) && p.audience === audience &&
    p.schema === (real?'nonla.d11.sandbox.v1':'nonla.d9.offline.v1') && p.policyVersion === 'd8.backend.1' && p.d6Version === 'd6.1', 'policy');
  const { branchId, decisionId, contentHash, reviewedAt, expiresAt, expectedLibraryVersion:version } = p;
  check((real?/^(?:live|curated):[a-z0-9]+(?:[-_.:][a-z0-9]+)*$/.test(branchId)&&branchId.length<=100:
    /^fixture:[a-z0-9-]{1,80}$/.test(branchId)) && hex(contentHash) &&
    decisionId === hash([audience, branchId, contentHash, reviewedAt]) &&
    Number.isSafeInteger(version) && version >= 0 && p.idempotencyKey === hash([decisionId, version]), 'identity');
  check(iso(reviewedAt) && iso(expiresAt) && Date.parse(reviewedAt) < Date.parse(expiresAt) && Date.parse(expiresAt) <= Date.parse(reviewedAt) + 300000, 'expired');
  check(Array.isArray(p.claims) && Number.isSafeInteger(p.withheld) && p.withheld >= 0 &&
    p.claims.length + p.withheld <= 40, 'claims');
  if (p.cause!==undefined) check(real&&p.decision==='QUARANTINE'&&
    ['identity-conflict','authority-missing','missing-corroboration','identity-mismatch'].includes(p.cause),'cause');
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
  const typed=realAudience(p.audience)&&source?.authority.profile==='d11-structured-1';
  check(source && (Object.hasOwn(days,field)||typed&&Object.hasOwn(extraDays,field)) && c.action === 'APPROVE' && c.status === 'verified' &&
    typeof value === 'string' && value.trim() && e.known === true && e.passageId === 'p0', 'unverified');
  const { target, text, rights, authority:a, claims } = source;
  check(a.branchId === p.branchId && target.id === p.branchId &&
    (!['name','address','city','branch'].includes(field) || value === target[field]), 'branch');
  const real=realAudience(p.audience);
  if(real)sandboxProof(p,source,e,field,c.recheckAt);
  check((real||rights.license === 'owned-d9') && ['read','store','extract','review','display'].every(k => rights[k] === true) &&
    a.origin && a.direct === true && a.scope === 'branch' && !a.revoked && !a.advertising && !a.repost &&
    ['venue','menu','organizer'].includes(a.role), 'authority');
  check((real||/^https:\/\/[a-z0-9.-]+\.invalid\/[a-z0-9/-]+$/.test(e.url)) && e.originalUrl === e.url &&
    e.sourceId === hash(e.url).slice(0,20) && e.documentId === hash(text) &&
    ['sourceId','documentId','reference','url','role'].every(k => a[k] && e[k] === a[k]), 'provenance');
  // Only complete single-venue evidence from the server catalogue. An
  // unaccounted sentence (including instructions) needs another review.
  const covered = new Set();
  let cursor=0;
  for (const [k,v,quote] of claims) {
    const start = text.indexOf(quote,typed?cursor:0);
    if(typed){
      check(quote===v&&start===cursor&&(field!==k||e.offset===cursor),'typed-offset');
      cursor+=quote.length+1;
    }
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
  const schedule=['event','date','time','duration'].includes(field);
  if(typed){
    const stamp=Date.parse(a.verifiedAt);
    const anchor=schedule?stamp:Math.floor((stamp+25200000)/86400000)*86400000-25200000;
    check(iso(c.recheckAt)&&Date.parse(p.expiresAt)<=Date.parse(c.recheckAt)&&
      Date.parse(c.recheckAt)<=anchor+(days[field]??extraDays[field])*86400000,'freshness');
    if(schedule){
      const local=new Date(Date.parse(a.eventStart)+25200000).toISOString();
      check(a.role==='organizer'&&a.eventStart===scope.occurrence&&Date.parse(a.eventStart)<Date.parse(a.eventEnd)&&
        !a.cancelled&&!a.rescheduled&&Date.parse(c.recheckAt)<=Date.parse(a.eventEnd)&&
        (field!=='date'||value===local.slice(0,10))&&(field!=='time'||value===local.slice(11,16))&&
        (field!=='duration'||value===String((Date.parse(a.eventEnd)-Date.parse(a.eventStart))/60000)),'occurrence');
    }else if(field!=='price'){
      check(a.role==='venue','venue-binding');
    }
    if(field==='hours')check(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(value)&&value.slice(0,5)<value.slice(6),'hours');
    if(field==='coordinates')check(/^-?\d{1,2}(?:\.\d{1,7})?,-?\d{1,3}(?:\.\d{1,7})?$/.test(value)&&
      value.split(',').every((v,i)=>Math.abs(+v)<=(i?180:90)),'coordinates');
  }else{
  const published = Date.parse(a.publishedAt + 'T00:00:00+07:00');
  check(/^\d{4}-\d\d-\d\d$/.test(a.publishedAt) && Number.isFinite(published) &&
    new Date(published + 7*3600000).toISOString().startsWith(a.publishedAt) &&
    published <= Date.parse(p.reviewedAt) && iso(c.recheckAt) && Date.parse(p.expiresAt) <= Date.parse(c.recheckAt) &&
    Date.parse(c.recheckAt) <= published + days[field]*86400000, 'freshness');
  }
  let amount,ticket;
  if (field === 'price') {
    const match = /^Cả lượt ghé mỗi người (\d+)k$/iu.exec(value);
    if(typed&&unit==='ticket'){
      const day=/^Vé ban ngày tiêu chuẩn ([1-9]\d*) đồng$/u.exec(value);
      check(a.role==='organizer'&&day&&Number.isSafeInteger(+day[1])&&!scope.partySize&&!scope.conditions&&
        !scope.channel&&!scope.occurrence,'ticket');
      ticket={amount:+day[1],currency:'VND',unit,per:'visitor',admission:'day-standard'};
    }else if (unit === 'visit') {
      check(a.role === 'venue' && match && Number.isSafeInteger(+match[1]*1000) &&
        !scope.partySize && !scope.conditions && !scope.channel && !scope.occurrence, 'visit-price');
      amount = +match[1]*1000;
    } else check(a.role === 'menu' && ['item','group','person'].includes(unit), 'unit');
  }
  if (field === 'amenity') check(a.role === 'venue' && (state === 'no' ? /^Không có /iu : /^Có /iu).test(value), 'amenity');
  const slot = field === 'amenity' ? field+':'+value.replace(/^(không )?có /iu,'').toLowerCase()
    : field === 'topic' ? field+':'+value.toLowerCase() : field === 'price' ? field+':'+unit : field;
  return { ...c, slot, amount, ...(typed?{verifiedAt:a.verifiedAt,checks:a.checks,ticket,
      validFrom:a.validFrom,eventEnd:schedule?a.eventEnd:undefined}:{}), actor:a.origin, publishedAt:a.publishedAt, decisionId:p.decisionId,
    reviewedAt:p.reviewedAt, license:rights.license,
    ...(real?{attribution:rights.attribution,grantRef:rights.grantRef,retrievedAt:source.retrievedAt}:{}) };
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
    if (!old || (old.verifiedAt??old.publishedAt) < (fact.verifiedAt??fact.publishedAt)) facts[fact.slot] = fact;
  }
  check((!needsBranch || facts.branch) && core.every(k => Object.values(facts).some(f => f.field === k && f.state === 'yes')) &&
    facts.address.value.endsWith(', '+facts.city.value), 'core');
  const typed = Object.values(facts).filter(f=>f.checks);
  if(typed.length)check(typed.length===Object.keys(facts).length&&typed.every(f=>
    f.checks.comparison===facts.name.checks.comparison&&f.checks.authorization===facts.name.checks.authorization&&
    hash(f.checks.disputed)===hash(facts.name.checks.disputed)&&
    f.actor===facts.name.actor&&f.verifiedAt===facts.name.verifiedAt),'mixed-comparison');
  return facts;
}

export function mergeFacts(previous, incoming, now) {
  // A structured comparison is an entire snapshot. Missing fields may now
  // be disputed. Never carry them forward from another comparison.
  const merged = incoming.name?.checks ? {} : { ...previous };
  for (const [slot,fact] of Object.entries(incoming)) {
    const old = previous[slot];
    if (old) {
      const same = old.value === fact.value && old.state === fact.state;
      if (['name','address','branch','city'].includes(slot)) check(same,'identity-change');
      if(fact.checks&&old.checks&&fact.checks.comparison!==old.checks.comparison)
        check(fact.verifiedAt>old.verifiedAt,'ambiguous-comparison');
      check(fact.actor === old.actor && fact.evidence.role === old.evidence.role &&
        !!fact.verifiedAt===!!old.verifiedAt &&
        (fact.verifiedAt??fact.publishedAt)>=(old.verifiedAt??old.publishedAt) &&
        (same || (fact.verifiedAt??fact.publishedAt)>(old.verifiedAt??old.publishedAt)), 'weaker-or-ambiguous');
    }
    merged[slot] = fact;
  }
  return Object.fromEntries(Object.entries(merged).filter(([,f]) => Date.parse(f.recheckAt) > now));
}

// Project only meanings supported by JSON v1. Negative amenities and non-visit
// prices remain typed in the private journal, never converted into a visit cost.
export function project(branchId, facts) {
  const candidate = { id:(branchId.startsWith('fixture:')?'pilot:d9:':'pilot:d11:')+hash(branchId).slice(0,24), sources:[], topicEvidence:[] };
  const sources = new Map();
  for (const f of Object.values(facts)) {
    const url = f.evidence.url;
    const checkedOn = f.verifiedAt ? new Date(Date.parse(f.verifiedAt)+25200000).toISOString().slice(0,10) : f.reviewedAt.slice(0,10);
    if (f.field === 'topic') {
      candidate.topicEvidence.push({kind:'topic',label:f.value,basis:'offer',sourceUrl:f.checks?.operator??url,checkedOn});
      continue;
    }
    const field = f.amount !== undefined ? 'pricePerPersonVnd' : f.field;
    if (!['name','address','branch','pricePerPersonVnd','coordinates'].includes(field)) continue;
    if(field==='coordinates'){
      const [lat,lon]=f.value.split(',').map(Number);
      candidate.coordinates={lat,lon};
    }else candidate[field] = f.amount ?? f.value;
    if (!sources.has(url)) sources.set(url,{url,checkedOn,supports:[],...(f.checks?{note:f.attribution}:{})});
    sources.get(url).supports.push(field);
  }
  candidate.sources = [...sources.values()];
  const batch = {version:1,candidates:[candidate]};
  validateBatch(batch);
  return batch;
}
