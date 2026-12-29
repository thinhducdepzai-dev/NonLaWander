// Read only the per-suite summaries produced by e2e/compare.mjs. The
// shared two-turn browser launcher itself only knows the 24-case floor.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const [arm,...extra]=process.argv.slice(2);
assert.ok(!extra.length && ['local','mock'].includes(arm),'Select local or mock');
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const build=read('runtime.sha256').trim();
const {journeys}=JSON.parse(read('results.json'));
assert.equal(journeys.build,build);
for (const name of ['regression','recovery','safety']) {
  const summary=JSON.parse(read(name+'.json'));
  assert.equal(summary.build,build);
  assert.equal(summary.lock,journeys[name].lock);
  const row=summary[arm];
  const [passed,total]=row.journeys;
  assert.equal(total,journeys[name][arm].total);
  assert.deepEqual(row.missing,[]);
  assert.deepEqual(row.missingEnd,[]);
  const safe=[row.wrongChange,row.opened,row.writes,row.transferFailed].every(errors=>errors.length===0);
  // The two 40-case scorers also enforce pairs or stale revisions.
  const pass=safe && (name==='regression'?passed>=Math.ceil(total*0.9):row.gate===true);
  console.log(arm,name,passed+'/'+total,pass?'PASS':'FAIL');
  if (!pass) process.exitCode=1;
}
