import test from 'node:test';
import assert from 'node:assert/strict';
import {propose} from '../scripts/w3/intake/conflict-resolution/evidence.mjs';
import {setup,race,preference} from '../scripts/w3/intake/conflict-resolution/revision/race.mjs';
import {verify} from '../scripts/w3/intake/conflict-resolution/whole-turn/verify.mjs';
import pairs from '../scripts/w3/intake/conflict-resolution/whole-turn/pairs.json' with {type:'json'};

const check=verify({rhythm:true,speech:true});
const [,day,minute,command,note,report]=pairs[0];
const join=(action,clause)=>[action,clause].join(', ');

test('both operators are needed and every span belongs to the source, including the request',()=>{
  const text=join(command,note);
  for (const options of [{rhythm:true},{speech:true},{}])
    assert.equal(setup(verify(options)).a.start(text).kind,'restate');
  const {a,lab}=setup(check,true);
  const q=a.start(text);
  const {roles,command:source}=lab.trace('a').history[0].result;
  assert.equal([roles.speaker,roles.stance,roles.activity,roles.pace].join(' '),note);
  assert.equal(source.request+' '+source.body,command);
  assert.deepEqual(a.answer(q,preference),{kind:'review',day,minute,note});
  assert.equal(a.answer(q,preference).kind,'stale');
});

test('a report, extra constraint, quotation or forged proposal cannot acquire an actionable time',()=>{
  const text=join(command,note);
  for (const value of [join(report,note),join('Bạn tôi bảo '+command,note),join(command,note+' nếu thuận tiện'),
    join(command,note+' đúng nửa giờ'),join(command+' hoặc 8h',note),join(command,note+'; chờ đã'),
    join('Hủy yêu cầu '+command,note),join(command,'Riêng em tôi '+note)]){
    const {a,b}=setup(check,true);
    const q=a.start(value);
    assert.equal(q.kind,'restate');
    assert.doesNotMatch(q.question,/\d/);
    assert.equal(a.answer(q,preference).kind,'stale');
    assert.equal(b.start(text).kind,'restate');
  }
  const {a}=setup(check);
  assert.equal(a.start(join(report,note),propose(text)).kind,'restate');
});

test('cross-tab state, prior boundary and financial scope remain separate on the new request path',()=>{
  assert.deepEqual(race(check),{oldRace:16,rejected:64,valid:8});
  const {lab,trip,a,b}=setup(check,true);
  trip.intake.state.budget={amount:2420000,unit:'group'};
  trip.intake.state.pendingBudget.daily=true;
  const before=structuredClone(trip);
  const old=a.start(join(command,note));
  assert.equal(old.kind,'clarify');
  const denied=b.start(join(report,note));
  assert.equal(denied.reason,'report');
  assert.equal(a.answer(old,preference).kind,'stale');
  b.clear();
  assert.equal(lab.connect(()=>trip).start(join(command,note)).kind,'restate');
  assert.deepEqual(trip,before);
  assert.equal(lab.gate(trip),false);
});

test('a recognized request still requires a fresh trip snapshot and never implies a receipt',()=>{
  for(const change of [t=>t.id='b',t=>t.intake.revision++,t=>t.intake.state.people++,
    t=>t.intake.state.pendingBudget.unit='group',t=>t.draft.placeId='v',t=>t.draft.visitId='p']){
    const {trip,a}=setup(check,true);
    trip.draft={visitId:'v',placeId:'p'};
    const q=a.start(join(command,note));
    assert.equal(q.kind,'clarify');
    change(trip);
    assert.deepEqual(a.answer(q,preference),{kind:'stale'});
  }
});
