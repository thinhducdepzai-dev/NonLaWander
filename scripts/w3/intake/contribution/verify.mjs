// Reproduce the paired results and reconcile them with the two-width
// browser summaries. Release thresholds are separate from reproducibility.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';

const [arm,...flags]=process.argv.slice(2);
assert.ok(!flags.length && ['local','mock'].includes(arm));
const cwd=new URL('.',import.meta.url);
const read=file=>readFileSync(new URL(file,cwd),'utf8');
const json=file=>JSON.parse(read(file));
const build=runtime();
assert.equal(read('runtime.sha256').trim(),build);
for (const name of ['baseline.sha256','report.sha256']){
  for (const line of read(name).trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
}
const after=json('results.json'),before=json('before.json');
assert.equal(before.build,read('../shared/runtime.sha256').trim());
assert.equal(before.design,after.design);
assert.equal(after.build,build);
for (const [runner,report] of [['measure.mjs','results.json'],['../shared/check.mjs','contrasts.json']]){
  assert.equal(execFileSync(process.execPath,[runner],{cwd,encoding:'utf8'}),read(report));
}
assert.deepEqual(json('contrasts.json').failures,[]);
for(const name of ['regression','recovery','safety']){
  const old=json('../shared/'+name+'.json'),now=json(name+'.json');
  assert.equal(now.build,build);
  assert.equal(now.lock,old.lock);
  const row=now[arm],summary=after.suites[name][arm];
  const [passed,total]=row.journeys;
  assert.equal(old[arm].journeys[1],total);
  assert.equal(summary.passed,passed);
  assert.equal(summary.turns,row.turns[0]);
  assert.equal(row.calls,arm==='mock'?summary.calls:0);
  for(const metric of ['missing','missingEnd','wrongChange','opened','writes','transferFailed'])
    assert.deepEqual(row[metric],[],name+' '+metric);
  if(name==='safety') assert.deepEqual(row.staleErrors,[]);
  if(name!=='regression') assert.deepEqual(row.badTransfer,[]);
  const lost=old[arm].passedJourneys.filter(id=>!row.passedJourneys.includes(id));
  assert.deepEqual(lost,[],name+' regression');
  const pass=passed>=Math.ceil(0.9*total) && (name!=='recovery'||row.pairs[0]>=18);
  if(name!=='regression') assert.equal(pass,row.gate);
  console.log(name,arm,passed+'/'+total,pass?'PASS':'FAIL');
  if(!pass) process.exitCode=1;
}
