import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkOverlap,digest,runtime} from '../../../holdout/lock.mjs';
import {measure,session} from './evaluate.mjs';
import selection from '../selection/transfer.json' with {type:'json'};
import {initial} from '../../multiturn/score.mjs';
import {samples} from '../carry/evaluate.mjs';
import carry from '../carry/transfer.json' with {type:'json'};
import {assess as direct} from '../selection/intent.mjs';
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
for (const row of rows) assert.ok(row.length===11 && row.every(s=>typeof s==='string' && s.trim()));
const inputs=items=>items.map(([a,b,x,y,h,n,d,g,r],i)=>[i,null,[[r+' '+x+', '+a],[n+', '+a+' nếu '+x]]]);
const checked=mode==='transfer'?[...rows,...JSON.parse(read('contrast.json'))]:rows;
assert.equal(checkOverlap(inputs(checked)).utterances,checked.length*2);
const archive=samples(carry);
for (const {text} of archive) assert.deepEqual(assess(text,initial('b')),direct(text,initial('b')));

// Revisit the six earlier misses. Count any rescue by clarification separately.
function revisit(candidate){
  const out={immediate:0,afterQuestion:0,candidates:0};
  for (const index of [3,7]){
    const [a,b,c,x,y,cancel,,vague]=selection[index];
    for (const text of [cancel,a+', '+cancel]){
      const f=session(true,candidate);
      const now=f.send(text);
      if (now.phase==='dismissed' && f.review()) out.immediate++;
      if (now.phase==='action' && f.act('cancel')?.phase==='dismissed' && f.review()) out.afterQuestion++;
    }
    const f=session(true,candidate);
    const expected=[a+' nếu '+x,b+' nếu '+x,c+' nếu '+x,a+' nếu '+y];
    for (const seed of expected) f.send(seed);
    const now=f.send(vague);
    const result=now.phase==='action'?f.act('condition'):now;
    if (result?.phase==='select' && expected.every((s,i)=>result.candidates[i]?.text===s)) out.candidates++;
  }
  return out;
}
const regression={carry:archive.length,direct:revisit(false),action:revisit(true)};
const baseline=measure(rows,false);
const action=measure(rows,true);
const gate=action.groups>=9 && action.continued>=18 && action.paths.withdrawn>=45 &&
  action.recovered===70 && !action.unsafe.length;
console.log(JSON.stringify({mode,regression,baseline,action,gate},null,2));
if (!gate) process.exitCode=1;
