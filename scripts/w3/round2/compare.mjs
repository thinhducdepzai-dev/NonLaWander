import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summarize } from '../journeys/score.mjs';
import { verify } from './lock.mjs';
import { report } from './score.mjs';

const {cases,lock}=verify();
const [desktop,mobile]=process.argv.slice(2).map(file=>JSON.parse(readFileSync(file,'utf8')));
assert.equal(desktop.size,'1440');
assert.equal(mobile.size,'390');
assert.equal(desktop.lock,lock);
assert.equal(mobile.lock,lock);
assert.equal(desktop.build,mobile.build);
assert.deepEqual(desktop.rows,mobile.rows);
const {rows}=desktop;
const result=report(cases,rows);
assert.deepEqual(result.missing,[],'Incomplete run');
const {measures,failures}=summarize(rows);
const coverage={};
for (const [flag,check] of [['write','undo'],['invalidate','blocked']]) {
  const planned=cases.flatMap(([id,,steps])=>steps.flatMap(([,label],i)=>label[flag]?[id+'/'+(i+1)]:[]));
  const passed=rows.filter(r=>r.checks[check]).map(r=>r.id+'/'+r.step);
  coverage[flag]={planned,passed};
}
console.log(JSON.stringify({...result,turns:[rows.length-failures.length,rows.length],measures,coverage,failures}));
