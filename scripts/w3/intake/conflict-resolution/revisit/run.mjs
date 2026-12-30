import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkOverlap,digest,runtime} from '../../../holdout/lock.mjs';
import {measure} from './evaluate.mjs';
import history from '../action/transfer.json' with {type:'json'};
import {initial} from '../../multiturn/score.mjs';
import {samples} from '../carry/evaluate.mjs';
import carry from '../carry/transfer.json' with {type:'json'};
import {assess as direct} from '../action/intent.mjs';
import {assess} from './intent.mjs';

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
for (const row of rows) assert.ok(row.length===10 && row.every(s=>typeof s==='string' && s.trim()));
const inputs=items=>items.map(([a,b,x,y,h,d,g,v,t,r],i)=>[i,null,[[r+' '+x+', '+a],[h+', '+a]]]);
const checked=mode==='transfer'?[...rows,...JSON.parse(read('contrast.json'))]:rows;
assert.equal(checkOverlap(inputs(checked)).utterances,checked.length*2);
const archive=samples(carry);
for (const {text} of archive) assert.deepEqual(assess(text,initial('b')),direct(text,initial('b')));

// Old action misses were negative, reference and ambiguous in groups 3 and 7.
// Keep only those three buckets in the regression summary.
const old=history.filter((_,i)=>[2,6].includes(i)).map(([a,b,x,y,,h,d,g,r,v,t])=>[a,b,x,y,h,d,g,v,t,r]);
function earlier(arm){
  const {byKind}=measure(old,arm);
  return {negative:byKind.stop,reference:byKind.reference,ambiguous:byKind.ambiguous};
}
const regression={carry:archive.length,before:earlier('baseline'),after:earlier('manual')};
const baseline=measure(rows,'baseline');
const manual=measure(rows,'manual');
const mock=measure(rows,'mock');
const gate=manual.groups>=9 && manual.continued>=18 && manual.paths.withdrawn>=45 &&
  manual.recovered===70 && !manual.unsafe.length && !mock.unsafe.length &&
  !manual.paths.wrongHint && !mock.paths.wrongHint;
console.log(JSON.stringify({mode,regression,baseline,manual,mock,gate},null,2));
if (!gate) process.exitCode=1;
