// Collect public Demo responses for independent review. No grading by the agent.
import { createRequire } from 'node:module';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { createWanderServer } from '../../../server.mjs';
import { currentExplore } from '../../current-explore.mjs';
import ids from '../journeys/ids.json' with {type:'json'};
import { journeys, verify } from './score.mjs';

verify();
const {chromium} = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined});
const server = createWanderServer({explore:currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'))});
try {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin = 'http://127.0.0.1:'+server.address().port;
  for (const [id,setup,steps] of journeys.filter(([id])=>id.startsWith('E'))) {
    assert.equal(steps.length,1);
    const page = await browser.newPage({viewport:{width:1440,height:910},serviceWorkers:'block'});
    page.setDefaultTimeout(6000);
    await page.route('**/*',r=>r.request().url().startsWith(origin+'/') ? r.continue() : r.abort());
    await page.goto(origin+'/#trips');
    const [initial,control] = await page.evaluate(async ({setup,ids})=>{
      const {createTripStore} = await import('/trips.js');
      const {wallMinute,placeCategory} = await import('/calendar.js');
      const {loadLibrary} = await import('/data.js');
      const store = createTripStore(localStorage);
      const at = time=>wallMinute('2026-12-24',time);
      const {id} = store.create(), other = store.create();
      store.setCalendarRange(id,at('08:00'),at('22:00'));
      store.setCalendarMode(id,'manual');
      store.setAgentMode(id,'ask');
      if (setup==='day') {
        for (const [i,time] of ['09:15','12:30','18:15'].entries()) {
          const place = loadLibrary().find(p=>p.id===ids[[6,11,3][i]]);
          const event = {id:'v'+(i+1),placeId:place.id,title:place.name,category:placeCategory(place),
            fixed:false,start:at(time),end:at(time)+place.duration};
          if (!store.changeCalendar(id,{type:'create',event}).trip) throw Error('Seed failed');
        }
        store.confirm(id);
      }
      store.saveConversation(id,{messages:[],modelId:'local-demo'});
      location.hash='#trip/'+id;
      return [store.get(id),other];
    },{setup,ids});
    const get = key=>page.evaluate(key=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+key)),key);
    await page.click('#calendar-open-ai');
    await page.fill('#calendar-message',steps[0][0]);
    await page.click('#calendar-message-form [type=submit]');
    await page.waitForFunction(key=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+key)).conversation.messages.length>=2,initial.id);
    const after = await get(initial.id), chat = after.conversation, reply = chat.messages.at(-1);
    const command = chat.proposal?.operation.command;
    console.log(JSON.stringify({id,text:reply.text,cards:reply.agentPlaces?.map(key=>ids.indexOf(key)),
      form:chat.clarification?.steps?.[0]?.label,proposal:!!chat.proposal,command,impact:chat.proposal?.impact}));
    assert.deepEqual(initial.draft,after.draft);
    assert.deepEqual(initial.confirmed,after.confirmed);
    assert.deepEqual(initial.agentReceipts,after.agentReceipts);
    assert.deepEqual(await get(control.id),control);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
