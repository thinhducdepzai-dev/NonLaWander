import test from 'node:test';
import assert from 'node:assert/strict';
import {intakeTurn} from '../public/trip-intake.js';
import {journeys} from '../scripts/w3/semantic/score.mjs';
const places=[{explore:{features:[{id:'quiet',label:'Yên tĩnh'},{id:'art',label:'Nghệ thuật'}]}}];
const turn=(s,m)=>intakeTurn(s,m,places);
test('Home · separate group total and daily lower bounds',()=>{
  const replies=[];
  for(const [msg] of journeys.find(([id])=>id==='X08')[2]) replies.push(turn(replies.at(-1)?.state,msg));
  const [a,b,c,d]=replies;
  assert.equal(a.state.start,undefined);
  assert.equal(b.state.people,2);
  assert.deepEqual(c.state.budget,{amount:800000,unit:'group'});
  assert.deepEqual(c.state.starts,[540,540]);
  assert.deepEqual(d.state.starts,[540,660]);
  assert.match(d.reply,/Nghệ thuật.*\n.*Yên tĩnh/);
});
test('Home · invalid dates, ambiguous money and out-of-range days',()=>{
  assert.ok(!turn(null,'31/02/2027 đến 02/03/2027 từ 9h đến 18h').state.start);
  const {state}=turn(null,'31/12/2026 đến 01/01/2027 từ 8h đến 17h, 3 người');
  assert.deepEqual(state.starts,[480,480]);
  for(const msg of ['Ngày 3 bắt đầu 10h','Ngày 2 bắt đầu 19h','400k','Ngày 2 trước 10h'])
    assert.deepEqual(turn(state,msg).state,state);
});

test('a duration does not determine who pays',()=>{
  const {state}=turn(null,'11/04/2027 đến 12/04/2027 từ 9h đến 18h, hai người');
  assert.equal(turn(state,'800k cả hai ngày').state.budget,undefined);
  assert.equal(turn(state,'800k cả hai ngày mỗi người').state.budget.unit,'person');
});

test('setup preview is isolated and only the reviewed revision can be used',async()=>{
  const {createTripStore}=await import('../public/trips.js');
  const data=new Map();
  const store=createTripStore({setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null});
  const {id}=store.create(),other=store.create();
  const first=turn(null,'11/04/2027 đến 12/04/2027 từ 9h đến 18h, hai người');
  const {start,end}=first.state;
  store.saveIntake(id,0,first);
  assert.ok(!store.saveIntake(id,0,first));
  store.saveIntake(id,1,turn(first.state,'800k cả hai ngày cho hai đứa'));
  assert.ok(!store.setCalendarRange(id,start,end,1));
  assert.ok(!store.setCalendarRange(id,start+60,end,2));
  const saved=store.setCalendarRange(id,start,end,2);
  assert.equal(saved.draft.participants,2);
  assert.equal(saved.draft.form.budget,'');
  assert.deepEqual(saved.draft.calendar.events,[]);
  assert.deepEqual(store.get(other.id),other);
  assert.ok(!store.saveIntake(id,2,first));
});
