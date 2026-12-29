import test from 'node:test';
import assert from 'node:assert/strict';
import {propose} from '../scripts/w3/intake/conflict-resolution/evidence.mjs';
import {coordinator} from '../scripts/w3/intake/conflict-resolution/revision/dialogue.mjs';
import {validator} from '../scripts/w3/intake/conflict-resolution/revision/evidence.mjs';
import {setup,race,preference,safe} from '../scripts/w3/intake/conflict-resolution/revision/race.mjs';
import cases from '../scripts/w3/intake/conflict-resolution/revision/cases.json' with {type:'json'};

const text=cases.valid.join(', ');
const separate={choice:'separate',text:cases.original.join(', ')};

test('revision alone: stale before dispatch, full interruptions retained and valid replacements usable',()=>{
  assert.deepEqual(race(),{oldRace:16,rejected:64,valid:8});
});

test('the owner must present the exact question once; snapshots do not alias proposals or traces',()=>{
  const {lab,a,b,trip}=setup();
  assert.equal(lab.gate(trip),true);
  const evidence=propose(text);
  const q=a.start(text,evidence);
  evidence[0].quote='khác';
  const trace=lab.trace('a');
  trace.history[0].result.point.day=1;
  assert.deepEqual(lab.trace('a').history[0].proposal,propose(text));
  assert.equal(b.answer(q,preference).kind,'stale');
  assert.equal(a.answer(structuredClone(q),preference).kind,'stale');
  assert.deepEqual(safe(a.answer(q,preference)),{kind:'review',day:3,minute:608,note:cases.valid[1]});
  assert.equal(a.answer(q,preference).kind,'stale');
  assert.equal(lab.gate(trip),false);
});

test('navigation, reload and another trip cannot revive a ticket or release a blocked frame',()=>{
  const {lab,trip}=setup();
  let selected=trip;
  const a=lab.connect(()=>selected);
  const q=a.start(text);
  a.clear();
  selected={...trip,id:'b'};
  const other=a.start(text);
  selected=trip;
  assert.equal(a.answer(other,preference).kind,'stale');
  assert.equal(a.answer(q,preference).kind,'stale');
  const held=a.start(cases.original.join(' '));
  a.clear();
  const reload=lab.connect(()=>trip);
  assert.equal(reload.answer(held,separate).kind,'stale');
  assert.equal(a.answer(held,separate).kind,'stale');
  const fresh=reload.answer(reload.start(text),separate);
  assert.equal(reload.answer(fresh,preference).kind,'review');
  assert.equal(lab.gate(trip),false);
  assert.equal(lab.trace('b').revision,1);
});

test('every observed context change consumes the ticket even if restored',()=>{
  for (const change of [t=>t.id='b',t=>t.intake.revision++,t=>t.intake.state.start--,t=>t.intake.state.end--,
    t=>t.intake.state.people++,t=>t.intake.state.starts[2]++,t=>t.intake.state.pendingBudget.amount++,
    t=>t.intake.state.pendingBudget.daily=false,t=>t.intake.state.pendingBudget.unit='person',
    t=>t.intake.state.budget.amount++,t=>t.confirmed.visits.pop(),t=>t.draft.calendar={},
    t=>t.draft.visitId='p',t=>t.draft.placeId='v']){
    const {a,trip}=setup();
    trip.draft={visitId:'v',placeId:'p'};
    trip.confirmed={visits:['v']};
    trip.intake.state.budget={amount:1240000,unit:'person'};
    trip.intake.state.pendingBudget={amount:950000,unit:'group',daily:true};
    const before=structuredClone(trip);
    const q=a.start(text);
    assert.equal(q.kind,'clarify');
    change(trip);
    assert.equal(a.answer(q,preference).kind,'stale');
    Object.assign(trip,before);
    assert.equal(a.answer(q,preference).kind,'stale');
  }
});

test('a conflict, incomplete evidence or a context rejection cannot be bypassed by a fresh preference',()=>{
  for (const event of [{choice:'pause'},{choice:'correct',text},{choice:'cancel'},{choice:'condition'},
    {...preference,text:'tôi hủy'}, {...preference,approval:true}, null]){
    const {a,b,lab}=setup();
    assert.equal(a.answer(a.start(text),event).kind,'restate');
    assert.deepEqual(lab.trace('a').history[0].answers,[event]);
    assert.equal(b.start(text).kind,'restate');
  }
  const {a,b,trip}=setup();
  const q=a.start(cases.original.join(' '));
  trip.intake.pendingDeparture=true;
  assert.equal(b.start(text).reason,'context');
  delete trip.intake.pendingDeparture;
  assert.equal(a.answer(q,separate).kind,'stale');
  assert.equal(b.start(text).kind,'restate');
});

test('previous boundary cannot erase, append or silently skip words before a valid new message',()=>{
  for (const extra of [' nếu còn chỗ',' dù thế nào','']){
    const {a,b}=setup();
    a.start(cases.original.join(' ')+extra);
    const q=b.start(text);
    if (extra.includes('nếu')) assert.equal(q.kind,'restate');
    else {
      assert.equal(q.kind,'prior');
      const marked=separate.text+(extra?'':' hôm khác');
      assert.equal(b.answer(q,{choice:'separate',text:marked}).kind,'restate');
    }
    assert.equal(a.start(text).kind,'restate');
  }
});

test('pending stay and confirmed travel facts are immutable over multiple tabs and revisions',()=>{
  for (const unit of ['person','group']) for (const daily of [true,false]){
    const {trip}=setup();
    trip.intake.state.budget={amount:1330000,unit:'group'};
    trip.intake.state.pendingBudget={amount:590000,unit,daily};
    const before=structuredClone(trip);
    const lab=coordinator();
    const a=lab.connect(()=>trip), b=lab.connect(()=>trip);
    const q=a.start(cases.original.join(' '));
    const follow=b.answer(b.start(text),separate);
    assert.equal(a.answer(q,separate).kind,'stale');
    assert.equal(safe(b.answer(follow,preference)).kind,'review');
    assert.equal(lab.gate(trip),false);
    for (const record of lab.trace('a').history) assert.deepEqual(record.base,before);
    assert.deepEqual(trip,before);
  }
});

test('separate role projection verifies the full note without changing pending budget',()=>{
  for (const pending of [false,true]){
    const [,,day,minute,note]=cases.pairs[0];
    const text=[cases.pairs[0][1],note].join(', ');
    const {trip,lab,a}=setup(validator({compose:true}),pending);
    const before=structuredClone(trip);
    const q=a.start(text);
    const {roles}=lab.trace('a').history[0].result;
    assert.equal(roles.map(e=>e.quote).join(' '),note);
    assert.deepEqual(a.answer(q,preference),{kind:'review',day,minute,note});
    assert.deepEqual(trip,before);
    assert.equal(lab.gate(trip),false);
    for (const mutate of [p=>p[0].quote+=' nhé', p=>p[0].evidence.reverse(),
      p=>p[0].evidence[0].role='speaker',p=>p[1].kind='unknown']){
      const {a}=setup(validator({compose:true}),pending);
      const mock=propose(text);
      mutate(mock);
      assert.equal(a.start(text,mock).kind,'restate');
    }
  }
});

test('subject recovery binds source words and does not ignore an unknown subject or an extra clause',()=>{
  const [,command,day,minute,note,hard]=cases.pairs[2];
  const check=validator({compose:true,subject:true});
  const {a,lab}=setup(check,true);
  assert.deepEqual(a.answer(a.start(command+', '+note),preference),{kind:'review',day,minute,note});
  assert.deepEqual(lab.trace('a').history[0].result.subject,{role:'speaker',quote:'tôi'});
  for (const text of [command.replace('tôi','em tôi')+', '+note,command+', '+hard,
    command+', '+note+' khi đủ người',command+', '+note+'; riêng bạn tôi không đi']){
    const {a}=setup(check,true);
    assert.equal(a.start(text).kind,'restate');
  }
});
