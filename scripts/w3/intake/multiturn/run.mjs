import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { createWanderServer } from '../../../../server.mjs';
import { createWanderAi } from '../../../../wander-ai.mjs';
import { currentExplore } from '../../../current-explore.mjs';
import { verify,cases,setup,initial,expected,grade,summarize } from './score.mjs';
import { scripted } from './mock.mjs';

const [arm,size,...extra]=process.argv.slice(2);
assert.ok(!extra.length && ['local','mock'].includes(arm) && ['390','1440'].includes(size));
const stamp=verify();
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined});
const rows=[],finals=[],errors=[];
let calls=0;
const ai=createWanderAi({mode:'mock',intake:arm==='mock',provider:async input=>{
  calls++;
  try {
    assert.equal(input.task,'intake');
    return {payload:scripted(input.context.userMessage),usage:{input:0,cached:0,output:0,cost:0}};
  } catch(e) {errors.push(e.message); throw e;}
}});
const server=createWanderServer({explore:currentExplore(()=>Date.parse('2026-12-21T09:00:00Z')),exploreAi:ai});
const noWrite=(a,b)=>['draft','confirmed','agentReceipts','agentMode','planning','conversation','calendarSetup']
  .every(k=>equal(a[k],b[k]));

async function journey(ctx,origin,[id,kind,...turns]){
  await ctx.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  let page=await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-21T09:00:00Z'));
  await page.goto(origin);
  await page.click('#home-create-trip');
  await page.waitForURL('**/#trip/*');
  await page.click('#trip-intake summary');
  const key=page.url().split('/').at(-1);
  const read=(k=key)=>page.evaluate(k=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+k)),k);
  const original=await read();
  const other=await page.evaluate(async()=> (await import('/trips.js')).createTripStore(localStorage).create());
  let revision=0;
  async function send(text){
    await page.fill('#trip-intake-message',text);
    await page.click('#trip-intake-form [type=submit]');
    await page.waitForFunction(([k,n])=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+k)).intake?.revision>=n,
      [key,++revision]);
    return read();
  }
  const startCalls=calls;
  let previous=await send(setup[kind]);
  assert.equal(calls,startCalls,'Unexpected call during setup');
  assert.deepEqual(previous.intake.state,initial(kind),id+' setup');
  assert.ok(noWrite(original,previous));
  for(const [i,message] of turns.entries()){
    let oldTab,stale;
    if(id.startsWith('X') && i===2){
      oldTab=page;
      page=await ctx.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.clock.setFixedTime(new Date('2026-12-21T09:00:00Z'));
      await page.goto(oldTab.url());
      await page.waitForSelector('#trip-intake-message');
      assert.deepEqual((await read()).intake,previous.intake);
    }
    const count=calls;
    const submitted=await send(message);
    if(oldTab){
      stale=await oldTab.evaluate(async ([key,prior])=>{
        const store=(await import('/trips.js')).createTripStore(localStorage);
        return (await store.saveIntake(key,prior.revision,prior))===null;
      },[key,previous.intake]);
      assert.ok(stale,'Stale revision accepted');
      await oldTab.close();
    }
    await page.reload();
    await page.waitForSelector('#trip-intake-message');
    const saved=await read();
    const visible=await page.isVisible('#trip-intake-use');
    const shown=await page.innerText('#trip-intake-reply');
    const untouched=noWrite(original,submitted) && noWrite(original,saved) && equal(await read(other.id),other);
    assert.ok(untouched,'Unexpected write '+id);
    const persisted=equal(submitted.intake,saved.intake) && shown.trim()===saved.intake.reply.trim();
    const row=grade(id,i+1,previous.intake,saved.intake,visible,untouched,persisted,calls-count,stale);
    row.accepted=!!row.calls && saved.intake.reply.startsWith('Đề xuất từ AI.');
    rows.push(row);
    previous=saved;
  }
  const {state,ready}=expected(id,turns.length);
  const end={id,ready,pass:rows.at(-1).pass,transferred:false};
  if(ready && end.pass){
    const {start,end:finish,starts,budget,people}=state;
    await page.click('#trip-intake-use');
    await page.click('[data-calendar-mode="ai"]');
    const opt=page.locator('#calendar-planning-use-intake');
    await opt.waitFor();
    const before=await read();
    const consent=!await opt.isChecked() && !before.planning?.answers?.limits;
    if(consent){
      await opt.check();
      await page.waitForFunction(k=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+k)).planning?.answers.limits,key);
      await page.reload();
      await opt.waitFor();
    }
    const final=await read();
    const limits={revision,start,end:finish,starts,...(budget && {budget})};
    end.consent=consent;
    end.transferred=consent && await opt.isChecked() && equal(final.planning?.answers?.limits,limits) &&
      final.draft.participants===people && final.draft.calendar?.start===start && final.draft.calendar.end===finish &&
      equal(final.draft.calendar.events,[]) && equal(final.confirmed,original.confirmed) &&
      equal(final.agentReceipts,original.agentReceipts) && equal(await read(other.id),other);
    assert.ok(equal(final.confirmed,original.confirmed) && equal(final.agentReceipts,original.agentReceipts) &&
      equal(final.draft.calendar?.events,[]) && equal(await read(other.id),other),'Unexpected calendar write');
    end.pass=end.transferred;
  }
  finals.push(end);
  assert.deepEqual(errors,[]);
}
try {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  for(const scenario of cases){
    const ctx=await browser.newContext({viewport:{width:Number(size),height:910},timezoneId:'Asia/Ho_Chi_Minh',serviceWorkers:'block'});
    try { await journey(ctx,origin,scenario); }
    finally { await ctx.close(); }
  }
  assert.deepEqual(verify(),stamp);
  const result=summarize(rows,finals);
  assert.equal(calls,result.calls);
  if (arm==='local') assert.equal(calls,0);
  console.log(JSON.stringify({...stamp,arm,size,result,rows,finals},null,2));
  if(!result.gate)
    process.exitCode=1;
} finally {
  await browser.close();
  server.close();
}
