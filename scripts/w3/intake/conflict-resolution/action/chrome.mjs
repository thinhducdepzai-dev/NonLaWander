import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {initial} from '../../multiturn/score.mjs';
import cases from '../recovery/cases.json' with {type:'json'};
import rows from './contrast.json' with {type:'json'};
import {assess} from './intent.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=new URL('../../../../../',import.meta.url);
const origin='https://actions.test';
const base='/scripts/w3/intake/conflict-resolution/';
const script=base+'cancellation/controller.mjs',prompts=base+'action/prompt.mjs';
const journal=base+'action/dialogue.mjs',session=base+'recovery/session.mjs';
const imports={[base+'recovery/dialogue.mjs']:journal};
const [a,b,x,y,cancel,negative,reference,vague,verb]=rows[0];
const seeds=[a+' nếu '+x,b+' nếu '+x,a+' nếu '+y];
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
      '<section></section><output></output>'});
    if (![script,journal,session,prompts,base+'selection/prompts.mjs'].includes(pathname) && !/^\/public\/[a-z0-9-]+\.js$/.test(pathname))
      return route.abort();
    return route.fulfill({contentType:'text/javascript',path:fileURLToPath(new URL(pathname.slice(1),root))});
  });
  await context.exposeFunction('validateTurn',assess);
  const left=await context.newPage(),right=await context.newPage();
  async function load(page,id){
    if (page.url()===origin+'/') await page.reload();
    else await page.goto(origin);
    await page.evaluate(async ({script,prompts,id})=>{
      const {createBrowserTripStore}=await import('/public/trips.js');
      const {controller}=await import(script);
      const {prompt}=await import(prompts);
      window.db=createBrowserTripStore(localStorage,navigator.locks);
      window.lab=controller(localStorage,navigator.locks,async (text,state)=>{
        const result=await validateTurn(text,state);
        if (window.defer) await new Promise(resolve=>{window.resume=resolve;});
        return result;
      });
      lab.select(id);
      const list=document.querySelector('section');
      function render(q){
        list.replaceChildren();
        for (const item of q.options){
          const button=document.createElement('button');
          button.textContent=q.kind==='withdraw'?'Rút #'+item.revision+' '+item.text:item.label;
          button.onclick=async ()=>{
            const answer=q.answer(item);
            if (!answer) return;
            document.querySelector('output').value='';
            list.replaceChildren();
            const out=await lab.choose(answer.ticket,answer.type??'withdraw',answer.target);
            const next=prompt(out);
            if (next) render(next);
            document.querySelector('output').value=out.phase;
          };
          list.append(button);
        }
      }
      if (id){
        const q=prompt(await lab.read());
        if (q) render(q);
      }
    },{script,prompts,id});
  }
  const send=(page,text)=>page.evaluate(async text=>(await lab.send(await lab.read(),text)).phase,text);
  const read=page=>page.evaluate(()=>lab.read());
  const get=id=>right.evaluate(id=>db.get(id),id);
  const click=async (page,text)=>{
    await page.locator('output').evaluate(el=>{el.value='';});
    await page.locator('button').filter({hasText:text}).click();
    await page.waitForFunction(()=>document.querySelector('output').value);
    return page.locator('output').textContent();
  };
  await load(left);
  const other=await left.evaluate(()=>db.create());
  for (const pending of [false,true]){
    const state={...initial('b'),budget:cases.price};
    if (pending) state.pendingBudget=cases.pending;
    const seed=await left.evaluate(async state=>{
      const {id}=await db.create();
      lab.select(id);
      return db.saveIntake(id,0,{state,ready:true});
    },state);
    const {id}=seed;
    await load(right,id);
    assert.equal(await send(left,cases.old),'clarify');
    await right.evaluate(async ()=>{window.old=await lab.read();});
    assert.equal(await send(left,negative),'action');
    assert.equal(await right.evaluate(async ()=>(await lab.choose(old,'preference')).phase),'stale');
    await load(right,id);
    assert.equal(await right.locator('button').count(),2);
    assert.equal(await click(right,'Chỉ dừng'),'dismissed');
    assert.equal(await send(left,cases.fresh),'clarify');
    assert.equal(await left.evaluate(async ()=>(await lab.choose(await lab.read(),'preference')).phase),'review');
    for (const text of seeds) assert.equal(await send(left,text),'blocked');
    assert.equal(await send(left,vague),'action');
    await load(right,id);
    assert.equal(await right.locator('button').count(),3);
    await right.evaluate(({id,other})=>{lab.select(other);lab.select(id);},{id,other:other.id});
    assert.equal(await click(right,'Chọn điều kiện'),'stale');
    await Promise.all([load(left,id),load(right,id)]);
    const actions=await Promise.all([left,right].map(page=>click(page,'Chọn điều kiện')));
    assert.deepEqual(actions.sort(),['select','stale']);
    assert.deepEqual((await read(left)).holds.map(h=>h.text),seeds);
    await load(right,id);
    assert.equal(await send(left,cancel),'blocked');
    assert.equal(await click(right,seeds[0]),'stale');
    assert.equal(await send(left,reference),'action');
    await load(right,id);
    assert.equal(await click(right,'Chọn điều kiện'),'select');
    await load(left,id);
    for (const page of [left,right]) assert.equal(await page.locator('button').count(),3);
    const race=await Promise.all([left,right].map(page=>click(page,seeds[2])));
    assert.deepEqual(race.sort(),['blocked','stale']);
    await load(right,id);
    const remaining=seeds.filter(s=>s!==seeds[2]);
    assert.deepEqual((await read(right)).holds.map(h=>h.text),remaining);
    assert.equal(await send(right,vague),'action');
    await Promise.all([load(left,id),load(right,id)]);
    assert.equal(await click(left,'Chưa quyết định'),'blocked');
    assert.equal(await click(right,'Chỉ dừng'),'stale');
    remaining.push(vague);
    await load(left,id);
    assert.deepEqual((await read(left)).holds.map(h=>h.text),remaining);
    await left.evaluate(()=>{window.defer=true;});
    const late=send(left,verb+' '+x+', '+a);
    await left.waitForFunction(()=>!!window.resume);
    const working=await read(right);
    assert.equal(working.phase,'processing');
    assert.equal((await get(id)).intake.ready,false);
    for (const revision of [working.revision-1,working.revision]){
      assert.equal(await right.evaluate(async ({id,revision,state})=>
        !!await db.setCalendarRange(id,state.start,state.end,revision),{id,revision,state}),false);
    }
    assert.equal(await send(right,cancel),'blocked');
    await left.evaluate(()=>{window.defer=false;resume();});
    assert.equal(await late,'stale');
    await load(left,id);
    const after=await get(id);
    const final=await read(left);
    assert.deepEqual(final.holds.slice(0,-1).map(h=>h.text),remaining);
    assert.equal(final.holds.at(-1).reason,'processing');
    assert.equal(final.candidates,undefined);
    assert.deepEqual(after.intake.state,state);
    assert.deepEqual(after.draft,seed.draft);
    assert.deepEqual(after.confirmed,seed.confirmed);
    assert.deepEqual(await get(other.id),other);
  }
  console.log(JSON.stringify({chrome:browser.version(),width,pending:[false,true],tabs:2}));
  await context.close();
}
