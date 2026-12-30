import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {initial} from '../../multiturn/score.mjs';
import cases from '../recovery/cases.json' with {type:'json'};
import rows from './contrast.json' with {type:'json'};
import {assess} from './intent.mjs';


const {chromium}=createRequire(import.meta.url)('playwright');
const root=new URL('../../../../../',import.meta.url);
const origin='https://cancel.test';
const base='/scripts/w3/intake/conflict-resolution/';
const script=base+'cancellation/controller.mjs';
const journal=base+'cancellation/dialogue.mjs';
const imports={[base+'recovery/dialogue.mjs']:journal};
const [aClock,bClock,,topic,,cancel,verb]=rows[0];
const first=aClock+' nếu '+topic,second=bClock+' nếu '+topic;
const request=verb+' '+topic+', '+aClock;
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for (const width of [1440,390]) await run(width);
} finally {
  await browser.close();
}

async function run(width){
  const context=await browser.newContext({viewport:{width,height:880},serviceWorkers:'block'});
  await context.route('**/*',route=>{
    const {origin:host,pathname}=new URL(route.request().url());
    if (host!==origin) return route.abort();
    if (pathname==='/') return route.fulfill({contentType:'text/html',body:
      '<!doctype html><meta charset="utf-8"><script type="importmap">'+JSON.stringify({imports})+'</script>'+
      '<form><input name="turn"><button>Gửi</button></form><output></output>'});
    if (![script,journal,base+'recovery/session.mjs'].includes(pathname) && !/^\/public\/[a-z0-9-]+\.js$/.test(pathname)) return route.abort();
    return route.fulfill({contentType:'text/javascript',path:fileURLToPath(new URL(pathname.slice(1),root))});
  });
  await context.exposeFunction('validateTurn',assess);
  const a=await context.newPage(),b=await context.newPage();
  async function load(page,id){
    if (page.url()===origin+'/') await page.reload();
    else await page.goto(origin);
    await page.evaluate(async ({script,id})=>{
      const {createBrowserTripStore}=await import('/public/trips.js');
      const {controller}=await import(script);
      window.db=createBrowserTripStore(localStorage,navigator.locks);
      window.lab=controller(localStorage,navigator.locks,async (text,state)=>{
        const result=await validateTurn(text,state);
        if (window.defer) await new Promise(resolve=>{window.resume=resolve;});
        return result;
      });
      lab.select(id);
      document.querySelector('form').onsubmit=async e=>{
        e.preventDefault();
        const output=document.querySelector('output');
        output.value='...';
        window.last=await lab.send(await lab.read(),e.target.elements.turn.value);
        output.value=last.phase;
      };
    },{script,id});
  }
  async function submit(page,text,phase){
    await page.fill('input',text);
    await page.click('button');
    if (phase) await page.waitForFunction(p=>document.querySelector('output').value===p,phase);
    else await page.waitForFunction(()=>!!window.resume);
  }
  const read=page=>page.evaluate(()=>lab.read());
  const choose=(page,type)=>page.evaluate(async type=>{
    const t=await lab.read();
    return (await lab.choose(t,type,type==='withdraw'?(t.candidates??t.holds)[0]:undefined)).phase;
  },type);
  await load(a);
  const control=await a.evaluate(()=>db.create());
  const get=id=>b.evaluate(id=>db.get(id),id);
  for (const pending of [false,true]){
    const state={...initial('b'),budget:cases.price};
    if (pending) state.pendingBudget=cases.pending;
    const seed=await a.evaluate(async state=>{
      const {id}=await db.create();
      lab.select(id);
      return db.saveIntake(id,0,{state,ready:true});
    },state);
    await load(b,seed.id);
    await submit(a,cases.old,'clarify');
    await b.evaluate(async ()=>{window.old=await lab.read();});
    await submit(a,cancel,'dismissed');
    assert.equal(await b.evaluate(async ()=>(await lab.choose(old,'preference')).phase),'stale');
    await load(b,seed.id);
    await submit(b,cases.fresh,'clarify');
    assert.equal(await choose(b,'preference'),'review');
    await submit(a,first,'blocked');
    await submit(b,second,'blocked');
    await submit(a,request,'confirm');
    await load(b,seed.id);
    assert.deepEqual((await read(b)).candidates.map(t=>t.text),[first]);
    assert.equal(await b.evaluate(async ()=>{
      const q=await lab.read();
      return (await lab.choose(q,'withdraw',q.holds[1])).phase;
    }),'stale');
    assert.equal(await a.evaluate(async ([other,id])=>{
      const q=await lab.read();
      lab.select(other);
      lab.select(id);
      return (await lab.choose(q,'withdraw',q.candidates[0])).phase;
    },[control.id,seed.id]),'stale');
    await b.evaluate(async ()=>{window.previous=await lab.read();});
    await submit(a,cancel,'blocked');
    assert.equal(await b.evaluate(async ()=>(await lab.choose(previous,'withdraw',previous.candidates[0])).phase),'stale');
    await submit(a,request,'confirm');
    assert.equal(await b.evaluate(async ()=>(await lab.choose(await lab.read(),'withdraw',previous.candidates[0])).phase),'stale');
    for (const page of [a,b]) await page.evaluate(async ()=>{window.q=await lab.read();});
    const race=await Promise.all([a,b].map(page=>page.evaluate(async ()=>
      (await lab.choose(q,'withdraw',q.candidates[0])).phase)));
    assert.deepEqual(race.sort(),['blocked','stale']);
    await load(b,seed.id);
    assert.deepEqual((await read(b)).holds.map(h=>h.text),[second]);
    await a.evaluate(()=>{window.defer=true;});
    await submit(a,verb+' '+topic+', '+bClock);
    const working=await read(b);
    assert.equal(working.phase,'processing');
    assert.equal((await get(seed.id)).intake.ready,false);
    for (const revision of [working.revision-1,working.revision]){
      assert.equal(await b.evaluate(async ({id,revision,state})=>
        !!await db.setCalendarRange(id,state.start,state.end,revision),{id:seed.id,revision,state}),false);
    }
    await submit(b,cancel,'blocked');
    await a.evaluate(()=>{window.defer=false;resume();});
    await a.waitForFunction(()=>last.phase==='stale');
    await load(a,seed.id);
    assert.deepEqual((await read(a)).holds.map(h=>h.reason),['condition','processing']);
    assert.equal(await choose(a,'withdraw'),'blocked');
    assert.equal(await choose(b,'withdraw'),'dismissed');
    await submit(a,cases.fresh,'clarify');
    assert.equal(await choose(b,'preference'),'review');
    assert.deepEqual((await read(a)).point,cases.expected);
    assert.equal(await choose(a,'preference'),'stale');
    assert.equal(await choose(a,'cancel'),'dismissed');
    assert.equal(await choose(b,'keep'),'kept');
    await load(b,seed.id);
    const after=await get(seed.id);
    assert.deepEqual(after.intake.state,state);
    assert.equal(after.intake.ready,!pending);
    assert.deepEqual(after.draft,seed.draft);
    assert.deepEqual(after.confirmed,seed.confirmed);
    assert.deepEqual(await get(control.id),control);
  }
  console.log(JSON.stringify({chrome:browser.version(),width,pending:[false,true],tabs:2}));
  await context.close();
}
