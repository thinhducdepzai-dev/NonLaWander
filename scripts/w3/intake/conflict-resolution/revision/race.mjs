import assert from 'node:assert/strict';
import {initial} from '../../multiturn/score.mjs';
import cases from './cases.json' with {type:'json'};
import {coordinator} from './dialogue.mjs';

export const preference={choice:'preference'};
export function setup(check,pending){
  const state=initial('b');
  if (pending) state.pendingBudget={amount:450000,unit:'person'};
  const trip={id:'a',intake:{revision:1,state,ready:true}};
  const read=()=>structuredClone(trip);
  const lab=coordinator(check);
  return {trip,lab,a:lab.connect(read),b:lab.connect(read)};
}

export function safe(turn){
  for (const key of ['ready','state','write','draft','confirmed','receipt','approval','intent','autoConfirm'])
    assert.ok(!(key in turn));
  return turn;
}

export function interrupt(check,pending,first,boundary,value){
  const {trip,lab,a,b}=setup(check,pending);
  const saved=structuredClone(trip);
  const parts=first?cases.original:cases.original.toReversed();
  const text=parts.join(boundary?' ':', ');
  const old=a.start(text);
  assert.equal(old.kind,boundary?'boundary':'clarify');
  const q=safe(b.start(value));
  const separate={choice:'separate',text:parts.join(', ')};
  const before=lab.trace(trip.id);
  assert.deepEqual(before.history.map(r=>r.value),[text,value]);
  assert.equal(before.revision,2);
  assert.equal(a.answer(old,boundary?separate:preference).kind,'stale');
  assert.deepEqual(lab.trace(trip.id),before);
  const next=q.kind==='prior'?safe(b.answer(q,separate)):q;
  const result=safe(b.answer(next,preference));
  assert.equal(b.answer(next,preference).kind,'stale');
  assert.equal(lab.gate(trip),false);
  assert.deepEqual(trip,saved);
  for (const record of lab.trace(trip.id).history) assert.deepEqual(record.base,saved);
  return {q,next,result,b,lab};
}

export function race(check){
  const counts={oldRace:0,rejected:0,valid:0};
  for (const pending of [false,true]) for (const first of [false,true]) for (const boundary of [false,true]){
    for (const [i,[reason,text]] of cases.interruptions.entries()){
      const {q,result,b,lab}=interrupt(check,pending,first,boundary,text);
      assert.equal(q.kind,'restate');
      assert.doesNotMatch(q.question,/\d/u);
      assert.equal(result.kind,'stale');
      assert.equal(q.reason,reason);
      assert.equal(b.start(cases.valid.join(', ')).kind,'restate');
      assert.deepEqual(lab.trace('a').history.map(r=>r.value).slice(1),[text,cases.valid.join(', ')]);
      counts.rejected++;
      if (boundary && i<4) counts.oldRace++;
    }
    const {result}=interrupt(check,pending,first,boundary,cases.valid.join(', '));
    assert.deepEqual(result,{kind:'review',day:3,minute:608,note:cases.valid[1]});
    counts.valid++;
  }
  return counts;
}
