import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {assess} from './assess.mjs';
import cases from './cases.json' with {type:'json'};
import {initial} from '../../multiturn/score.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const origin='https://wander.test';
const path='/scripts/w3/intake/conflict-resolution/recovery/';
const root=new URL('../../../../../',import.meta.url);
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for (const width of [1440,390]) await run(width);
} finally {
  await browser.close();
}

async function run(width){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if (url.origin!==origin) return route.abort();
    if (url.pathname==='/') return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Offline</title>'});
    if (!/^\/public\/[a-z0-9-]+\.js$/.test(url.pathname) &&
        !['session.mjs','dialogue.mjs'].some(name=>url.pathname===path+name)) return route.abort();
    return route.fulfill({contentType:'text/javascript',path:fileURLToPath(new URL(url.pathname.slice(1),root))});
  });
  // Only the frozen Node validator runs outside the tabs. No shared coordinator.
  await context.exposeFunction('assess',assess);
  async function load(page,id){
    if (page.url()===origin+'/') await page.reload();
    else await page.goto(origin);
    assert.equal(await page.evaluate(async ({path,id,cases})=>{
      const {createBrowserTripStore}=await import('/public/trips.js');
      const {session}=await import(path+'session.mjs');
      window.db=createBrowserTripStore(localStorage,navigator.locks);
      window.lab=session(localStorage,navigator.locks,async (...args)=>{
        const validated=await window.assess(...args);
        if (window.delay) await new Promise(resolve=>{window.release=resolve;});
        return validated;
      });
      window.cases=cases;
      lab.select(id);
      return !!navigator.locks;
    },{path,id,cases}),true);
  }
  let a=await context.newPage();
  const b=await context.newPage();
  await load(a);
  await load(b);
  const control=await b.evaluate(()=>db.create());
  const get=id=>b.evaluate(id=>db.get(id),id);
  const phase=page=>page.evaluate(async ()=>(await lab.read()).phase);
  const send=(page,key)=>page.evaluate(async key=>(await lab.send(await lab.read(),cases[key])).phase,key);
  const choose=(page,type)=>page.evaluate(async type=>(await lab.choose(await lab.read(),type)).phase,type);
  const withdraw=page=>page.evaluate(async ()=>{
    const q=await lab.read();
    return (await lab.choose(q,'withdraw',q.holds[0])).phase;
  });
  async function seed(pending=false){
    const state={...initial('b'),budget:cases.price};
    if (pending) state.pendingBudget=cases.pending;
    const trip=await a.evaluate(async state=>{
      const {id}=await db.create();
      return db.saveIntake(id,0,{state,ready:true});
    },state);
    for (const page of [a,b]) await page.evaluate(id=>lab.select(id),trip.id);
    return trip;
  }
  const use=(page,id,revision)=>page.evaluate(async ({id,revision})=>{
    const {state}=db.get(id).intake;
    return !!await db.setCalendarRange(id,state.start,state.end,revision);
  },{id,revision});
  function unchanged(before,after){
    assert.deepEqual(after.intake.state,before.intake.state);
    assert.deepEqual(after.draft,before.draft);
    assert.deepEqual(after.confirmed,before.confirmed);
  }
  async function hold(){
    await a.evaluate(async ()=>{
      window.delay=true;
      window.late=lab.send(await lab.read(),cases.condition);
    });
    await a.waitForFunction(()=>!!window.release);
  }

  // B1: both the prior revision and the new one must fail before result storage.
  const first=await seed();
  await hold();
  await load(b,first.id);
  assert.equal(await phase(b),'processing');
  const processing=(await get(first.id)).intake;
  assert.equal(processing.ready,false);
  assert.equal(processing.revision,2);
  for (const rev of [1,2]) assert.equal(await use(b,first.id,rev),false);
  assert.equal(await send(b,'pause'),'blocked');
  assert.equal(await a.evaluate(async ()=>{
    window.delay=false;
    release();
    return (await late).phase;
  }),'stale');
  await load(a,first.id);
  const stopped=await a.evaluate(()=>lab.read());
  assert.deepEqual(stopped.holds.map(h=>h.text),[cases.condition,cases.pause]);
  assert.equal(await withdraw(a),'blocked');
  assert.equal(await withdraw(b),'dismissed');
  assert.equal(await send(a,'fresh'),'clarify');
  unchanged(first,await get(first.id));

  // B2: independent ticket per tab, competing choices, navigation, persisted cancel.
  for (const page of [a,b]) await page.evaluate(async ()=>{window.question=await lab.read();});
  const answers=await Promise.all([a,b].map(page=>page.evaluate(async ()=>
    (await lab.choose(question,'preference')).phase)));
  assert.deepEqual(answers.sort(),['review','stale']);
  assert.deepEqual(await b.evaluate(async ()=>(await lab.read()).point),cases.expected);
  assert.equal(await choose(b,'cancel'),'dismissed');
  await load(a,first.id);
  assert.equal(await phase(a),'dismissed');
  assert.equal(await choose(a,'preference'),'stale');
  assert.equal(await send(a,'old'),'clarify');
  await a.evaluate(async ()=>{window.old=await lab.read();});
  assert.equal(await choose(b,'cancel'),'dismissed');
  assert.equal(await a.evaluate(async ()=>(await lab.choose(old,'preference')).phase),'stale');
  assert.equal(await send(a,'fresh'),'clarify');
  assert.equal(await a.evaluate(async ([other,id])=>{
    const q=await lab.read();
    lab.select(other);
    lab.select(id);
    return (await lab.choose(q,'preference')).phase;
  },[control.id,first.id]),'stale');
  assert.equal(await choose(b,'cancel'),'dismissed');
  unchanged(first,await get(first.id));

  // B3: user keeps the original frame. Transfer still needs its own current revision.
  assert.equal(await choose(a,'keep'),'kept');
  const kept=await get(first.id);
  assert.equal(kept.intake.ready,true);
  await a.evaluate(async ()=>{window.beforeUse=await lab.read();});
  assert.equal(await use(b,first.id,kept.intake.revision),true);
  assert.equal(await use(a,first.id,kept.intake.revision),false);
  assert.equal(await a.evaluate(async ()=>(await lab.send(beforeUse,cases.old)).phase),'stale');
  await load(b,first.id);
  const used=await get(first.id);
  assert.equal(used.draft.calendar.start,first.intake.state.start);
  assert.equal(used.draft.calendar.end,first.intake.state.end);
  assert.equal(used.draft.participants,first.intake.state.people);
  assert.equal(used.confirmed,null);

  const money=await seed(true);
  await hold();
  await a.close();
  await load(b,money.id);
  assert.equal(await phase(b),'processing');
  assert.equal(await choose(b,'cancel'),'blocked');
  assert.equal(await withdraw(b),'dismissed');
  assert.equal(await send(b,'fresh'),'clarify');
  assert.equal(await choose(b,'preference'),'review');
  assert.equal(await choose(b,'cancel'),'dismissed');
  assert.equal(await choose(b,'keep'),'kept');
  const waiting=await get(money.id);
  assert.equal(waiting.intake.ready,false);
  assert.equal(await use(b,money.id,waiting.intake.revision),false);
  await load(b,money.id);
  unchanged(money,await get(money.id));
  assert.deepEqual(await get(control.id),control);
  await context.close();
  console.log(JSON.stringify({chrome:browser.version(),width,safety:['B1','B2'],liveness:['B3']}));
}
