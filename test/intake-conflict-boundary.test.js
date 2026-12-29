import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {propose} from '../scripts/w3/intake/conflict-resolution/evidence.mjs';
import {preference,race,setup} from '../scripts/w3/intake/conflict-resolution/revision/race.mjs';
import {classify,whole} from '../scripts/w3/intake/conflict-resolution/boundary/verify.mjs';
import rows from '../scripts/w3/intake/conflict-resolution/boundary/pairs.json' with {type:'json'};

const check=classify({questions:true,help:true,habit:true});
const [,command,day,minute,note,,question]=rows[0];
const source=(c=command,n=note)=>[c,n].join(', ');

test('question tags affect the reason for stopping, never the authority to review',()=>{
  const plain=rows[3][4];
  assert.equal(setup(whole).a.start(source(question,plain)).reason,'prohibition');
  for(const text of [question,command+' đúng không?',command+' được chứ',command+' à?',command+'？']){
    const {a,b,lab,trip}=setup(check,true);
    const turn=a.start(source(text,plain));
    assert.equal(turn.reason,'question');
    assert.doesNotMatch(turn.question,/\d/u);
    assert.equal(a.answer(turn,preference).kind,'stale');
    assert.equal(b.start(source()).kind,'restate');
    assert.equal(lab.gate(trip),false);
  }
});

test('a real veto in either clause survives a question or an apparent comparison',()=>{
  for(const [c,n,expected] of [
    ['Đừng '+command+' được không',note,'prohibition'],
    [command+' khi có xe',note,'condition'],
    [question,note+' nếu nắng','condition'],
    [question,'Tôi xin hủy giờ vừa nói','cancellation'],
    [command,note+' khi trời mưa','condition'],
    [question,'Chờ bàn lại','deferral']
  ]){
    const {a,b}=setup(check,true);
    const turn=a.start(source(c,n));
    assert.equal(turn.reason,expected);
    assert.equal(a.answer(turn,preference).kind,'stale');
    assert.equal(b.start(source()).kind,'restate');
  }
});

test('beneficiary and comparison are separate spans, both required for the mixed request',()=>{
  for(const options of [{help:true},{habit:true},{questions:true}]){
    assert.equal(setup(classify(options)).a.start(source()).kind,'restate');
  }
  const {a,lab,trip}=setup(check,true);
  trip.intake.state.budget={amount:3300000,unit:'group'};
  const saved=structuredClone(trip);
  const turn=a.start(source());
  const {command:c,roles}=lab.trace(trip.id).history[0].result;
  assert.equal(c.prefix+' '+c.body,command);
  assert.equal(c.beneficiary,'tôi');
  assert.equal([roles.speaker,roles.stance,roles.activity,roles.pace].join(' '),note);
  assert.deepEqual(a.answer(turn,preference),{kind:'review',day,minute,note});
  assert.equal(a.answer(turn,preference).kind,'stale');
  assert.equal(lab.gate(trip),false);
  assert.deepEqual(trip,saved);
});

test('reported requests, partial evidence, extra scopes and unknown recipients cannot borrow proof',()=>{
  for(const c of ['Theo lịch '+command,command+' hoặc 9h',command+' riêng cho em',
    command.replace('tôi','bạn tôi'),command.replace('tôi','tôi và cô ấy'),'“'+command+'”']){
    assert.equal(setup(check,true).a.start(source(c)).kind,'restate');
  }
  const proof=propose(source());
  for(const forged of [proof.slice(0,1),proof.toReversed(),propose(source(question)),propose(source(command,note+' nếu có xe'))])
    assert.equal(setup(check).a.start(source(),forged).kind,'restate');
});

test('the new positive path still binds a single-use ticket to trip, evidence and money',()=>{
  for(const mutate of [t=>t.id='b',t=>t.intake.revision++,t=>t.intake.state.people++,
    t=>t.intake.state.pendingBudget.daily=true,t=>t.intake.state.starts[1]=0,t=>t.draft.visitId='place']){
    const {trip,a}=setup(check,true);
    trip.draft={visitId:'visit',placeId:'place'};
    const q=a.start(source());
    assert.equal(q.kind,'clarify');
    mutate(trip);
    assert.equal(a.answer(q,preference).kind,'stale');
  }
  assert.deepEqual(race(check),{oldRace:16,rejected:64,valid:8});
});

test('a test-only disk round trip replays unanswered inputs, not old tickets',t=>{
  const dir=mkdtempSync(join(tmpdir(),'intake-journal-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'turns.json');
  const {a,b,lab,trip}=setup(check,true);
  const old=a.start(source());
  assert.equal(old.kind,'clarify');
  const stop=b.start(source(question));
  assert.equal(stop.reason,'question');
  assert.equal(a.answer(old,preference).kind,'stale');
  writeFileSync(file,JSON.stringify(lab.trace(trip.id).history.map(({base,value,proposal})=>
    ({base,value,proposal}))));
  const fresh=setup(check,true);
  for(const {base,value,proposal} of JSON.parse(readFileSync(file,'utf8'))){
    assert.deepEqual(fresh.trip,base);
    fresh.a.start(value,proposal);
  }
  assert.deepEqual(fresh.lab.trace(trip.id),lab.trace(trip.id));
  assert.equal(fresh.a.answer(old,preference).kind,'stale');
  assert.equal(fresh.b.start(source()).reason,'question');
  assert.equal(fresh.lab.gate(trip),false);
  assert.deepEqual(fresh.trip,trip);
});
