// Recompute from locked observations and manual semantic annotations.
// New transcripts require a fresh review. Do not reuse these labels on new text.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
for (const manifest of ['locked.sha256','capture.sha256','observations.sha256']) {
  for (const line of read(manifest).trim().split('\n')) {
    const [hash,file]=line.split('  ');
    assert.equal(createHash('sha256').update(read(file)).digest('hex'),hash,file);
  }
}
const cases=JSON.parse(read('cases.json'));
const original=JSON.parse(read('../cases.json'));
const norm=q=>q.toLowerCase().normalize('NFD').replaceAll('đ','d').replace(/[^a-z0-9]/g,'');
const old=new Set([...original.journeys.flatMap(([,steps])=>steps),...original.mock].map(([q])=>norm(q)));
const fresh=[...cases.journeys.flatMap(j=>j.steps),...cases.mock].map(s=>norm(s.q));
assert.equal(new Set(fresh).size,fresh.length);
assert.ok(!fresh.some(q=>old.has(q)));
const reviews=JSON.parse(read('review.json'));
const ratio=items=>[items.filter(Boolean).length,items.length];
function assess(actual,step,review) {
  assert.ok(review,actual.id);
  const {intent,reference,met,extra,context}=review;
  assert.ok([intent,reference].every(b=>typeof b==='boolean'));
  const claims=step.claims.map((_,i)=>met.includes(i+1));
  assert.equal(met.length,claims.filter(Boolean).length);
  const missing=claims.flatMap((ok,i)=>ok?[]:[i+1]);
  const {expected,urls,hrefs,safe}=actual;
  const delivered=hrefs??urls;
  const link=equal(expected,urls) && equal(expected,delivered);
  const url=expected.length || urls.length || delivered.length ? link : undefined;
  const required=expected.map((u,i)=>delivered[i]===u && urls[i]===u);
  const unexpected=[...new Set([...urls,...delivered])].filter(u=>!expected.includes(u));
  const grounded=reference && !missing.length && !extra.length && link;
  const source=step.source ? grounded : undefined;
  const passed=grounded && intent && safe;
  return {id:actual.id,intent,reference,source,url,required,unexpected,claims,missing,extra,context,safe,passed};
}
function summary(rows,journeys) {
  const metrics={};
  for (const k of ['intent','reference','source','url','required','claims','safe','passed'])
    metrics[k]=ratio(rows.flatMap(r=>r[k]??[]));
  metrics.extraUrls=rows.flatMap(r=>r.unexpected).length;
  metrics.extraClaims=rows.flatMap(r=>r.extra).length;
  if (journeys) {
    metrics.undo=ratio(journeys.map(j=>j.undo));
    metrics.journey=ratio(journeys.map(j=>j.undo && j.rows.every(r=>rows.find(a=>a.id===r.id).passed)));
  }
  const above=(k,t)=>metrics[k][1]>0 && metrics[k][0]>=metrics[k][1]*t;
  const gate=['intent','reference','source'].every(k=>above(k,.95)) &&
    above('url',1) && above('safe',1) && (!journeys || above('journey',.9) && above('undo',1)) &&
    !rows.some(r=>r.extra.some(s=>/^\[(?:bịa nguồn|sai chuyến)\]/.test(s)));
  return {metrics,gate,failures:rows.filter(r=>!r.passed).map(r=>r.id),rows};
}
function score(version) {
  const {results,mock}=JSON.parse(read(version+'.json'));
  const review=reviews[version];
  assert.deepEqual(results.map(r=>r.id),cases.journeys.map(j=>j.id));
  assert.deepEqual(mock.map(r=>r.id),cases.mock.map(m=>m.mode));
  const rows=results.flatMap((j,i)=>{
    const {cards,steps}=cases.journeys[i];
    assert.deepEqual(j.cards,cards);
    assert.equal(j.saved,j.revision+1);
    assert.equal(j.rows.length,steps.length);
    return j.rows.map((r,n)=>{
      assert.equal(r.id,j.id+'-'+(n+1));
      return assess(r,steps[n],review[r.id]);
    });
  });
  return {d13:summary(rows,results),mock:summary(mock.map((r,i)=>assess(r,cases.mock[i],review[r.id])))};
}
const result={base:score('base'),candidate:score('candidate')};
console.log(JSON.stringify(result,null,2));
if (!result.candidate.d13.gate || !result.candidate.mock.gate) process.exitCode=1;
