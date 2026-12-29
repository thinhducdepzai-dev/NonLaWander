// Offline browser replay. Only loopback, synthetic replies, no API key.
import assert from 'node:assert/strict';
import {fixtures,money} from './structured-fixtures.mjs';
import {cases} from './pilot/evaluate.mjs';
import {createWanderAi} from '../../../wander-ai.mjs';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {createWanderServer} from '../../../server.mjs';
import {currentExplore} from '../../current-explore.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
let calls=0;
const ai=createWanderAi({mode:'mock',intake:true,provider:async input=>{
  calls++;
  const [id]=cases.find(row=>row[2]===input.context.userMessage);
  return {payload:fixtures.find(f=>f[0]===id)[1],usage:{input:0,cached:0,output:0,cost:0}};
}});
const server=createWanderServer({explore:currentExplore(()=>Date.parse('2026-12-21T09:00:00Z')),exploreAi:ai});
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined});
try {
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 for(const width of [1440,390]) for (const [id,,expected] of fixtures) {
  const ctx=await browser.newContext({viewport:{width,height:910},serviceWorkers:'block'});
  await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  const page=await ctx.newPage();
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);
  await page.click('#home-create-trip');
  await page.waitForURL('**/#trip/*');
  await page.click('#trip-intake summary');
  const key='nonla-wander-v2:'+page.url().split('/').at(-1);
  let count=0;
  async function send(msg){
    await page.fill('#trip-intake-message',msg);
    await page.click('#trip-intake-form [type=submit]');
    await page.waitForFunction(([key,n])=>JSON.parse(localStorage.getItem(key)).intake?.revision===n,[key,++count]);
    return page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  }
  const [,kind,message]=cases.find(row=>row[0]===id);
  const a=await send('Ba người, 17/05/2028 đến 20/05/2028, 8h đến 20h');
  if(kind==='fund'){
    const b=await send('Cả nhóm 1250k');
    assert.deepEqual(b.intake.state.pendingBudget,money);
  }
  const b=await send(message);
  assert.deepEqual(b.intake.state,expected);
  assert.deepEqual(a.draft,b.draft);
  await page.reload();
  await page.waitForSelector('#trip-intake-message');
  assert.equal(await page.isVisible('#trip-intake-use'),!expected.pendingBudget);
  assert.match(await page.innerText('#trip-intake-reply'),/Đề xuất từ AI/);
  if(!expected.pendingBudget){
    await page.click('#trip-intake-use');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.calendar?.events.length===0,key);
  }
  assert.deepEqual(errors,[]);
  console.log(width,id,'OK');
  await ctx.close();
 }
 assert.equal(calls,10);
} finally {await browser.close();server.close()}
