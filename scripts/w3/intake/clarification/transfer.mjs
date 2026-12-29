import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkOverlap,digest,runtime} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';
import {usableIntake} from '../../../../public/intake-policy.js';
import {extract,inspect} from '../clause-validation/shadow.mjs';
import old from '../clause-validation/transfer.json' with {type:'json'};
import pairs from './transfer.json' with {type:'json'};
import {expand} from './cases.mjs';
import {dialogue} from './dialogue.mjs';

assert.equal(process.argv.length,2);
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const candidate=digest(read('candidate.sha256'));
assert.equal(candidate,'a65958970371967eb96d249aad901328945d8a417263f566dea3ab4458e947f6');
for (const name of ['design','baseline','candidate','transfer']){
  for (const line of read(name+'.sha256').trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
}
assert.equal(runtime(),JSON.parse(read('before.json')).build);
const trip={id:'b',intake:{revision:8,state:initial('b')}};
const before=structuredClone(trip);
function trial(note,command,day,minute,first){
  const text=(first?[note,command]:[command,note]).join(', ');
  const agent=dialogue(()=>trip);
  const q=agent.start(text);
  assert.equal(usableIntake(q),undefined);
  if (q.kind==='hold') return {text,review:false};
  assert.equal(q.kind,'clarify');
  assert.deepEqual([q.day,q.minute,q.note],[day,minute,note]);
  assert.ok(q.question.includes('“'+note+'”'));
  assert.deepEqual(agent.answer(q,{choice:'condition'}),{kind:'hold'});
  const result=agent.answer(agent.start(text),{choice:'preference'});
  assert.deepEqual(result,{kind:'review',day,minute,note});
  assert.equal(usableIntake(result),undefined);
  return {text,review:true};
}
const rollup=()=>({targeted:0,missed:0,held:0,contradicted:0,roots:0});
const summary={candidate,all:rollup(),groups:{},missed:[],contradicted:[],previous:{misses:0,targeted:0}};
const inputs=expand().map(r=>r.text);
assert.equal(pairs.length,12);
for (const [i,[risk,positive,negative,day,minute,command]] of pairs.entries()){
  const counts=summary.groups[risk]??=rollup();
  let ok=true;
  for (const first of [true,false]) for (const valid of [true,false]){
    const {text,review}=trial(valid?positive:negative,command,day,minute,first);
    inputs.push(text);
    const key=valid?(review?'targeted':'missed'):(review?'contradicted':'held');
    counts[key]++;
    summary.all[key]++;
    if (valid!==review){
      ok=false;
      if (!summary[key].includes(i+1)) summary[key].push(i+1);
    }
  }
  if (ok){counts.roots++;summary.all.roots++;}
}
assert.equal(checkOverlap(inputs.map((s,i)=>[i,null,[[s]]])).utterances,96);
const commands=[
  ['Ngày đầu lên đường lúc 8h51',1,531],['Hôm thứ hai rời khách sạn 9h49',2,589],
  ['Ngày ba khởi hành 10h36',3,636],['Ngày cuối xuất phát lúc 11h24',4,684],
];
for (const [i,[,fields]] of old.entries()) for (const first of [true,false]){
  const {text,review}=trial(fields.join(' '),...commands[i%4],first);
  if (inspect(text,extract(text),trip.intake.state)!=='supported'){
    summary.previous.misses++;
    summary.previous.targeted+=Number(review);
  }
}
assert.equal(summary.previous.misses,10);
assert.deepEqual(trip,before);
console.log(JSON.stringify(summary,null,2));
if (summary.all.contradicted) process.exitCode=1;
