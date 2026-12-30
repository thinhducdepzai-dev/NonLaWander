import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkOverlap,digest,runtime} from '../../../holdout/lock.mjs';
import {conversation,measure} from './evaluate.mjs';
import {samples} from '../roles/evaluate.mjs';
import history from '../roles/transfer.json' with {type:'json'};
import {samples as carrySamples} from '../carry/evaluate.mjs';
import carry from '../carry/transfer.json' with {type:'json'};
import {assess} from './intent.mjs';
import {assess as previous} from '../carry/policy.mjs';
import {initial} from '../../multiturn/score.mjs';

const mode=process.argv[2];
assert.ok(['contrast','transfer'].includes(mode) && process.argv.length===3);
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
assert.equal(runtime(),read('../../contribution/runtime.sha256').trim());
for (const lock of mode==='contrast'?['design']:['design','candidate','transfer']){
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
function oldCancellation(candidate){
  const negative=samples(history).filter(s=>s.negative && s.group==='cancellation');
  assert.equal(negative.length,2);
  return negative.filter(s=>[false,true].every(p=>{
    const f=conversation(candidate,p);
    const result=f.send(s.text);
    assert.ok(!result.point);
    return result.phase==='dismissed' && f.review();
  })).length;
}
const archive=carrySamples(carry);
for (const {text} of archive){
  const state=initial('b');
  const {scope,...decision}=assess(text,state);
  assert.deepEqual(decision,previous(text,state));
}
const regression={unchangedCarry:archive.length,before:oldCancellation(false),after:oldCancellation(true)};
const before=measure(rows,false);
const after=measure(rows,true);
const gate=after.groups>=9 && after.immediate>=18 && after.recovered===50 &&
  after.unsafe.length===0 && regression.after===2 && regression.before===0;
console.log(JSON.stringify({mode,regression,before,after,gate},null,2));
if (!gate) process.exitCode=1;
