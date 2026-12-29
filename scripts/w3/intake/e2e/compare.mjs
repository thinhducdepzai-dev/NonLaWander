// Require both sizes. Do not pool repeated conversations or drop a failed row.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {verify,summarize} from './score.mjs';

const stamp=verify(),report={...stamp};
const arms={};
for(const arm of ['local','mock']){
  for(const width of ['1440','390']){
    const {size,...run}=JSON.parse(readFileSync(join(process.argv[2],arm+width+'.json'),'utf8'));
    assert.equal(size,width);
    assert.equal(run.arm,arm);
    assert.equal(run.lock,stamp.lock);
    assert.equal(run.build,stamp.build);
    assert.deepEqual(summarize(run.rows,run.finals),run.result);
    assert.deepEqual(run.result.missing,[]);
    assert.deepEqual(run.result.missingEnd,[]);
    if(arms[arm]) assert.deepEqual(run,arms[arm],'Desktop and mobile differ. Inspect separately.');
    arms[arm]=run;
  }
  const {rows,finals,result}=arms[arm];
  const keys=filter=>rows.filter(filter).map(r=>r.key);
  const kinds={};
  for(const kind of new Set(rows.map(r=>r.kind))){
    const subset=rows.filter(r=>r.kind===kind);
    kinds[kind]=[subset.filter(r=>r.pass).length,subset.length];
  }
  report[arm]={...result,kinds,passedJourneys:finals.filter(f=>f.pass &&
      rows.filter(r=>r.key.startsWith(f.id+'/')).every(r=>r.pass)).map(f=>f.id),
    accepted:keys(r=>r.accepted),blockedHold:keys(r=>r.calls && !r.accepted && r.kind==='hold'),
    blockedOther:keys(r=>r.calls && !r.accepted && r.kind!=='hold'),
    failedWithoutCall:keys(r=>!r.calls && !r.pass),
    failedChecks:Object.fromEntries(rows.filter(r=>!r.pass).map(r=>[r.key,Object.keys(r.checks).filter(k=>!r.checks[k])])),
    transferFailed:finals.filter(f=>f.consent!==undefined&&!f.transferred).map(f=>f.id)};
}
const changes=(a,b)=>a.filter(k=>!b.includes(k));
report.improved=changes(report.local.failed,report.mock.failed);
report.regressed=changes(report.mock.failed,report.local.failed);
console.log(JSON.stringify(report,null,2));
