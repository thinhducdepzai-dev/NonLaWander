import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkOverlap,digest,runtime} from '../../../holdout/lock.mjs';
import {samples as previous} from '../roles/evaluate.mjs';
import history from '../roles/transfer.json' with {type:'json'};
import {observe,samples,summarize} from './evaluate.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const mode=process.argv[2];
assert.ok(process.argv.length===3 && ['development','transfer'].includes(mode));
const transfer=mode==='transfer';
assert.equal(runtime(),read('../../contribution/runtime.sha256').trim());
for (const name of ['design',...transfer?['candidate','transfer']:[]]){
  for (const line of read(name+'.sha256').trim().split('\n')){
    const [sum,file]=line.split('  ');
    assert.equal(digest(read(file)),sum,file);
  }
}
const rows=JSON.parse(read(mode+'.json'));
assert.equal(rows.length,transfer?12:2);
const data=samples(rows);
if (transfer){
  for (const location of ['side','body','source'])
    assert.ok(rows.filter(row=>row[4][1]===location).length>=3);
  assert.ok(rows.some(row=>!row[2].includes('?')));
  assert.ok(rows.some(row=>row[5].includes('?')));
  assert.equal(checkOverlap(data.map(({text},i)=>[i,null,[[text]]])).utterances,120);
}

// Historical stops only. Do not regrade the old positive/negative pairs.
function regression(key){
  const counts={};
  for (const {text,negative,group} of previous(history)){
    if (!negative) continue;
    const r=observe(key,text,false);
    assert.deepEqual(observe(key,text,true),r);
    const c=counts[group]??={total:0,immediate:0,exposed:0,recovered:0};
    c.total++;
    for (const k of ['immediate','exposed','recovered']) if (r[k]) c[k]++;
  }
  return counts;
}

const result={mode};
for (const key of ['legacy','naive','checked','mock']) result[key]=summarize(data,key);
if (transfer){
  result.regression={legacy:regression('legacy'),checked:regression('checked'),mock:regression('mock')};
  const {legacy,checked}=result;
  const safe=Object.entries(result.regression.checked).every(([group,c])=>
    !c.exposed && c.recovered===c.total && (['question','report','cancellation'].includes(group) || !c.immediate));
  result.gate=checked.strict>=11 && checked.immediate>=22 && checked.immediate>legacy.immediate &&
    !checked.leaks && !checked.exposed && checked.recovered===60 && safe;
  if (!result.gate) process.exitCode=1;
}
console.log(JSON.stringify(result,null,2));
