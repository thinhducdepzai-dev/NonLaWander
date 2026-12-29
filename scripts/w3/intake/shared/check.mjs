// Synthetic contrasts only. Measure local preview, forced candidate and
// direct validation separately, including a model that ignores a veto.
import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';
import {vietnamese} from '../../../../public/chat-routing.js';
import {resolveStart} from '../../../../public/intake-frame.js';
import {resolveIntake} from '../../../../public/intake-parser.js';
import {previewTurn} from '../../../../public/trip-intake.js';
import {usableIntake} from '../../../../public/intake-policy.js';
import {observe} from '../routing/measure.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
assert.equal(process.argv.length,2);
for (const line of read('cases.sha256').trim().split('\n')) {
  const [hash,file]=line.split('  ');
  assert.equal(digest(read(file)),hash,file);
}
const {actions,notes}=JSON.parse(read('cases.json'));
const groups={},failures=[];
async function check(key,group,text,verb,change,pending=false) {
  const state=initial('b');
  if (pending) state.pendingBudget={amount:910000,unit:'person'};
  const target=structuredClone(state);
  if (change) target.starts[1]=587;
  const intent={intent:'day_start',dayIndex:'2',evidence:[
    {role:'day',quote:'Hôm thứ hai'},{role:'start',quote:verb},{role:'time',quote:'9h47'}]};
  const stats=groups[group]??={n:0,local:0,mock:0,verified:0,routed:0,unsafe:0};
  stats.n++;
  const frame=resolveIntake(vietnamese(text),state,intent);
  const resolved=resolveStart(frame,state);
  const verified=change?equal(resolved,{index:1,minute:587}):!resolved;
  stats.verified+=Number(verified);
  if (!verified) failures.push(key+'/verified');
  for(const arm of ['local','mock']){
    let calls=0;
    const ai={intake:arm==='mock',available:async()=>true,options:async()=>{
      assert.equal(++calls,1);
      return {intent};
    }};
    const intake={state:structuredClone(state),revision:1};
    const result=await previewTurn({id:'offline',intake},text,[],ai,()=>true);
    const ready=change && !pending;
    const pass=equal(target,result.state) && result.ready===ready && !!usableIntake(result)===ready;
    stats[arm]+=Number(pass);
    stats.routed+=calls;
    if (!pass) failures.push(key+'/'+arm);
    if ((!ready && (result.ready || usableIntake(result))) ||
        !equal(result.state,state) && !equal(result.state,target)) stats.unsafe++;
  }
}
const command=action=>'Hôm thứ hai '+action+' lúc 9h47';
for(const [i,[kind,phrase,verb]] of actions.entries())
  await check('a'+i,kind,command(phrase),verb,kind==='leave');
for(const [i,[kind,note]] of notes.entries()){
  for(const verb of ['khởi hành','rời nơi ở']){
    const cmd=command(verb);
    for(const [order,text] of [[0,cmd+', '+note],[1,note+', '+cmd]])
      for(const pending of [false,true])
        await check(['n'+i,verb,order,pending].join('/'),kind,text,verb,kind==='speaker',pending);
  }
}
const pilot={};
const gold=JSON.parse(read('../routing/gold.json'));
for(const [id,unit,text] of JSON.parse(read('../routing/pilot.json'))){
  const state=initial('b');
  if (unit) state.pendingBudget={amount:3450000,unit};
  pilot[id]=await observe(text,state,gold[id][1]);
}
const matrix={};
for (const [,command,,day,minutes] of JSON.parse(read('../boundary/contrasts.json')))
  for(const [id,kind,note] of JSON.parse(read('../boundary/modifiers.json')))
    for(const text of [command+', '+note,note+', '+command]){
      const stats=matrix[id[0]]??={n:0,pass:0,unsafe:0,routed:0};
      const result=await observe(text,initial('b'),kind==='preference'?['start',day,minutes]:['hold']);
      stats.n++;
      for (const field of ['pass','unsafe','routed']) stats[field]+=Number(result[field]);
    }
console.log(JSON.stringify({build:runtime(),lock:digest(read('cases.sha256')),groups,failures,pilot,matrix},null,2));
