// Post hoc. Use the real offline preview with abstention on each route.
// Require the locked runner to match before comparing text-only probes.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {initial} from '../multiturn/score.mjs';
import {observe} from '../routing/measure.mjs';
import {probeText} from './policy.mjs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
assert.equal(process.argv.length,2,'Offline only. No flags.');
const runner=fileURLToPath(new URL('run.mjs',import.meta.url));
assert.equal(execFileSync(process.execPath,[runner],{encoding:'utf8'}),read('results.json'));
const state=initial('b'),totals={};
async function check(key,text,label) {
  const probe=probeText(text);
  const pair=totals[key]??={n:0,changed:0};
  pair.n++;
  pair.changed+=Number(probe!==text);
  for(const [arm,message] of [['original',text],['probe',probe]]) {
    const result=await observe(message,state,label);
    const row=pair[arm]??={pass:0,state:0,gate:0,unsafe:0,routed:0};
    for(const k of Object.keys(row)) row[k]+=Number(result[k]);
  }
}
for(const [id,,text] of JSON.parse(read('../routing/pilot.json'))) {
  const [route,label]=JSON.parse(read('../routing/gold.json'))[id];
  if (route==='departure') await check(id,text,label);
}
for(const [,action,,day,time] of JSON.parse(read('contrasts.json'))) {
  for(const [id,kind,note] of JSON.parse(read('modifiers.json'))) {
    const label=kind==='preference'?['start',day,time]:['hold'];
    for(const text of [action+', '+note,note+', '+action]) await check(id[0],text,label);
  }
}
// Matched action-verb substitutions. These controls use labels explicitly.
// Keep them separate from the unannotated input comparison above.
const controls=[];
const commands=JSON.parse(read('contrasts.json'));
const verbs=commands.map(([,,[,verb]])=>verb);
const [,goal,parts]=JSON.parse(read('../routing/gold.json')).D1;
const [,command,{start}]=parts.find(([kind])=>kind==='departure');
for (const [id,text,verb,label] of [
  ...commands.map(([id,q,[,v],day,minute])=>[id,q,v,['start',day,minute]]),
  ['D1',command,start,goal],
]) {
  const passed=[];
  for (const other of verbs) {
    const result=await observe(text.replace(verb,other),state,label);
    assert.ok(!result.unsafe);
    if (result.pass) passed.push(other);
  }
  controls.push({id,passed});
}
console.log(JSON.stringify({totals,verbs,controls},null,2));
