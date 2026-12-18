// Offline D9 receiver. A signed reviewer decision is necessary but insufficient.
import { check, hash, project, realAudience, sandboxActor, sandboxProof } from './library-d9-contract.mjs';
import { priceEvidenceFor } from './public/library-import.js';

const notices = new Map([
  ['Đã đóng cửa','closed'], ['Đóng cửa vĩnh viễn','permanent'],
  ['Ngừng hoạt động','permanent'], ['Tạm đóng cửa','temporary'],
  ['Tạm nghỉ','temporary'], ['Đã chuyển địa chỉ','moved'],
]);
export const corePresent = facts => ['name','address','city','topic'].every(k =>
  Object.values(facts).some(f => f.field === k && f.state === 'yes'));

export function verifyNotice(p, f, source, facts) {
  const {evidence:e, value, closure} = f;
  check(source && f.field === 'status' && f.status === 'verified' &&
    notices.has(value) && notices.get(value) === closure, 'notice');
  const {authority:a, target, rights, text, claims} = source;
  check(target.id === p.branchId && a.branchId === target.id && target.name === facts.name?.value &&
    target.address === facts.address?.value && target.city === facts.city?.value &&
    target.branch === facts.branch?.value && a.origin === facts.name.actor, 'notice-branch');
  const real=realAudience(p.audience);
  if(real)sandboxProof(p,source,e,f.field,f.recheckAt);
  check(a.direct === true && a.scope === 'branch' && !a.revoked && !a.repost && !a.advertising &&
    a.role === 'venue' && (real||rights.license === 'owned-d9') &&
    ['read','store','extract','review','display'].every(k => rights[k] === true), 'notice-authority');
  check(e.known === true && (real||/^https:\/\/[a-z0-9.-]+\.invalid\/[a-z0-9/-]+$/.test(e.url)) &&
    e.url === e.originalUrl && e.sourceId === hash(e.url).slice(0,20) &&
    e.documentId === hash(text) && e.passageId === hash(text).slice(0,20) &&
    ['sourceId','documentId','reference','url','role'].every(k => a[k] && e[k] === a[k]), 'notice-source');
  const header = claims.find(([k])=>k==='name')?.[2];
  check(header?.includes(target.name) && header.includes(target.address) &&
    text === header+'. '+value+'.' && e.offset === header.length+2 && e.length === value.length &&
    !a.facts?.['status@'+e.offset]?.revoked, 'notice-text');
  const ref=hash([e.sourceId,e.documentId,e.passageId]).slice(0,20);
  const scope={key:'status',partySize:null,conditions:null,channel:null,occurrence:null};
  check(f.claimId===hash([p.branchId,'status',value,'none',scope,'yes',ref,e.offset]).slice(0,20),'notice-id');
  const published = Date.parse(a.publishedAt+'T00:00:00+07:00');
  check(/^\d{4}-\d\d-\d\d$/.test(a.publishedAt) && Number.isFinite(published) &&
    new Date(published+25200000).toISOString().startsWith(a.publishedAt) &&
    published <= Date.parse(p.reviewedAt) && Date.parse(p.expiresAt) <= Date.parse(f.recheckAt) &&
    Date.parse(f.recheckAt) <= published+14*86400000, 'notice-date');
  return a.publishedAt;
}

// Replace the complete price projection including the manual-import overrides.
export function projectedEntry(entry, branch, facts) {
  const [candidate] = project(branch,facts).candidates;
  const {activePrice,priceEvidence,sandboxEvidence,...rest} = entry;
  const verified=Object.values(facts).filter(f=>f.verifiedAt);
  const details=entry.approvedBy===sandboxActor&&verified.length?{sandboxEvidence:verified.map(f=>({
    field:f.field,value:f.value,unit:f.unit,state:f.state,status:f.status,verifiedAt:f.verifiedAt,
    retrievedAt:f.retrievedAt,publishedAt:f.publishedAt,validFrom:f.validFrom,recheckAt:f.recheckAt,
    occurrence:f.scope.occurrence,end:f.eventEnd,ticket:f.ticket,url:f.evidence.url,
    version:f.evidence.reference,documentId:f.evidence.documentId,checks:f.checks,attribution:f.attribution
  }))}:{};
  return {...rest,candidate,...details,...(candidate.pricePerPersonVnd == null ? {} :
    {activePrice:candidate.pricePerPersonVnd,priceEvidence:priceEvidenceFor(candidate)})};
}

export function liveFacts(db, facts, now) {
  const revoked = db.prepare('SELECT 1 FROM d10_revoked WHERE ref=? AND claim=? AND effective<=?');
  return Object.fromEntries(Object.entries(facts).filter(([,f]) =>
    Date.parse(f.recheckAt)>now && !revoked.get(f.evidence.reference,f.claimId,now)));
}

// Filter even between scheduler ticks. Never emit expired values to a browser.
export function visibleCatalog(db, entries, now) {
  const states = db.prepare('SELECT * FROM d9_branches').all();
  const retired = [], active = new Map();
  for (const row of states) {
    const stored = JSON.parse(row.facts), facts = liveFacts(db,stored,now);
    if (row.reason || !corePresent(facts) || stored.branch && !facts.branch)
      retired.push({id:row.place,name:stored.name.value,unavailable:row.reason || 'expired'});
    else active.set(row.place,{id:row.branch,facts});
  }
  return {retired,entries:entries.flatMap(entry=>{
    if (entry.approvedBy !== 'discovery:d8:shadow' && entry.approvedBy !== sandboxActor) return [entry];
    const state = active.get(entry.libraryId);
    return state ? [projectedEntry(entry,state.id,state.facts)] : [];
  })};
}
