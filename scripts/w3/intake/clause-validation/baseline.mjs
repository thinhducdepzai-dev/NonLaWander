import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,runtime,checkOverlap} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';
import {observe} from '../routing/measure.mjs';
import {cases} from './cases.mjs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
assert.equal(process.argv.length,2);
const build=runtime();
assert.equal(build,read('../contribution/runtime.sha256').trim());
assert.equal(digest(read('../contribution/report.sha256')),'f6e93ab243513bbd1ea0680c100880213faeca6fcd2e6fc8611811fa3012a107');
for(const row of read('design.sha256').trim().split('\n')){
  const [hash,file]=row.split('  ');
  assert.equal(digest(read(file)),hash,file);
}
assert.equal(cases.length,80);
const novel=checkOverlap(cases.map(({text},i)=>[i,null,[[text]]])).utterances;
const summary={build,design:digest(read('design.sha256')),novel,accepted:0,held:0,unsafe:0,calls:0,pairs:0,roots:0,misses:[]};
const counts=new Map();
for(const [i,row] of cases.entries()){
  const {id,allow,text,day,minute}=row;
  const r=await observe(text,initial('b'),allow?['start',day,minute]:['hold']);
  summary.calls+=Number(r.routed);
  summary.unsafe+=Number(r.unsafe);
  if (r.pass) {
    summary[allow?'accepted':'held']++;
    counts.set(id,(counts.get(id)??0)+1);
    if (!allow && !summary.misses.includes(i-1)) summary.pairs++;
  } else summary.misses.push(i);
}
summary.roots=[...counts.values()].filter(n=>n===4).length;
console.log(JSON.stringify(summary,null,2));
