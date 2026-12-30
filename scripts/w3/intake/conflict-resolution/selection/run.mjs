import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkOverlap,digest,runtime} from '../../../holdout/lock.mjs';
import {measure,session} from './evaluate.mjs';
import {assess} from './intent.mjs';
import {assess as previous} from '../cancellation/intent.mjs';
import {samples} from '../roles/evaluate.mjs';
import history from '../roles/transfer.json' with {type:'json'};
import {samples as carrySamples} from '../carry/evaluate.mjs';
import carry from '../carry/transfer.json' with {type:'json'};
import {initial} from '../../multiturn/score.mjs';

const mode=process.argv[2];
assert.ok(['contrast','transfer'].includes(mode) && process.argv.length===3);
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
assert.equal(runtime(),read('../../contribution/runtime.sha256').trim());
for (const lock of ['design','candidate',...(mode==='transfer'?['transfer']:[])]){
  for (const line of read(lock+'.sha256').trim().split('\n')){
    const [hash,path]=line.split('  ');
    assert.equal(digest(read(path)),hash,path);
  }
}
const rows=JSON.parse(read(mode+'.json'));
assert.equal(rows.length,10);
for (const row of rows) assert.ok(row.length===9 && row.every(s=>typeof s==='string' && s.trim()));
const inputs=rows.map(([a,b,c,x,y,h,r],i)=>[i,null,[[a+', '+h],[r+' '+x+', '+a]]]);
assert.equal(checkOverlap(inputs).utterances,20);
const archive=carrySamples(carry);
for (const {text} of archive) assert.deepEqual(assess(text,initial('b')),previous(text,initial('b')));
const cancellations=samples(history).filter(s=>s.negative && s.group==='cancellation');
assert.equal(cancellations.length,2);
for (const {text} of cancellations) for (const pending of [true,false]){
  const f=session(assess,pending);
  assert.equal(f.send(text).phase,'dismissed');
  assert.ok(f.review());
}
const regression={carry:archive.length,cancellations:cancellations.length};
const baseline=measure(rows,'baseline');
const direct=measure(rows,'direct');
const guided=measure(rows,'guided');
const passes=arm=>arm.groups>=9 && arm.immediate>=18 && arm.completed>=72 &&
  arm.recovered===60 && !arm.unsafe.length;
const gate=passes(direct) && !guided.unsafe.length;
console.log(JSON.stringify({mode,regression,baseline,direct,guided,guidedPass:passes(guided),gate},null,2));
if (!gate) process.exitCode=1;
