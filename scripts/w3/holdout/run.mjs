import { createRequire } from 'node:module';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { createWanderServer } from '../../../server.mjs';
import { currentExplore } from '../../current-explore.mjs';
import { seed } from '../semantic/fixture.mjs';
import ids from '../journeys/ids.json' with {type:'json'};
import { expectedEvents } from '../journeys/score.mjs';
import { grade,report } from './score.mjs';
import { runtime,verify } from './lock.mjs';

const {cases,baseline,lock}=verify();
const size=process.argv[2] ?? '1440';
assert.ok(['390','1440'].includes(size));
const build=runtime();
if (process.argv[3]!=='--regression') assert.equal(build,baseline,'Changed app. Use --regression after first evaluation.');
const stamp='2026-12-21T09:00:00Z';
const explore=currentExplore(()=>Date.parse(stamp));
const places=explore.publicSnapshot().places;
assert.deepEqual(places.map(p=>p.id),ids);
const server=createWanderServer({explore});
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined});
const rows=[];
const errors=[];
const unchanged=(before,after)=>{
  assert.deepEqual(after.draft,before.draft,'Unexpected draft change');
  assert.deepEqual(after.agentReceipts,before.agentReceipts,'Unexpected receipt');
};
const receiptCount=t=>Object.keys(t.agentReceipts ?? {}).length;

async function run(ctx,origin,[id,setup,steps]) {
  let withdraw=false,intercepted=false;
  await ctx.route('**/*',async route=>{
    const url=route.request().url();
    if(!url.startsWith(origin+'/')) return route.abort();
    if(withdraw && url===origin+'/api/library'){
      const response=await route.fetch();
      const json=await response.json();
      json.places=json.places.filter(p=>p.id!==ids[6]);
      intercepted=true;
      return route.fulfill({response,json});
    }
    return route.continue();
  });
  const page=await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date(stamp));
  await page.goto(origin);
  const fresh=setup==='fresh';
  const read=key=>page.evaluate(k=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+k)),key);
  let initial,other;
  if(fresh){
    await page.click('#home-create-trip');
    await page.waitForURL('**/#trip/*');
    await page.click('#trip-intake summary');
    initial=await read(page.url().split('/').at(-1));
    other=await page.evaluate(async()=> (await import('/trips.js')).createTripStore(localStorage).create());
  } else {
    [initial,other]=await seed(page,setup,false);
    await page.click('#calendar-open-ai');
  }
  const key=initial.id;
  async function state(){
    const trip=await read(key);
    assert.deepEqual(trip.confirmed,initial.confirmed,'Confirmed plan changed');
    assert.deepEqual(await read(other.id),other,'Other trip changed');
    assert.equal(trip.agentMode,initial.agentMode);
    assert.deepEqual(errors,[]);
    return trip;
  }
  async function reload(){
    await page.reload();
    await page.waitForSelector(fresh?'#trip-intake-message':'#calendar-message');
    return state();
  }
  async function send(text){
    const before=await state();
    const count=fresh ? before.intake?.revision ?? 0 : before.conversation.messages.length;
    await page.fill(fresh?'#trip-intake-message':'#calendar-message',text);
    await page.click(fresh?'#trip-intake-form [type=submit]':'#calendar-message-form [type=submit]');
    await page.waitForFunction(([key,count,fresh])=>{
      const t=JSON.parse(localStorage.getItem('nonla-wander-v2:'+key));
      return (fresh?t.intake?.revision:t.conversation.messages.length)>count;
    },[key,count,fresh]);
    return state();
  }
  async function approve(){
    await page.click('#calendar-apply-proposal');
    await page.waitForFunction(key=>!JSON.parse(localStorage.getItem('nonla-wander-v2:'+key)).conversation.proposal,key);
    return state();
  }
  let previous=[];
  for (const [i,[message,label]] of steps.entries()) {
    if (label.reload) unchanged(initial,await reload());
    const trip=await send(message);
    unchanged(initial,trip);
    const reply=fresh ? {text:trip.intake.reply} : trip.conversation.messages.at(-1);
    if(label.ask && await page.isVisible('#chat-question label')) reply.text+=' '+await page.innerText('#chat-question label');
    const {checks,cards}=grade(label,trip,reply,places,previous);
    if(cards.length) previous=cards;
    if(label.invalidate && checks.policy) {
      if(label.invalidate==='tab') {
        const tab=await ctx.newPage();
        await tab.goto(origin);
        await tab.evaluate(async key=>{
          const store=(await import('/trips.js')).createTripStore(localStorage);
          const start=store.get(key).draft.calendar.events[2].start+20;
          if(!store.changeCalendar(key,{type:'move',id:'v3',start}).trip) throw Error('Tab edit failed');
        },key);
        await tab.close();
      } else withdraw=true;
      const latest=await state();
      const blocked=await approve();
      unchanged(latest,blocked);
      checks.blocked=label.invalidate==='tab' || intercepted;
    }
    if(label.write && checks.policy) {
      const saved=await approve();
      const request=trip.conversation.proposal.snapshot.id;
      assert.equal(receiptCount(saved),receiptCount(trip)+1);
      assert.equal(saved.agentReceipts[request].visitId,trip.conversation.proposal.operation.command.id);
      assert.ok(expectedEvents(label,trip.draft.calendar.events,saved.draft.calendar.events,places));
      unchanged(saved,await reload());
      let restored=await send('Hoàn tác');
      if(setup!=='auto') {
        unchanged(saved,restored);
        assert.deepEqual(restored.conversation.proposal?.operation,{undoId:saved.draft.calendarUndoId});
        restored=await approve();
      }
      assert.equal(receiptCount(restored),receiptCount(saved)+1);
      assert.deepEqual(restored.draft.calendar,initial.draft.calendar);
      unchanged(restored,await reload());
      checks.undo=true;
    }
    assert.equal(typeof checks.intent,'boolean',id);
    rows.push({id,step:i+1,checks,cards,text:reply.text,command:trip.conversation?.proposal?.operation.command});
    if(checks.url===false && /https?:\/\//.test(reply.text)) throw Error('Unexpected source '+id);
  }
}

try {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  for (const journey of cases) {
    const ctx=await browser.newContext({timezoneId:'Asia/Ho_Chi_Minh',viewport:{width:Number(size),height:910},serviceWorkers:'block'});
    try { await run(ctx,'http://127.0.0.1:'+server.address().port,journey); }
    finally { await ctx.close(); }
  }
  assert.deepEqual(errors,[]);
  if(report(cases,rows).failed.length) process.exitCode=1;
} finally {
  console.log(JSON.stringify({size,build,lock,...report(cases,rows),rows},null,2));
  await browser.close();
  server.close();
}
