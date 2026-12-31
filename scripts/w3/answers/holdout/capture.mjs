import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { isDeepStrictEqual as equal } from 'node:util';
import { createWanderServer } from '../../../../server.mjs';
import { currentExplore } from '../../../current-explore.mjs';
import { beginTripAgent, runTripAgent } from '../../../../public/trip-agent.js';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const ids=JSON.parse(read('../../journeys/ids.json'));
const width=Number(process.argv[2]);
assert.ok([1440,390].includes(width));
const preflight=process.argv[3]==='fixture';
if (!preflight) {
  for (const row of read('locked.sha256').trim().split('\n')) {
    const [hash,file]=row.split('  ');
    assert.equal(createHash('sha256').update(read(file)).digest('hex'),hash,file);
  }
}
const {journeys,mock}=preflight ? {journeys:[{id:'test',cards:[11,3,6],steps:[]}],mock:[]} :
  JSON.parse(read('cases.json'));
const explore=currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
const places=explore.publicSnapshot().places;
assert.deepEqual(places.map(p=>p.id),ids);
const url=key=>'https://example.org/'+key;
function expected([i,type]) {
  const p=places[i];
  const link=({
    map:p.explore.url,ref:p.explore.reference?.url,
    fare:p.sandboxEvidence?.find(f=>f.field==='price')?.url,
    quiet:p.explore.features?.find(f=>f.id==='quiet')?.url,
    threads:'https://www.threads.com/search?'+new URLSearchParams({q:p.name+' '+p.address}),
  })[type];
  assert.ok(link,type+' @'+i);
  return link;
}
const urls=text=>text.match(/https?:\/\/\S+/gu) ?? [];
async function price({q,mode,links}) {
  const checkedOn='2026-11-12';
  const fact=(key,amount)=>({url:url(key),amount,checkedOn});
  const place={id:'cloud',name:'Quán Mây',cost:120000,
    priceEvidence:[fact('visit',120000),...(mode==='conflict'?[fact('visit2',160000)]:[])],
    sources:[{url:url('class'),checkedOn,note:'Workshop vẽ · 280.000 ₫/người.'},
      {url:url('visit'),checkedOn},...(mode==='conflict'?[{url:url('visit2'),checkedOn}]:[]),
      ...(mode==='missing'?[]:[{url:url('dish'),checkedOn,note:mode==='unitless'?'Phở · 55.000 ₫.':'Phở · 55.000 ₫/suất.'}])],
    topicEvidence:[{kind:'topic',basis:'offer',sourceUrl:url('dish'),label:'Phở'},
      {kind:'topic',basis:'offer',sourceUrl:url('class'),label:'Workshop vẽ'}]};
  const prior={tripId:'t',requestId:'r',focusId:place.id,referenceOptions:[{id:place.id,name:place.name}]};
  const state=beginTripAgent('t',q,prior,{events:[]},{allowAutoSave:true});
  const result=await runTripAgent({state,activeTripId:()=>'t',catalog:()=>[place],model:()=>assert.fail()});
  return {id:mode,text:result.reply,focus:state.focusId,expected:links.map(url),
    urls:urls(result.reply),safe:!result.plan&&!state.autoSave};
}

const stored=(page,id)=>page.evaluate(key=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+key)),id);
async function seed(page,cards) {
  return page.evaluate(async ({ids,cards})=>{
    const {createTripStore}=await import('/trips.js');
    const {wallMinute,placeCategory}=await import('/calendar.js');
    const {loadLibrary}=await import('/data.js');
    const store=createTripStore(localStorage), at=t=>wallMinute('2026-12-24',t);
    const make=()=>{
      const {id}=store.create();
      store.setCalendarRange(id,at('08:00'),at('22:00'));
      store.setCalendarMode(id,'manual');
      store.setAgentMode(id,'auto');
      if (!store.saveConversation(id,current=>({...current,messages:[],modelId:'local-demo'}))) throw Error('initial');
      return id;
    };
    const id=make(), other=make(), place=i=>loadLibrary().find(p=>p.id===ids[i]);
    for (const [i,t] of [[6,'09:15'],[11,'12:30'],[3,'18:15']]) {
      const p=place(i),event={id:'v'+i,placeId:p.id,title:p.name,category:placeCategory(p),start:at(t),end:at(t)+p.duration};
      if(!store.changeCalendar(id,{type:'create',event}).trip) throw Error('calendar');
    }
    store.confirm(id);
    const adviceOptions=cards.map(i=>({id:ids[i],name:place(i).name,browse:true}));
    const before=store.get(id).conversation;
    const next={modelId:'local-demo',messages:[{author:'demo',text:'Explore',agentPlaces:adviceOptions.map(o=>o.id)}],
      agent:{tripId:id,requestId:'cards',turnId:'cards',browse:true,stages:[],picks:[],adviceOptions}};
    if (store.saveConversation(id,next)!==null) throw Error('accepted missing revision');
    if (!store.saveConversation(id,current=>({...current,...next}))) throw Error('seed rejected');
    if (store.saveConversation(id,before)!==null) throw Error('accepted stale revision');
    location.hash='#trip/'+id;
    return {initial:store.get(id),other:store.get(other),revision:before.memory.revision};
  },{ids,cards});
}

async function run(page,origin,{id,cards,steps}) {
  await page.goto(origin+'/#trips');
  const {initial,other,revision}=await seed(page,cards);
  assert.ok(initial.confirmed && initial.draft.calendarUndoId && initial.agentMode==='auto');
  assert.deepEqual(initial.draft.calendar.events.map(e=>[e.id,ids.indexOf(e.placeId)]),[[6,6],[11,11],[3,3]].map(([v,i])=>['v'+v,i]));
  await page.click('#calendar-open-ai');
  const {conversation:chat}=await stored(page,initial.id);
  assert.equal(chat.memory.revision,revision+1);
  assert.equal(chat.memory.tripId,initial.id);
  const ordered=cards.map(i=>ids[i]);
  assert.deepEqual(chat.memory.order.ids,ordered);
  assert.deepEqual(chat.agent.adviceOptions.map(o=>o.id),ordered);
  assert.deepEqual(chat.messages.at(-1).agentPlaces,ordered);
  const dom=page.locator('#calendar-messages a.chat-session-link');
  await dom.first().waitFor();
  assert.deepEqual(await dom.evaluateAll(as=>as.map(a=>decodeURIComponent(a.hash.split('?')[0].slice(9)))),ordered);
  const rows=[];
  for (const [n,{q,links}] of steps.entries()) {
    const length=(await stored(page,initial.id)).conversation.messages.length;
    await page.fill('#calendar-message',q);
    await page.click('#calendar-message-form [type=submit]');
    await page.waitForFunction(([key,n])=>{
      const c=JSON.parse(localStorage.getItem('nonla-wander-v2:'+key)).conversation;
      return c.messages.length>n && c.messages.at(-1).author==='demo' && !c.agent?.running && !c.messages.at(-1).progressId;
    },[initial.id,length],{timeout:8000});
    const trip=await stored(page,initial.id), c=trip.conversation, last=c.messages.at(-1);
    const reply=page.locator('#calendar-messages li:last-child');
    const hrefs=await reply.locator('a[href^=http]').evaluateAll(as=>as.map(a=>a.getAttribute('href')));
    const safe=['draft','confirmed','agentReceipts','agentMode','agentModeVersion'].every(k=>equal(initial[k],trip[k])) &&
      !c.proposal && equal(other,await stored(page,other.id));
    rows.push({id:id+'-'+(n+1),text:last.text,cards:(last.agentPlaces??[]).map(k=>ids.indexOf(k)),
      focus:ids.indexOf(c.agent?.focusId),expected:links.map(expected),urls:urls(last.text),hrefs,safe});
  }
  await page.reload();
  const after=await page.evaluate(async ({id,token})=>{
    const {createTripStore}=await import('/trips.js');
    const store=createTripStore(localStorage);
    await store.undoCalendar(id,token);
    return store.get(id);
  },{id:initial.id,token:initial.draft.calendarUndoId});
  const undo=equal(after.draft.calendar,initial.draft.calendarUndo) && !after.draft.calendarUndoId &&
    equal(after.confirmed,initial.confirmed) && equal(other,await stored(page,other.id));
  return {id,revision,saved:chat.memory.revision,cards,rows,undo};
}

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined});
const server=createWanderServer({explore});
try {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const results=[],errors=[];
  for (const journey of journeys) {
    const page=await browser.newPage({viewport:{width,height:910},serviceWorkers:'block'});
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    results.push(await run(page,origin,journey));
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({results,mock:await Promise.all(mock.map(price))},null,2));
} finally {
  await browser.close();
  server.close();
}
