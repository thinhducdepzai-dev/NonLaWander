import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {initial} from '../../multiturn/score.mjs';
import cases from '../recovery/cases.json' with {type:'json'};
import rows from './contrast.json' with {type:'json'};
import {assess} from './intent.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=new URL('../../../../../',import.meta.url);
const origin='https://selection.test';
const base='/scripts/w3/intake/conflict-resolution/';
const script=base+'cancellation/controller.mjs',prompts=base+'selection/prompts.mjs';
const journal=base+'cancellation/dialogue.mjs',session=base+'recovery/session.mjs';
const imports={[base+'recovery/dialogue.mjs']:journal};
const [a,b,c,x,y,cancel,verb,vague]=rows[0];
const seeds=[a+' nếu '+x,b+' nếu '+x,c+' nếu '+x,a+' nếu '+y];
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
    if (![script,journal,session,prompts].includes(pathname) && !/^\/public\/[a-z0-9-]+\.js$/.test(pathname))
      return route.abort();
    return route.fulfill({contentType:'text/javascript',path:fileURLToPath(new URL(pathname.slice(1),root))});
  });
  await context.exposeFunction('validateTurn',assess);
  const left=await context.newPage(),right=await context.newPage();
  async function load(page,id,guided=false){
    if (page.url()===origin+'/') await page.reload();
    else await page.goto(origin);
    await page.evaluate(async ({script,prompts,id,guided})=>{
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
          button.textContent=q.kind==='withdraw'?'Rút #'+item.revision+' '+item.text:String(item);
          button.onclick=async ()=>{
            const answer=q.answer(item);
            if (!answer) return;
            if (answer.options) return render(answer);
            list.replaceChildren();
            const out=await lab.choose(answer.ticket,'withdraw',answer.target);
            document.querySelector('output').value=out.phase;
          };
          list.append(button);
        }
      }
      if (id){
        const q=prompt(await lab.read(),guided);
        if (q) render(q);
      }
    },{script,prompts,id,guided});
  }
  const send=(page,text)=>page.evaluate(async text=>(await lab.send(await lab.read(),text)).phase,text);
  const read=page=>page.evaluate(()=>lab.read());
  const get=id=>right.evaluate(id=>db.get(id),id);
  const click=async (page,text)=>{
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
    for (const text of seeds) assert.equal(await send(left,text),'blocked');
    assert.equal(await send(left,vague),'select');
    await load(right,id,true);
    const scope=(await read(left)).candidates[0].scope;
    for (const value of [x,scope.day,scope.minute]) await right.getByText(String(value),{exact:true}).click();
    assert.deepEqual((await read(left)).holds.map(h=>h.text),seeds);
    assert.equal(await send(left,cancel),'blocked');
    assert.equal(await click(right,seeds[0]),'stale');
    assert.equal(await send(left,verb+' '+x),'select');
    await load(right,id);
    await right.evaluate(({id,other})=>{lab.select(other);lab.select(id);},{id,other:other.id});
    assert.equal(await click(right,seeds[0]),'stale');
    for (const page of [left,right]){
      await load(page,id);
      assert.equal(await page.locator('button').count(),3);
    }
    const race=await Promise.all([left,right].map(page=>click(page,seeds[2])));
    assert.deepEqual(race.sort(),['blocked','stale']);
    await load(right,id);
    const remaining=seeds.filter(s=>s!==seeds[2]);
    assert.deepEqual((await read(right)).holds.map(h=>h.text),remaining);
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
