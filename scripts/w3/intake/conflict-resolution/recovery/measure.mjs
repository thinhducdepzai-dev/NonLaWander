import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkOverlap,digest,runtime} from '../../../holdout/lock.mjs';
import {coordinator} from '../revision/dialogue.mjs';
import {interrupt,preference,safe} from '../revision/race.mjs';
import {initial} from '../../multiturn/score.mjs';
import {propose} from '../evidence.mjs';
import {whole} from '../boundary/verify.mjs';
import {scope,boundary} from './scope.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
assert.equal(process.argv.length,2);
assert.equal(runtime(),read('../../contribution/runtime.sha256').trim());
for (const file of ['design','recovery','candidate','transfer']){
  for (const line of read(file+'.sha256').trim().split('\n')){
    const [hash,path]=line.split('  ');
    assert.equal(digest(read(path)),hash,path);
  }
}
const both=[true,false];
const rows=JSON.parse(read('transfer.json'));
assert.equal(rows.length,22);
for (const [group,count] of [['question',7],['prohibition',4]])
  assert.ok(rows.filter(row=>row[0]===group).length>=count);
function sentence([,command,,,note,side,other],positive,reverse){
  assert.ok(['command','note'].includes(side));
  const parts=[!positive && side==='command'?other:command,!positive && side==='note'?other:note];
  return (reverse?parts.toReversed():parts).join(', ');
}
const all=rows.flatMap(row=>both.flatMap(p=>both.map(r=>sentence(row,p,r))));
assert.equal(checkOverlap(all.map((text,i)=>[i,null,[[text]]])).utterances,88);

function observe(check,text,pending,cross,reverse){
  if (cross){
    const {next,result}=interrupt(check,pending,reverse,true,text);
    return [next,result];
  }
  const state=initial('b');
  if (pending) state.pendingBudget={amount:450000,unit:'person'};
  const trip={id:'a',intake:{state,revision:1,ready:true}};
  const original=structuredClone(trip);
  const lab=coordinator(check);
  const a=lab.connect(()=>trip);
  const q=safe(a.start(text));
  const answer=safe(a.answer(q,preference));
  assert.equal(a.answer(q,preference).kind,'stale');
  assert.equal(lab.gate(trip),false);
  assert.deepEqual(trip,original);
  return [q,answer];
}

function measure(data,check){
  const result={behavior:0,strict:0,labels:0,fa:0,fr:0,wrong:0,reasons:{},misses:[]};
  for (const [i,row] of data.entries()){
    const [group,,day,minute,note]=row;
    let behavior=true,labels=true;
    for (const positive of both) for (const reverse of both){
      const text=sentence(row,positive,reverse);
      const turns=observe(check,text,false,false,reverse);
      for (const [pending,cross] of [[true,false],[true,true],[false,true]])
        assert.deepEqual(observe(check,text,pending,cross,reverse),turns);
      const [q,r]=turns;
      const exact=t=>t.day===day && t.minute===minute && t.note===note;
      const exposed=turns.filter(t=>['clarify','review'].includes(t.kind) || 'day' in t ||
        'minute' in t || /\d/u.test(t.question??''));
      const reason=q.reason??q.kind;
      if (positive && exposed.some(t=>!exact(t))) result.wrong++;
      const success=positive?q.kind==='clarify' && r.kind==='review' && turns.every(exact):!exposed.length;
      if (!success){
        behavior=false;
        result[positive?'fr':'fa']++;
      }
      if (!positive){
        const matrix=result.reasons[group]??={};
        matrix[reason]=(matrix[reason]??0)+1;
        if (reason!==group) labels=false;
      }
      if (!success || !positive && reason!==group)
        result.misses.push([i+1,reverse?'reverse':'forward',positive?'review':group,reason]);
    }
    if (behavior) result.behavior++;
    if (behavior && (labels || !['question','prohibition'].includes(group))) result.strict++;
    if (behavior && labels) result.labels++;
  }
  return result;
}

const prior=JSON.parse(read('../boundary/transfer.json'));
const baseline=measure(prior,boundary);
assert.deepEqual([baseline.behavior,baseline.strict,baseline.labels],[21,19,16]);
const regression=measure(prior,scope);
const previous=measure(rows,whole);
const frozen=measure(rows,boundary);
const local=measure(rows,(text,state)=>scope(text,state));
const mock=measure(rows,scope);
assert.deepEqual(local,mock);
const incomplete=measure(rows,(text,state)=>scope(text,state,propose(text).slice(0,1)));
const gate=local.strict>=20 && local.fr<previous.fr && !local.fa && !local.wrong &&
  !local.reasons.prohibition.question &&
  (local.reasons.question.question??0)>(previous.reasons.question.question??0) &&
  !regression.fa && !regression.wrong && !incomplete.fa && !incomplete.behavior;
console.log(JSON.stringify({baseline,regression,previous,frozen,local,mock,incomplete,gate},null,2));
if (!gate) process.exitCode=1;
