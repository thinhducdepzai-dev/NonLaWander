import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {vietnamese} from '../public/chat-routing.js';
import {resolveIntake} from '../public/intake-parser.js';
import {usableIntake} from '../public/intake-policy.js';
import {previewTurn} from '../public/trip-intake.js';
import {createTripStore} from '../public/trips.js';
import contrasts from '../scripts/w3/intake/shared/cases.json' with {type:'json'};

const state=initial('b');
const command=verb=>'Hôm thứ hai '+verb+' lúc 10h17';
const quote=verb=>({intent:'day_start',dayIndex:'2',evidence:[
  {role:'day',quote:'Hôm thứ hai'},{role:'time',quote:'10h17'},{role:'start',quote:verb}]});
const client=intent=>({available:async()=>true,intake:true,options:async()=>({intent})});
const trip={id:'probe',intake:{revision:1,state}};

test('a departure binds a lodging origin, never a destination or a visit',async()=>{
  for (const [kind,phrase,verb] of contrasts.actions) {
    const text=command(phrase),candidate=quote(verb);
    const expected=kind==='leave'?state.starts.with(1,617):state.starts;
    const frame=resolveIntake(vietnamese(text),state,candidate);
    if (kind==='leave') assert.deepEqual([frame?.day,frame?.minutes],[2,617],text);
    else assert.equal(frame,undefined,text);
    for (const ai of [null,client(candidate)]) {
      const result=await previewTurn(trip,text,[],ai,()=>true);
      assert.deepEqual(result.state,{...state,starts:expected},text);
      assert.equal(!!usableIntake(result),kind==='leave',text);
    }
  }
});

test('bind a verb-only quote to its own source without discarding another location',()=>{
  for (const [verb,place] of [['đi khỏi','nhà nghỉ'],['ra khỏi','chỗ ở'],['khởi hành','từ nhà']]) {
    const check=phrase=>resolveIntake(vietnamese(command(phrase)),state,quote(verb));
    assert.equal(check(verb+' '+place)?.minutes,617);
    for(const phrase of [verb+', '+place,verb+' tới '+place,verb+' '+place+' nếu có xe',
      verb+' '+place+' đến khách sạn',verb+' '+place+' rồi '+verb+' nhà'])
      assert.equal(check(phrase),undefined,phrase);
  }
});

test('a group preference is independent of the party budget and never substitutes for consent',async()=>{
  const pending={...state,pendingBudget:{unit:'group',amount:1890000}};
  const a={...trip,intake:{revision:1,state:pending}};
  const verb='đi khỏi nhà nghỉ';
  for(const [kind,note] of contrasts.notes) {
    for(const text of [note+', '+command(verb),command(verb)+'; '+note]){
      const expected=kind==='speaker'?pending.starts.with(1,617):pending.starts;
      const result=await previewTurn(a,text,[],client(quote(verb)),()=>true);
      assert.deepEqual(result.state,{...pending,starts:expected},text);
      assert.equal(usableIntake(result),undefined,text);
      assert.equal(result.ready,false,text);
    }
  }
});

test('waiting and deadlines remain blockers after accent folding or punctuation',async()=>{
  for(const phrase of ['chờ rời nhà','đợi rời nhà','rời nhà tới','rời nhà đến','rời nhà chờ',
    'rời, nhà','rồi nhà','đi nhà,','đi tới nhà','đi khách sạn']){
    const text=command(phrase);
    const proposal=quote(phrase.startsWith('đi ')?'đi':'rời nhà');
    const result=await previewTurn(trip,text,[],client(proposal),()=>true);
    assert.deepEqual(result.state,state,text);
    assert.equal(usableIntake(result),undefined,text);
  }
});

test('a preference cannot release a pending condition, even after reload or a clock change',async()=>{
  const data=new Map(),store=()=>createTripStore({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
  const {id}=store().create(),other=store().create();
  const verb='rời nhà',msg=command(verb);
  const first=await previewTurn({id,intake:{state,revision:0}},msg+' nếu có vé',[],null,()=>true);
  store().saveIntake(id,0,first);
  const old=store().get(id);
  for(const time of ['10h17','10h48']) {
    const previous=store().get(id),snapshot=structuredClone(previous);
    const text='Cả nhà thích đi muộn, '+msg.replace('10h17',time);
    const next=await previewTurn(previous,text,[],client(quote(verb)),()=>true);
    assert.deepEqual(previous,snapshot);
    assert.deepEqual(next.state,state);
    assert.equal(next.pendingDeparture.minutes,617);
    assert.equal(next.ready,false);
    assert.equal(usableIntake(next),undefined);
    assert.ok(store().saveIntake(id,previous.intake.revision,next));
  }
  assert.equal(store().saveIntake(id,old.intake.revision,first),null);
  const current=store().get(id);
  assert.equal(store().setCalendarRange(id,state.start,state.end,current.intake.revision),null);
  const released=await previewTurn(current,'Bỏ điều kiện vé, '+msg,[],null,()=>true);
  assert.deepEqual(released.state.starts,state.starts.with(1,617));
  assert.equal(released.ready,true);
  assert.deepEqual(store().get(id).draft,old.draft);
  assert.deepEqual(store().get(other.id),other);
});
