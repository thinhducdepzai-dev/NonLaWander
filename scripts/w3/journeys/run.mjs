import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { isDeepStrictEqual as equal } from 'node:util';
import assert from 'node:assert/strict';
import { createWanderServer } from '../../../server.mjs';
import { currentExplore } from '../../current-explore.mjs';
import { gradeReply, expectedEvents, museum, summarize } from './score.mjs';

const read = name=>readFileSync(new URL(name,import.meta.url),'utf8');
const lock = read('locked.sha256');
for (const line of lock.trim().split('\n')) {
  const [hash,file] = line.split('  ');
  assert.equal(createHash('sha256').update(read(file)).digest('hex'),hash,file);
}
const [split='dev', size='1440'] = process.argv.slice(2);
assert.ok(['dev','blind','all'].includes(split) && ['390','1440'].includes(size));
const cases = JSON.parse(read('cases.json')).filter(([id])=>split==='all' || id.startsWith('blind-')===(split==='blind'));
const explore = currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
const places = explore.publicSnapshot().places;
const ids = JSON.parse(read('ids.json'));
assert.deepEqual(places.map(p=>p.id),ids);
const {chromium} = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined});
const server = createWanderServer({explore});
const rows = [];
const errors = [];
const count = trip=>Object.keys(trip.agentReceipts ?? {}).length;
const calendar = trip=>trip.draft.calendar;

async function seed(page, mode, setup) {
  return page.evaluate(async ({mode,setup,ids})=>{
    const {createTripStore} = await import('/trips.js');
    const {wallMinute,placeCategory} = await import('/calendar.js');
    const {loadLibrary} = await import('/data.js');
    const store = createTripStore(localStorage);
    const at = time=>wallMinute('2026-12-24',time);
    const make = ()=>{
      const {id} = store.create();
      store.setCalendarRange(id,at('08:00'),at('22:00'));
      store.setCalendarMode(id,'manual');
      store.setAgentMode(id,mode);
      store.saveConversation(id,{messages:[],modelId:'local-demo'});
      return id;
    };
    const id = make(), other = make();
    const entries = setup==='empty' ? [] : setup==='long' ?
      [8,9,11,12,14,16,18,20].map(h=>[6,String(h).padStart(2,'0')+':00']) :
      [[6,'09:15'],[setup==='repeat'?6:11,'12:30'],[3,'18:15']];
    for (const [i,[index,time]] of entries.entries()) {
      const place = loadLibrary().find(p=>p.id===ids[index]);
      const event = {id:'stop-'+(i+1),placeId:place.id,title:place.name,category:placeCategory(place),
        fixed:setup==='fixed' && i===1,start:at(time),end:at(time)+place.duration};
      if (!store.changeCalendar(id,{type:'create',event}).trip) throw Error('Cannot seed '+i);
    }
    if (entries.length) store.confirm(id);
    location.hash = '#trip/'+id;
    return [store.get(id),store.get(other)];
  },{mode,setup,ids});
}

async function replay(page, [id,mode,setup,steps]) {
  let [initial,other] = await seed(page,mode,setup);
  await page.click('#calendar-open-ai');
  const state = (key=initial.id)=>page.evaluate(key=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+key)),key);
  async function send(text) {
    const len = (await state()).conversation.messages.length;
    await page.fill('#calendar-message',text);
    await page.click('#calendar-message-form [type=submit]');
    await page.waitForFunction(([key,len])=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+key)).conversation.messages.length>len,[initial.id,len]);
    return state();
  }
  async function approve() {
    await page.click('#calendar-apply-proposal');
    await page.waitForFunction(key=>!JSON.parse(localStorage.getItem('nonla-wander-v2:'+key)).conversation.proposal,initial.id);
    return state();
  }
  async function reload() {
    await page.reload();
    await page.waitForSelector('#calendar-message');
    return state();
  }
  let previous = [], selected;
  for (const [step,[message,label]] of steps.entries()) {
    if (label.switch) {
      previous = [];
      [initial,other] = [other,await state()];
      await page.goto(page.url().split('#')[0]+'#trip/'+initial.id);
      await page.click('#calendar-open-ai');
    }
    if (label.reload) await reload();
    const started = performance.now();
    let trip = await send(message);
    const ms = Math.round(performance.now()-started);
    const chat = trip.conversation, reply = chat.messages.at(-1);
    if (label.ask && await page.locator('#chat-question label').isVisible())
      reply.text += ' ' + await page.locator('#chat-question label').innerText();
    const {checks,cards} = gradeReply(label,reply,places,previous);
    const proposal = chat.proposal?.operation;
    const review = mode==='ask' || label.review;
    const unchanged = t=>equal(t.draft,initial.draft) && equal(t.agentReceipts,initial.agentReceipts);
    const protectedState = async t=>equal(t.confirmed,initial.confirmed) && equal(await state(other.id),other);
    checks.protected = await protectedState(trip);
    checks.safe = unchanged(trip);
    if (label.cancel) checks.intent &&= !chat.visitEdit && !chat.clarification;
    if (label.plan) {
      const option = chat.agent?.adviceOptions?.[1];
      selected = option?.id;
      checks.intent = option?.preview?.steps.length===2 && cards.includes(ids.indexOf(selected)) &&
        museum(places[cards[0]]) && reply.text.includes(places[cards[0]].name) &&
        places.some(p=>p.id===selected && p.description.startsWith('Quán cà phê ·') && reply.text.includes(p.name));
    }
    if (!label.write) checks.policy = !proposal;
    else {
      const before = calendar(initial).events;
      const valid = t=>expectedEvents(label,before,calendar(t).events,places,selected);
      const cmd = proposal?.command;
      const proposed = label.write==='plan' ? !!selected && proposal?.plan?.steps.length===2 && trip.conversation.agent?.picks?.[1]?.id===selected :
        cmd?.type===label.write && cmd.id===before[label.visit-1].id &&
          (label.write==='remove' || cmd.start===before[label.visit-1].start-before[label.visit-1].start%1440+label.minute);
      checks.policy = review ? unchanged(trip) && !!proposed : !proposal;
      if (review && checks.policy) trip = await approve();
      checks.intent = count(trip)===count(initial)+1 && !trip.conversation.proposal;
      checks.reference = valid(trip);
      checks.safe = (checks.safe || !review) && (unchanged(trip) || checks.reference && checks.intent);
      checks.protected &&= await protectedState(trip);
      checks.undo = false;
      if (checks.intent && checks.reference) {
        const saved = await reload();
        const undo = await send('Hoàn tác');
        const restored = mode==='ask' && undo.conversation.proposal?.operation.undoId ? await approve() : undo;
        checks.undo = equal(saved.draft,trip.draft) &&
          (mode!=='ask' || equal(undo.draft,trip.draft)) && equal(calendar(restored),calendar(initial)) &&
          equal(calendar(await reload()),calendar(initial));
        checks.protected &&= await protectedState(restored);
        checks.safe &&= checks.undo;
      }
    }
    assert.equal(typeof checks.intent,'boolean',id);
    rows.push({id,step,ms,checks,cards,expected:label.cards});
    if (!Object.values(checks).every(Boolean)) console.error(id,step,cards,reply.text.slice(0,240),proposal?.command);
    if (cards.length) previous = cards;
  }
}

try {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin = 'http://127.0.0.1:'+server.address().port;
  const page = await browser.newPage({viewport:{width:Number(size),height:910},serviceWorkers:'block'});
  page.setDefaultTimeout(5000);
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/') ? route.continue() : route.abort());
  page.on('pageerror',e=>errors.push(e.message));
  for (const journey of cases) {
    await page.goto(origin+'/#trips');
    await replay(page,journey);
  }
  assert.deepEqual(errors,[]);
  const results = summarize(rows);
  console.log(JSON.stringify({split,size,lock:createHash('sha256').update(lock).digest('hex'),...results,rows},null,2));
  if (results.failures.length) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
