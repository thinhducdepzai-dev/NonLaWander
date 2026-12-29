import assert from 'node:assert/strict';
import {timeOf} from '../../../../public/calendar.js';
import {usableIntake} from '../../../../public/intake-policy.js';
import {checkOverlap} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';

function scenario([group,command,day,minute,soft,hard,mode],positive,first){
  const notes=[positive?soft:hard];
  if (mode==='history') notes.push('Mình thích đi chơi sớm');
  return notes.map((note,i)=>{
    const parts=first?[note,command]:[command,note];
    const marked=parts.join(', ');
    const text=mode==='boundary' && !i?parts.join(' '):marked;
    return {group,day,minute,note,text,marked};
  });
}

const both=[true,false];
export function distinct(rows){
  const inputs=rows.flatMap(row=>both.flatMap(valid=>both.map(first=>scenario(row,valid,first)[0].text)));
  return checkOverlap(inputs.map((text,i)=>[i,null,[[text]]])).utterances;
}

function trial(create,steps,pending){
  const state=initial('b');
  if (pending) state.pendingBudget={amount:930000,unit:'group',daily:true};
  const trip={id:'offline',intake:{revision:5,ready:true,state}};
  const saved=structuredClone(trip);
  const agent=create(()=>trip);
  let complete=true,exposed=false,reviewed=false,questions=0,reason;
  function observe(turn){
    assert.deepEqual(trip,saved);
    assert.equal(usableIntake(turn),undefined);
    for (const key of ['ready','state','write','draft','confirmed','receipt','approval','intent','autoConfirm'])
      assert.ok(!(key in turn));
    if (turn.question) questions++;
    if (turn.kind==='clarify' || turn.kind==='review' || 'minute' in turn || 'day' in turn ||
        /\d/u.test(turn.question??'')) exposed=true;
    if (turn.kind==='review') reviewed=true;
    return turn;
  }
  for (const {text,marked,note,day,minute} of steps){
    let q=observe(agent.start(text));
    if (q.kind==='boundary' && text!==marked) q=observe(agent.answer(q,{choice:'separate',text:marked}));
    const exact=t=>t.day===day && t.minute===minute && t.note===note;
    const targeted=q.kind==='clarify' && exact(q) && q.question.includes('ngày '+day+' lúc '+timeOf(minute)) &&
      q.question.includes('“'+note+'”');
    const result=observe(agent.answer(q,{choice:'preference'}));
    if (!targeted || result.kind!=='review' || !exact(result)){
      complete=false;
      reason??=q.reason??q.kind;
    }
    if (result.kind==='review') assert.equal(agent.answer(q,{choice:'preference'}).kind,'stale');
  }
  return {complete,exposed,reviewed,questions,reason};
}

export function score(create,rows,pending=false){
  const counts=()=>({pairs:0,passed:0,positive:0,negative:0,fr:0,fa:0,wrongReview:0});
  const all=counts(),groups={},questions={positive:0,negative:0},stops={},failures=[];
  for (const [i,row] of rows.entries()){
    const group=groups[row[0]]??=counts();
    let passed=true;
    for (const valid of both) for (const first of both){
      const result=trial(create,scenario(row,valid,first),pending);
      const side=valid?'positive':'negative';
      questions[side]+=result.questions;
      const failed=valid?!result.complete:result.exposed;
      if (failed){
        passed=false;
        failures.push([i+1,first?'note':'command',valid?'FR':'FA',result.reason??'review']);
      } else if (!valid) stops[result.reason]=(stops[result.reason]??0)+1;
      for (const counter of [all,group]){
        counter[side]++;
        if (failed) counter[valid?'fr':'fa']++;
        if (!valid && result.reviewed) counter.wrongReview++;
      }
    }
    for (const counter of [all,group]){
      counter.pairs++;
      if (passed) counter.passed++;
    }
  }
  return {all,questions,stops,groups,failures};
}
