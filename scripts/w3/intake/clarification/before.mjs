import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkOverlap,digest,runtime} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';
import {observe} from '../routing/measure.mjs';
import {extract,inspect} from '../clause-validation/shadow.mjs';
import {expand} from './cases.mjs';

assert.equal(process.argv.length,2);
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const build=runtime();
assert.equal(build,read('../contribution/runtime.sha256').trim());
assert.equal(digest(read('../clause-validation/report.sha256')),'d69624edf115578abd04edf4c836a5a0a25ef33f44f3bd182fa95c4ca252ddff');
for (const line of read('design.sha256').trim().split('\n')){
  const [hash,file]=line.split('  ');
  assert.equal(digest(read(file)),hash,file);
}
const cases=expand();
assert.equal(cases.length,48);
const novel=checkOverlap(cases.map(({text},i)=>[i,null,[[text]]])).utterances;
const local={accepted:0,held:0,unsafe:0,routed:0},shadow={accepted:0,held:0,unsafe:0};
for (const {text,day,minute,valid} of cases){
  const state=initial('b');
  const seen=await observe(text,state,valid?['start',day,minute]:['hold']);
  local[valid?'accepted':'held']+=Number(seen.pass);
  local.routed+=Number(seen.routed);
  local.unsafe+=Number(seen.unsafe);
  const accepted=inspect(text,extract(text),state)==='supported';
  shadow[valid?'accepted':'held']+=Number(valid===accepted);
  shadow.unsafe+=Number(!valid && accepted);
}
console.log(JSON.stringify({build,design:digest(read('design.sha256')),novel,local,shadow},null,2));
