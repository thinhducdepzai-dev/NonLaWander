import test from 'node:test';
import assert from 'node:assert/strict';
import {createTripStore} from '../public/trips.js';
import {usableIntake} from '../public/intake-policy.js';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {dialogue} from '../scripts/w3/intake/clarification/dialogue.mjs';
import {expand} from '../scripts/w3/intake/clarification/cases.mjs';
import {score} from '../scripts/w3/intake/clarification/score.mjs';

const fresh=()=>({id:'A',intake:{revision:1,state:initial('b')}});
const cases=expand(),{text,note,command}=cases[0];
const choice={choice:'preference'};

test('both orders, clock evidence, replies, pending amount and corrections',()=>{
  for (const pending of [true,false]){
    assert.deepEqual(score(cases,pending),{targeted:24,questions:32,completed:24,held:24,roots:12,failures:[]});
  }
  assert.throws(()=>score(cases.slice(1)),/incomplete/);
  assert.throws(()=>score(cases.concat(cases[0])),/duplicate/);
});

test('a boundary answer can separate the two clauses but cannot replace or drop words',()=>{
  const row=cases.find(c=>c.group==='boundary');
  const agent=dialogue(fresh);
  for(const marked of [row.text,row.marked.replace(row.note,'khác'),row.marked.replace('9h21','8h21'),
    row.marked+', thôi',row.command,row.marked.split(', ').reverse().join(', ')]){
    const question=agent.start(row.text);
    assert.equal(question.kind,'boundary');
    assert.deepEqual(agent.answer(question,{choice:'separate',text:marked}),{kind:'hold'});
    assert.equal(agent.answer(question,{choice:'separate',text:row.marked}).kind,'stale');
  }
  const q=agent.start(row.text.normalize('NFD'));
  assert.equal(agent.answer(q,{choice:'separate',text:row.marked.replace(', ',' ;  ')}).note,row.note);
});

test('only the current question accepts a choice once, with no approval or text payload',()=>{
  const agent=dialogue(fresh);
  const old=agent.start(text),current=agent.start(text);
  assert.equal(agent.answer(old,choice).kind,'stale');
  assert.equal(agent.answer(structuredClone(current),choice).kind,'stale');
  assert.ok(Object.isFrozen(current));
  assert.equal(agent.answer(current,choice).kind,'review');
  assert.equal(agent.answer(current,choice).kind,'stale');
  const left=agent.start(text);
  agent.clear();
  assert.equal(agent.answer(left,choice).kind,'stale');
  for (const event of [null,'preference',{...choice,write:true},{...choice,text:'không'},
    {...choice,minute:555},{choice:'correct',text:'9h21'},{choice:'correct',text:command+' nếu xe tới'},
    {choice:'correct',text:command+', '+command},{choice:'correct',text:command+' 700k'}]){
    const q=agent.start(text);
    assert.equal(agent.answer(q,event).kind,'hold');
    assert.equal(agent.answer(q,choice).kind,'stale');
  }
});

test('stale trip, framing, paused requests and conditions are never silently released',()=>{
  for (const field of ['reference','pendingDeparture','suspendedDeparture','departurePaused',
    'budgetPaused','budgetWait','needsQuote']){
    const trip=fresh(),agent=dialogue(()=>trip);
    const q=agent.start(text);
    trip.intake[field]=true;
    assert.equal(agent.answer(q,choice).kind,'stale');
    assert.equal(agent.start(text).kind,'hold');
  }
  for (const change of [t=>t.id='B',t=>t.intake.revision++,t=>t.intake.state.starts[3]++,
    t=>t.intake.state.people++,t=>t.intake.state.end--,t=>t.intake.state.start--,
    t=>t.intake.state.pendingBudget.amount++,t=>t.intake.state.pendingBudget.unit='person']){
    const trip=fresh(),agent=dialogue(()=>trip);
    trip.intake.state.pendingBudget={unit:'group',amount:300000,daily:true};
    const q=agent.start(text);
    assert.equal(q.kind,'clarify');
    change(trip);
    assert.equal(agent.answer(q,choice).kind,'stale');
  }
});

test('memory store re-read rejects other-tab edits or transfer even at unchanged intake revision',()=>{
  for (const transfer of [true,false]){
    const data=new Map();
    const store=()=>createTripStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
    const {id}=store().create(),other=store().create();
    const state=initial('b');
    store().saveIntake(id,0,{state,ready:true});
    const get=()=>store().get(id);
    const agent=dialogue(get);
    const before=get(),q=agent.start(text);
    assert.equal(q.kind,'clarify');
    assert.deepEqual(get(),before);
    if (transfer) assert.ok(store().setCalendarRange(id,state.start,state.end,1));
    else assert.ok(store().saveIntake(id,1,{state,ready:false}));
    const current=get();
    assert.equal(current.intake.revision,transfer?1:2);
    assert.equal(agent.answer(q,choice).kind,'stale');
    if (transfer) assert.equal(agent.start(text).kind,'hold');
    assert.deepEqual(get(),current);
    assert.deepEqual(store().get(other.id),other);
  }
});

test('clarification never changes a pending daily amount or makes it transferable',()=>{
  const data=new Map();
  const store=createTripStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
  const {id}=store.create();
  const state={...initial('b'),pendingBudget:{amount:900000,unit:'person',daily:true}};
  store.saveIntake(id,0,{state,ready:true});
  const before=store.get(id),agent=dialogue(()=>store.get(id));
  const result=agent.answer(agent.start(text),choice);
  assert.equal(result.kind,'review');
  assert.equal(usableIntake(result),undefined);
  assert.equal(store.setCalendarRange(id,state.start,state.end,1),null);
  assert.deepEqual(store.get(id),before);
});

test('invalid data and partial evidence produce no proposed clock',()=>{
  for (const state of [{people:0},{starts:[480]},{start:NaN},{pendingBudget:{amount:0,unit:'group'}},
    {pendingBudget:{unit:'ambiguous',amount:470000}},{starts:[470,480,480,480]},{needsQuote:true}]){
    const trip=fresh();
    Object.assign(trip.intake.state,state);
    assert.equal(dialogue(()=>trip).start(text).kind,'hold');
  }
  const agent=dialogue(fresh);
  for (const value of [undefined,{},'',text+'?',text+' nếu mưa',text+', ý thứ ba',
    text+' 500k',text+' 11h',text.repeat(30),'nếu trời nắng, '+command,
    note+', chưa '+command,note+', '+command+' lúc',note+', '+command+' trước']){
    assert.equal(agent.start(value).kind,'hold');
  }
  assert.equal(agent.start(command).kind,'single');
});
