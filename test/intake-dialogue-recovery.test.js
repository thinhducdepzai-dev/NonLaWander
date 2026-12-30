import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest} from '../scripts/w3/holdout/lock.mjs';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {usableIntake} from '../public/intake-policy.js';
import {propose} from '../scripts/w3/intake/conflict-resolution/evidence.mjs';
import {advance,replay} from '../scripts/w3/intake/conflict-resolution/recovery/dialogue.mjs';
import {assess} from '../scripts/w3/intake/conflict-resolution/recovery/assess.mjs';
import cases from '../scripts/w3/intake/conflict-resolution/recovery/cases.json' with {type:'json'};
import {session} from '../scripts/w3/intake/conflict-resolution/recovery/session.mjs';
import {createTripStore,tripStoragePrefix} from '../public/trips.js';

const read=file=>readFileSync(new URL('../scripts/w3/intake/conflict-resolution/recovery/'+file,import.meta.url),'utf8');
const base=()=>({revision:1,state:{...initial('b'),budget:cases.price},ready:true});
function flow(intake=base()){
  const state=structuredClone(intake.state);
  function act(type,fields={}){
    const next=advance(intake,{type,...fields});
    if (!next) return;
    intake=JSON.parse(JSON.stringify(next));
    assert.deepEqual(intake.state,state);
    if (type!=='keep') assert.equal(usableIntake(intake),undefined);
    return replay(intake);
  }
  function send(text){
    assert.equal(act('start',{text}).phase,'processing');
    return act('checked',{result:assess(text,state)});
  }
  return {send,act,read:()=>structuredClone(intake)};
}
function recover({send,act}){
  assert.deepEqual(send(cases.fresh).point,cases.expected);
  assert.deepEqual(act('preference'),{phase:'review',point:cases.expected,holds:[]});
  assert.equal(act('preference'),undefined);
  assert.equal(act('keep'),undefined);
}

test('P0.15A design and fixture hashes',()=>{
  assert.equal(digest(read('design.sha256')),'54af89dea48359697bff22d8b61ff7aa823c1f5f73ee33900b4c15e6a10e36e0');
  for (const line of read('design.sha256').trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash);
  }
});

test('A1/L1: replay decisions, never revive cancelled tickets or keep an old refusal forever',()=>{
  for (const type of ['cancel','reject','question','cancellation']){
    const f=flow();
    assert.equal(f.send(cases.old).phase,'clarify');
    const end=type==='question'?f.send(cases.question):type==='cancellation'?f.send(cases.cancel):f.act(type);
    assert.equal(end.phase,'dismissed');
    const restored=flow(f.read());
    assert.deepEqual(replay(restored.read()),end);
    assert.equal(restored.act('preference'),undefined);
    recover(restored);
    const broken=restored.read();
    broken.dialogue.events.splice(2,1);
    assert.equal(replay(broken),undefined);
  }
});

test('A2/L2: distinct holds require exact withdrawal, including the original words and revision',()=>{
  for (const key of ['condition','pause','prohibit']){
    const f=flow();
    const first=f.send(cases[key]).holds[0];
    const {holds}=f.send(cases.second);
    assert.equal(holds.length,2);
    assert.deepEqual(f.send(cases.fresh).holds,holds);
    assert.deepEqual(f.send(cases.cancel).holds,holds);
    assert.equal(f.act('preference'),undefined);
    assert.equal(f.act('keep'),undefined);
    for (const target of [{...first,revision:0},{...first,text:first.text.slice(1)},
      {...first,text:cases.old},{...first,reason:'question'}]) assert.equal(f.act('withdraw',{target}),undefined);
    assert.deepEqual(f.act('withdraw',{target:first}).holds,[holds[1]]);
    assert.equal(f.send(cases.fresh).phase,'blocked');
    assert.equal(f.act('withdraw',{target:holds[1]}).phase,'dismissed');
    recover(flow(f.read()));
  }
});

test('A2/A3: choices preserve verified and pending money over reload and review',()=>{
  for (const type of ['condition','pause']) for (const unit of ['person','group']) for (const daily of [true,false]){
    const intake=base();
    intake.state.pendingBudget={...cases.pending,unit,daily};
    const f=flow(intake);
    f.send(cases.old);
    const [target]=f.act(type).holds;
    const next=flow(f.read());
    assert.deepEqual(next.send(cases.fresh).holds,[target]);
    next.act('withdraw',{target});
    recover(next);
    next.act('cancel');
    next.act('keep');
    assert.equal(usableIntake(next.read()),undefined);
    assert.deepEqual(next.read().state,intake.state);
  }
});

test('A4/L2: interrupted input cannot disappear behind a late outcome or dismissal',()=>{
  for (const interrupt of [true,false]){
    const f=flow();
    const [target]=f.act('start',{text:cases.condition}).holds;
    if (interrupt) f.act('cancel');
    assert.deepEqual(f.send(cases.fresh).holds,[target]);
    assert.equal(f.act('checked',{result:cases.expected}),undefined);
    assert.equal(f.act('keep'),undefined);
    f.act('withdraw',{target});
    recover(f);
  }
  const mock=propose(cases.fresh);
  mock[0].quote=cases.old;
  assert.deepEqual(assess(cases.fresh,initial('b'),mock),{reason:'coverage'});
});

test('L3: restore only the old eligible frame on a separate explicit choice',()=>{
  for (const extra of [{},{ready:false},{pendingDeparture:{}},{suspendedDeparture:{}},{departurePaused:true},
    {budgetPaused:true},{needsQuote:true},{budgetWait:{}}]){
    const f=flow({...base(),...extra});
    recover(f);
    f.act('cancel');
    f.act('keep');
    assert.equal(Boolean(usableIntake(f.read())),!Object.keys(extra).length);
    assert.deepEqual(f.read().state.starts,[480,480,480,480]);
  }
});


function setup(validate=assess){
  const entries=new Map();
  const storage={getItem:key=>entries.get(key),setItem:(key,value)=>entries.set(key,value)};
  const locks={request:async (key,work)=>work()};
  const store=createTripStore(storage);
  const {id}=store.create();
  store.saveIntake(id,0,base());
  const tab=session(storage,locks,validate);
  tab.select(id);
  return {storage,store,id,tab,locks};
}

test('A3: context drift consumes a ticket even if subsequently restored',async()=>{
  for (const change of [t=>t.intake.revision++,t=>t.intake.state.budget.amount++,t=>t.intake.state.starts[0]++,
    t=>t.intake.dialogue.events[0].text=cases.cancel,t=>t.agentMode='auto',t=>t.draft.calendar={}]){
    const {storage,store,id,tab}=setup();
    const ticket=await tab.send(await tab.read(),cases.old);
    assert.equal(ticket.phase,'clarify');
    const before=store.get(id);
    const altered=structuredClone(before);
    change(altered);
    storage.setItem(tripStoragePrefix+id,JSON.stringify(altered));
    assert.equal((await tab.choose(ticket,'preference')).phase,'stale');
    assert.equal((await tab.read()).phase,'stale');
    storage.setItem(tripStoragePrefix+id,JSON.stringify(before));
    assert.equal((await tab.choose(ticket,'preference')).phase,'stale');
    const newer=await tab.read();
    tab.select(store.create().id);
    tab.select(id);
    assert.equal((await tab.choose(newer,'preference')).phase,'stale');
    assert.deepEqual(store.get(id),before);
  }
});

test('A4: failure to register or validate cannot authorize use or claim success',async()=>{
  let calls=0;
  const {tab,storage,store,id}=setup(()=>{calls++;throw Error('offline');});
  const unlocked=session(storage,null,assess);
  unlocked.select(id);
  assert.equal((await unlocked.read()).phase,'unavailable');
  const write=storage.setItem;
  storage.setItem=()=>{throw Error('quota');};
  assert.equal((await tab.send(await tab.read(),cases.condition)).phase,'unavailable');
  assert.equal(calls,0);
  assert.equal(store.get(id).intake.revision,1);
  storage.setItem=write;
  const result=await tab.send(await tab.read(),cases.fresh);
  assert.equal(calls,1);
  assert.equal(result.reason,'unknown');
  assert.equal(usableIntake(store.get(id).intake),undefined);
});

test('A4/L2: failed result write leaves processing recoverable and never returns review',async()=>{
  const {tab,storage,store,id}=setup((text,state)=>{
    storage.setItem=()=>{throw Error('quota');};
    return assess(text,state);
  });
  const write=storage.setItem;
  assert.equal((await tab.send(await tab.read(),cases.fresh)).phase,'unavailable');
  const pending=await tab.read();
  assert.equal(pending.phase,'processing');
  assert.equal(store.get(id).intake.ready,false);
  storage.setItem=write;
  const cancelled=await tab.choose(pending,'cancel');
  assert.equal((await tab.choose(cancelled,'withdraw',cancelled.holds[0])).phase,'dismissed');
});

test('existing runtime departure holds cannot be released by a research decision',async()=>{
  for (const extra of [{pendingDeparture:{day:3}},{suspendedDeparture:{day:3}},{departurePaused:true}]){
    const {store,id,tab}=setup();
    store.saveIntake(id,1,{...base(),...extra});
    const result=await tab.send(await tab.read(),cases.fresh);
    assert.equal(result.phase,'blocked');
    assert.equal(result.reason,'context');
    const next=await tab.choose(result,'withdraw',result.holds[0]);
    await tab.choose(next,'keep');
    const {intake}=store.get(id);
    assert.equal(intake.ready,false);
    for (const key of Object.keys(extra)) assert.deepEqual(intake[key],extra[key]);
  }
});

test('rename during clarification preserves both the ticket and the new name',async()=>{
  const {store,id,tab}=setup();
  const ticket=await tab.send(await tab.read(),cases.fresh);
  store.rename(id,'Cuối tuần');
  assert.equal((await tab.choose(ticket,'preference')).phase,'review');
  assert.equal(store.get(id).name,'Cuối tuần');
});
