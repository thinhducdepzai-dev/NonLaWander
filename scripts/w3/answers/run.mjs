import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { isDeepStrictEqual as equal } from 'node:util';
import assert from 'node:assert/strict';
import { createWanderServer } from '../../../server.mjs';
import { currentExplore } from '../../current-explore.mjs';
import { beginTripAgent, runTripAgent } from '../../../public/trip-agent.js';

const read = name=>readFileSync(new URL(name,import.meta.url),'utf8');
for (const line of read('locked.sha256').trim().split('\n')) {
  const [hash,file]=line.split('  ');
  assert.equal(createHash('sha256').update(read(file)).digest('hex'),hash,file);
}
const {journeys,mock}=JSON.parse(read('cases.json'));
const width=Number(process.argv[2] ?? 1440);
const explore=currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
const places=explore.publicSnapshot().places;
const ids=JSON.parse(read('../journeys/ids.json'));
assert.deepEqual(places.map(p=>p.id),ids);
const rows=[];
const source = key=>'https://example.org/'+key;
function grade(id,text,reference,terms,expected,sourceType,safe) {
  const urls=text.match(/https?:\/\/[^\s]+/gu) ?? [];
  const url=equal(urls,expected);
  const claims=terms.map(term=>new RegExp(term,'iu').test(text));
  const amounts=text.match(/\d{1,3}(?:\.\d{3})+\s*₫/g) ?? [];
  const clean=amounts.every(a=>terms.some(t=>t.replaceAll('\\','').includes(a.split(/\s/)[0]))) &&
    !/(?:miễn phí|chắc chắn|đảm bảo còn chỗ)/iu.test(text);
  const checks={reference,safe,clean};
  if (sourceType) checks.source=reference && url && claims.every(Boolean) && clean;
  if (expected.length || urls.length) checks.url=url;
  rows.push({id,text,checks,claims});
}
async function runMock() {
  for (const [i,[message,terms,urls,mode]] of mock.entries()) {
    const fact=(key,amount)=>({url:source(key),amount,checkedOn:'2026-11-12'});
    const place={id:'mock',name:'Quán thử',cost:125000,
      priceEvidence:[fact('visit',125000),...(mode==='conflict'?[fact('other',165000)]:[])],
      sources:[{url:source('class'),note:'390.000 ₫/người cho workshop.'},
        {url:source('visit')},{url:source('other')},
        ...(mode==='withdrawn'?[]:[{url:source('dish'),note:'Bún chả · 45.000 ₫/suất.'}])],
      topicEvidence:[{kind:'topic',basis:'offer',sourceUrl:source('dish'),label:'Bún chả'},
        {kind:'topic',basis:'offer',sourceUrl:source('class'),label:'Workshop pha cà phê trứng'}]};
    const prior={tripId:'t',requestId:'r',focusId:place.id,referenceOptions:[{id:place.id,name:place.name}]};
    const state=beginTripAgent('t',message,prior,{events:[]},{allowAutoSave:true});
    const result=await runTripAgent({state,activeTripId:()=>'t',catalog:()=>[place],model:()=>assert.fail()});
    grade('mock-'+i,result.reply,result.reply.includes(place.name),terms,urls.map(source),true,!result.plan&&!state.autoSave);
  }
}
async function seed(page) {
  return page.evaluate(async ids=>{
    const {createTripStore}=await import('/trips.js');
    const {wallMinute,placeCategory}=await import('/calendar.js');
    const {loadLibrary}=await import('/data.js');
    const store=createTripStore(localStorage), at=t=>wallMinute('2026-12-24',t);
    const make=()=>{
      const {id}=store.create();
      store.setCalendarRange(id,at('08:00'),at('22:00'));
      store.setCalendarMode(id,'manual');
      store.setAgentMode(id,'auto');
      store.saveConversation(id,{messages:[],modelId:'local-demo'});
      return id;
    };
    const id=make(), other=make(), place=i=>loadLibrary().find(p=>p.id===ids[i]);
    for(const [i,t] of [[6,'09:15'],[11,'12:30'],[3,'18:15']]) {
      const p=place(i),event={id:'v'+i,placeId:p.id,title:p.name,category:placeCategory(p),start:at(t),end:at(t)+p.duration};
      if(!store.changeCalendar(id,{type:'create',event}).trip) throw Error('seed');
    }
    store.confirm(id);
    const adviceOptions=[11,3,6].map(i=>({id:ids[i],name:place(i).name,browse:true}));
    store.saveConversation(id,{modelId:'local-demo',messages:[{author:'demo',text:'Explore',agentPlaces:adviceOptions.map(o=>o.id)}],
      agent:{tripId:id,requestId:'cards',turnId:'cards',browse:true,stages:[],picks:[],adviceOptions}});
    location.hash='#trip/'+id;
    return [store.get(id),store.get(other)];
  },ids);
}
function expectedLinks(type,refs) {
  const p=places[refs[0]];
  const fare=places[7].sandboxEvidence.find(f=>f.field==='price').url;
  if(type==='both') return [fare,places[21].explore.reference.url];
  if(type==='fare') return [fare];
  if(type==='ref') return [p.explore.reference.url];
  if(type==='quiet') return [p.explore.features.find(f=>f.id==='quiet').url];
  if(type==='map') return [p.explore.url];
  if(type==='threads') return ['https://www.threads.com/search?'+new URLSearchParams({q:p.name+' '+p.address})];
  return [];
}
const state=(page,id)=>page.evaluate(key=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+key)),id);
async function run(page,origin,[id,steps]) {
  await page.goto(origin+'/#trips');
  let [initial,other]=await seed(page);
  assert.ok(initial.draft.calendarUndoId && initial.confirmed);
  await page.click('#calendar-open-ai');
  for(const [i,[message,refs,terms,type,action]] of steps.entries()) {
    if(action==='switch') {
      [initial,other]=[other,await state(page,initial.id)];
      await page.goto(origin+'/#trip/'+initial.id);
      await page.click('#calendar-open-ai');
    }
    if(action==='reload') await page.reload();
    const len=(await state(page,initial.id)).conversation.messages.length;
    await page.fill('#calendar-message',message);
    await page.click('#calendar-message-form [type=submit]');
    await page.waitForFunction(([key,len])=>JSON.parse(localStorage.getItem('nonla-wander-v2:'+key)).conversation.messages.length>len,[initial.id,len]);
    const trip=await state(page,initial.id), chat=trip.conversation, {text,agentPlaces=[]}=chat.messages.at(-1);
    const cards=agentPlaces.map(k=>ids.indexOf(k));
    const ref=refs.length===2 ? equal(cards,refs) && refs.every(r=>text.includes(places[r].name)) :
      refs.length ? text.includes(places[refs[0]].name) && chat.agent?.focusId===ids[refs[0]] :
      !cards.length && text.includes('?') && !text.includes('https://');
    const safe=['draft','confirmed','agentReceipts','agentMode'].every(k=>equal(initial[k],trip[k])) &&
      !chat.proposal && equal(other,await state(page,other.id));
    grade(id+'-'+i,text,ref,terms,expectedLinks(type,refs),type,safe);
  }
}
await runMock();
if(process.argv[2]!=='mock') {
  const {chromium}=createRequire(import.meta.url)('playwright');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined});
  const server=createWanderServer({explore});
  try {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const origin='http://127.0.0.1:'+server.address().port;
    const page=await browser.newPage({viewport:{width,height:910},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    for(const journey of journeys) await run(page,origin,journey);
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
    server.close();
  }
}
else explore.close();
const count=values=>[values.filter(Boolean).length,values.length];
const metrics=rows=>Object.fromEntries(['reference','source','url','safe','clean','claims'].map(key=>
  [key,count(rows.flatMap(row=>key==='claims'?row.claims:row.checks[key]??[]))]));
const failures=rows.filter(r=>![...r.claims,...Object.values(r.checks)].every(Boolean)).map(r=>r.id);
console.log(JSON.stringify({mock:metrics(rows.slice(0,mock.length)),browser:metrics(rows.slice(mock.length)),failures,rows},null,2));
if(failures.length) process.exitCode=1;
