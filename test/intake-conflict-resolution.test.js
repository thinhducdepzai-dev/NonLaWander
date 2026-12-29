import test from 'node:test';
import assert from 'node:assert/strict';
import {usableIntake} from '../public/intake-policy.js';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {simulation} from '../scripts/w3/intake/conflict-resolution/dialogue.mjs';
import {propose} from '../scripts/w3/intake/conflict-resolution/evidence.mjs';
import {score} from '../scripts/w3/intake/conflict-resolution/score.mjs';
import pairs from '../scripts/w3/intake/conflict-resolution/pairs.json' with {type:'json'};

const command='Ngày thứ hai lên đường lúc 9h48';
const note='Đội tôi thích đi sớm';
const text=command+', '+note;
const preference={choice:'preference'};
function setup(){
  const trip={id:'a',intake:{revision:7,ready:true,state:initial('b')},
    draft:{visits:[{visitId:'v',placeId:'p'}]},confirmed:{visits:[]},receipts:[]};
  const lab=simulation();
  return {trip,lab,agent:lab.connect(()=>trip)};
}

test('conflict before coverage: neither order nor a pending daily quote hides a false acceptance',()=>{
  const create=read=>simulation().connect(read);
  const result=score(create,pairs);
  assert.deepEqual(score(create,pairs,true),result);
  assert.equal(result.all.fa,0);
  assert.equal(result.all.negative,44);
  assert.equal(result.all.passed,14);
});

test('old ready frame is unavailable across tabs, reload and review; no executable result',()=>{
  const {lab,trip,agent}=setup();
  const before=structuredClone(trip);
  assert.equal(lab.gate(trip),true);
  const q=agent.start(text);
  assert.ok(usableIntake(trip.intake));
  assert.equal(lab.gate(trip),false);
  const second=lab.connect(()=>structuredClone(trip));
  assert.equal(second.answer(q,preference).kind,'stale');
  const current=second.start(text);
  assert.equal(agent.answer(q,preference).kind,'stale');
  assert.equal(second.answer(structuredClone(current),preference).kind,'stale');
  assert.ok(Object.isFrozen(current));
  assert.deepEqual(second.answer(current,preference),{kind:'review',day:2,minute:588,note});
  assert.equal(second.answer(current,preference).kind,'stale');
  const old=second.start(text);
  second.clear();
  assert.equal(second.answer(old,preference).kind,'stale');
  assert.equal(lab.connect(()=>trip).answer(old,preference).kind,'stale');
  assert.equal(lab.gate(trip),false);
  assert.deepEqual(trip,before);
});

test('changed context consumes the question, even if the old snapshot returns',()=>{
  for (const change of [t=>t.id='b',t=>t.intake.revision++,t=>t.intake.state.starts[0]++,
    t=>t.intake.state.start--,t=>t.intake.state.end--,t=>t.intake.state.people++,
    t=>t.intake.state.pendingBudget.amount++,t=>t.intake.state.pendingBudget.unit='person',
    t=>t.draft.calendar={},t=>t.draft.visits[0].visitId='p',t=>t.draft.visits[0].placeId='v']){
    const {trip,agent}=setup();
    trip.intake.state.pendingBudget={amount:820000,unit:'group',daily:true};
    const before=structuredClone(trip);
    const q=agent.start(text);
    assert.equal(q.kind,'clarify');
    change(trip);
    const after=structuredClone(trip);
    assert.equal(agent.answer(q,preference).kind,'stale');
    assert.deepEqual(trip,after);
    Object.assign(trip,before);
    assert.equal(agent.answer(q,preference).kind,'stale');
  }
});

test('trip switch and back with explicit navigation cannot revive a question',()=>{
  const {lab,trip}=setup();
  const other={...structuredClone(trip),id:'b'};
  let active=trip;
  const agent=lab.connect(()=>active);
  const a=agent.start(text);
  agent.clear();
  active=other;
  assert.equal(lab.gate(other),true);
  const b=agent.start(text);
  active=trip;
  assert.equal(agent.answer(b,preference).kind,'stale');
  assert.equal(agent.answer(a,preference).kind,'stale');
});

test('pending and confirmed facts stay distinct, no money or scope conversion',()=>{
  for (const unit of ['group','person']) for (const daily of [true,false]){
    const {lab,trip,agent}=setup();
    trip.intake.state.budget={amount:1520000,unit:'person'};
    trip.intake.state.pendingBudget={amount:905000,unit,daily};
    const before=structuredClone(trip);
    assert.equal(lab.gate(trip),false);
    assert.equal(agent.answer(agent.start(text),preference).kind,'review');
    assert.deepEqual(lab.trace(trip.id).base,before);
    assert.deepEqual(trip,before);
    assert.equal(lab.gate(trip),false);
  }
});

test('no prior departure, pause or pending state can be suppressed by ready',()=>{
  for (const field of ['pendingDeparture','suspendedDeparture','budgetWait','departurePaused','budgetPaused',
    'reference','needsQuote']){
    const {lab,trip,agent}=setup();
    trip.intake[field]=true;
    assert.equal(lab.gate(trip),false);
    assert.equal(agent.start(text).kind,'restate');
  }
});

test('a conflicting answer persists across tabs and cannot be withdrawn by a new preference',()=>{
  for (const event of [{choice:'condition'},{choice:'correct',text:command},{choice:'pause'},{choice:'cancel'},
    {...preference,approval:true},{...preference,text:'nhưng chưa đi'},'đồng ý',null]){
    const {agent,lab,trip}=setup();
    const q=agent.start(text);
    const stop=agent.answer(q,event);
    assert.equal(stop.kind,'restate');
    assert.doesNotMatch(stop.question,/\d/);
    assert.equal(agent.answer(q,preference).kind,'stale');
    const other=lab.connect(()=>trip);
    assert.equal(other.start(text).kind,'restate');
    assert.equal(lab.gate(trip),false);
    assert.equal(lab.trace(trip.id).original,text);
  }
});

test('only punctuation may change; no silent loss of earlier conditions',()=>{
  for (const marked of [text,command,command+', '+note+' khác',text.replace('9h48','10h48')]){
    const {agent}=setup();
    const q=agent.start(text.replace(',','').normalize('NFD'));
    assert.equal(q.kind,'boundary');
    const a=agent.answer(q,{choice:'separate',text:marked});
    assert.equal(a.kind,marked===text?'clarify':'restate');
    assert.equal(agent.answer(q,{choice:'separate',text}).kind,'stale');
  }
  const {lab,agent,trip}=setup();
  const source=command+', '+note+' nếu có xe; nếu trời đẹp và đợi bạn';
  const stop=agent.start(source);
  assert.equal(stop.kind,'restate');
  assert.doesNotMatch(stop.question,/\d/);
  assert.equal(agent.answer(stop,preference).kind,'stale');
  assert.equal(lab.trace(trip.id).original,source);
  assert.equal(agent.start(text).kind,'restate');
});

test('mock cannot omit, relabel or inject roles, scope, IDs or permissions',()=>{
  for (const mutate of [p=>p.pop(),p=>p.reverse(),p=>p[1].quote='Mình thích đi sớm',
    p=>p[0].evidence.pop(),p=>p[0].evidence[0].role='time',p=>p[0].evidence[2].quote='9h49',
    p=>p[0].visitId='p',p=>p[1].placeId='v',p=>p[1].write=true,p=>p[0].day=2]){
    const {agent}=setup();
    const proposal=propose(text);
    mutate(proposal);
    assert.equal(agent.start(text,proposal).kind,'restate');
  }
  for (const extra of [' chẳng hạn',' nếu tiện',' đừng sửa',' 500k','; đi tiếp',' trước 10h']){
    const {agent}=setup();
    assert.equal(agent.start(text+extra,propose(text)).kind,'restate');
    assert.equal(setup().agent.start(text+extra).kind,'restate');
  }
});

test('role coverage retains every word and verifies the same exact day and time',()=>{
  const {trip}=setup();
  for (const cmd of ['9h48 ngày thứ hai lên đường','Lên đường ngày thứ hai lúc 9h48',
    'Ngày thứ hai lúc 9h48 lên đường']){
    const agent=simulation({byRole:true}).connect(()=>trip);
    const q=agent.start(note+'; '+cmd);
    assert.deepEqual(agent.answer(q,preference),{kind:'review',day:2,minute:588,note});
  }
  for (const cmd of ['Ngày hai mình lên đường 9h48','Ngày hai lúc 9h48 muốn lên đường',
    '9h48 ngày hai lên đường nếu trời đẹp','Ngày hai lên đường 9h48 trước',
    'Ngày hai lên đường khoảng 9h48','Ngày hai lên đường 9h48 hay 10h',
    'Ngày hai đến nhà 9h48','Ngày năm lên đường 9h48','Ngày hai lên đường 20h01']){
    const agent=simulation({byRole:true}).connect(()=>trip);
    assert.equal(agent.start(note+'; '+cmd).kind,'restate',cmd);
  }
});

test('the role arm retains all conflict checks and never promotes an unknown note',()=>{
  const create=read=>simulation({byRole:true}).connect(read);
  const role=score(create,pairs);
  assert.deepEqual(score(create,pairs,true),role);
  assert.equal(role.all.fa,0);
  assert.equal(role.all.passed,22);
  assert.equal(role.stops.unknown,6);
});
