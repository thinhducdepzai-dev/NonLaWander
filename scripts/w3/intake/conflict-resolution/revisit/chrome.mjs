import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {initial} from '../../multiturn/score.mjs';
import cases from '../recovery/cases.json' with {type:'json'};
import rows from './contrast.json' with {type:'json'};
import {assess} from './intent.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=new URL('../../../../../',import.meta.url);
const origin='https://revisit.test';
const base='/scripts/w3/intake/conflict-resolution/';
const script=base+'revisit/controller.mjs',prompts=base+'revisit/review.mjs';
const journal=base+'revisit/dialogue.mjs',session=base+'recovery/session.mjs';
const imports={[base+'recovery/dialogue.mjs']:journal};
const [a,b,x,y,negative,reference,vague,veto,,verb]=rows[0];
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
    if (![script,journal,session,prompts].includes(pathname) && !/^\/public\/[a-z0-9-]+\.js$/.test(pathname))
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
      const {guess}=await import(prompts);
      window.db=createBrowserTripStore(localStorage,navigator.locks);
      window.lab=controller(localStorage,navigator.locks,async (text,state)=>{
        const result=await validateTurn(text,state);
        if (window.defer) await new Promise(resolve=>{window.resume=resolve;});
        return result;
      });
      lab.select(id);
      const list=document.querySelector('section');
      function button(label,choose){
        const el=document.createElement('button');
        el.textContent=label;
        el.onclick=async ()=>{
          const result=await choose();
          if (result?.options) render(result);
          else list.replaceChildren();
          document.querySelector('output').value=result?.kind??result?.phase??'invalid';
        };
        list.append(el);
      }
      function render(q){
        list.replaceChildren();
        const text=document.createElement('pre');
        text.textContent=q.source;
        list.append(text);
        if (q.suggestion) list.append('Gợi ý từ “'+q.suggestion.quote+'”. ');
        if (q.kind==='confirm'){
          const effect=document.createElement('p');
          effect.textContent=q.action==='cancel'?'Dừng lời nhờ, giữ nguyên điều kiện':
            'Rút điều kiện #'+q.targetRevision+' · '+q.target;
          list.append(effect);
        }
        for (const option of q.options) button(option.label,()=>q.choose(option));
      }
      if (id){
        const ticket=await lab.read();
        if (ticket.phase==='blocked'){
          for (const source of ticket.holds) button('Xem #'+source.revision+' · '+source.text,
            ()=>lab.open(ticket,source,guess(source.text)));
        }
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
    assert.equal(await send(left,negative),'blocked');
    assert.equal(await right.evaluate(async ()=>(await lab.choose(old,'preference')).phase),'stale');
    await load(right,id);
    assert.equal(await click(right,negative),'action');
    assert.equal(await right.locator('pre').textContent(),negative);
    assert.equal(await click(right,'Dừng lời nhờ'),'confirm');
    assert.equal(await click(right,'Xác nhận'),'dismissed');
    assert.equal(await send(left,cases.fresh),'clarify');
    assert.equal(await left.evaluate(async ()=>(await lab.choose(await lab.read(),'preference')).phase),'review');
    for (const text of seeds) assert.equal(await send(left,text),'blocked');
    assert.equal(await send(left,vague),'blocked');
    await load(right,id);
    assert.equal(await click(right,vague),'action');
    assert.equal(await click(right,'Dừng lời nhờ'),'confirm');
    assert.equal(await click(right,'Quay lại'),'action');
    assert.equal(await click(right,'Chọn điều kiện'),'target');
    assert.equal(await click(right,seeds[0]),'confirm');
    assert.equal(await click(right,'Quay lại'),'target');
    assert.equal(await click(right,seeds[1]),'confirm');
    assert.equal(await click(right,'Giữ nguyên và đóng'),'closed');
    await load(right,id);
    assert.deepEqual((await read(right)).holds.map(h=>h.text),[...seeds,vague]);
    await click(right,vague);
    await click(right,'Dừng lời nhờ');
    await right.evaluate(({id,other})=>{lab.select(other);lab.select(id);},{id,other:other.id});
    assert.equal(await click(right,'Xác nhận'),'stale');
    async function prepare(page){
      await load(page,id);
      assert.equal(await click(page,vague),'action');
      assert.equal(await click(page,'Chọn điều kiện'),'target');
      assert.equal(await click(page,seeds[1]),'confirm');
      assert.ok((await page.locator('p').textContent()).endsWith(seeds[1]));
    }
    await Promise.all([prepare(left),prepare(right)]);
    const race=await Promise.all([left,right].map(page=>click(page,'Xác nhận')));
    assert.deepEqual(race.sort(),['blocked','stale']);
    await load(right,id);
    const remaining=[seeds[0],seeds[2]];
    assert.deepEqual((await read(right)).holds.map(h=>h.text),remaining);
    assert.equal(await send(right,reference),'blocked');
    remaining.push(reference);
    await load(right,id);
    await click(right,reference);
    await click(right,'Chọn điều kiện');
    await click(right,seeds[0]);
    await left.evaluate(()=>{window.defer=true;});
    const late=send(left,verb+' '+x+', '+a);
    await left.waitForFunction(()=>!!window.resume);
    assert.equal(await click(right,'Xác nhận'),'stale');
    const working=await read(right);
    assert.equal(working.phase,'processing');
    assert.equal((await get(id)).intake.ready,false);
    for (const revision of [working.revision-1,working.revision]){
      assert.equal(await right.evaluate(async ({id,revision,state})=>
        !!await db.setCalendarRange(id,state.start,state.end,revision),{id,revision,state}),false);
    }
    assert.equal(await send(right,veto),'blocked');
    await left.evaluate(()=>{window.defer=false;resume();});
    assert.equal(await late,'stale');
    await load(left,id);
    assert.equal(await click(left,veto),'read');
    assert.equal(await left.locator('pre').textContent(),veto);
    assert.equal(await left.locator('button').count(),1);
    const after=await get(id);
    const final=await read(left);
    assert.deepEqual(final.holds.slice(0,-2).map(h=>h.text),remaining);
    assert.equal(final.holds.at(-2).reason,'processing');
    assert.equal(final.holds.at(-1).text,veto);
    assert.equal(final.candidates,undefined);
    assert.deepEqual(after.intake.state,state);
    assert.deepEqual(after.draft,seed.draft);
    assert.deepEqual(after.confirmed,seed.confirmed);
    assert.deepEqual(await get(other.id),other);
  }
  console.log(JSON.stringify({chrome:browser.version(),width,pending:[false,true],tabs:2}));
  await context.close();
}
