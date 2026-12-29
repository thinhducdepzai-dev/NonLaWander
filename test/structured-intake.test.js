import test from 'node:test';
import assert from 'node:assert/strict';
import {createWanderAi,createWanderLedger} from '../wander-ai.mjs';
import {createAiClient} from '../public/ai-options.js';
import {first,pending,money,hours,budget,fixtures} from '../scripts/w3/intake/structured-fixtures.mjs';
import {intakeTurn,previewTurn} from '../public/trip-intake.js';
import {createTripStore} from '../public/trips.js';
import {intakeLimits} from '../public/calendar-planning.js';
import {cases,contract} from '../scripts/w3/intake/pilot/evaluate.mjs';

const current=()=>true;
const trip=state=>({id:'test-trip',intake:{revision:1,state}});
const client=async (state,message,intent)=>previewTurn(trip(state),message,[],{
  available:async()=>true,intake:true,options:async()=>({intent})
},current);

for(const [id,candidate,expected] of fixtures) test('structured intake · '+id+' to preview and explicit transfer',async t=>{
  const [,kind,text]=cases.find(row=>row[0]===id);
  const state=kind==='hours'?first:pending;
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const store=createTripStore(storage),a=store.create(),other=store.create();
  const initial=intakeTurn(state,text,[]);
  assert.deepEqual(initial.state,state);
  const source=store.saveIntake(a.id,0,initial);
  const requests=[];
  const backend=createWanderAi({intake:true,mode:'openai',key:'offline',ledger:createWanderLedger(':memory:'),
    fetcher:async(_,init)=>{
      const body=JSON.parse(init.body);
      requests.push(body);
      return Response.json({model:body.model,status:'completed',usage:{input_tokens:500,output_tokens:100},
        output:[{content:[{type:'output_text',text:JSON.stringify(candidate)}]}]});
    }});
  t.after(()=>backend.close());
  const ai=createAiClient(async(url,init)=>url.endsWith('/status')?
    Response.json({mode:backend.mode,intake:backend.intake}):Response.json(await backend.suggest(JSON.parse(init.body))));
  const result=await previewTurn(source,text,[],ai,current);
  assert.equal(requests.length,1);
  const body=requests[0];
  assert.deepEqual(body.text,contract({},'structured').text);
  assert.equal(body.instructions,contract({},'structured').instructions);
  assert.equal(body.reasoning.effort,'low');
  assert.equal(body.max_output_tokens,900);
  assert.equal(body.store,false);
  assert.equal(body.tools,undefined);
  assert.doesNotMatch(body.input,/1250000|pendingBudget/);
  assert.deepEqual(result.state,expected);
  assert.equal(result.ready,!expected.pendingBudget);
  assert.match(result.reply,/Đề xuất/);
  assert.deepEqual(source.intake.state,state);
  store.saveIntake(a.id,1,result);
  assert.equal(store.saveIntake(a.id,1,initial),null);
  const reload=createTripStore(storage);
  const saved=reload.get(a.id);
  assert.deepEqual(saved.intake.state,expected);
  assert.deepEqual(saved.draft,source.draft);
  assert.deepEqual(saved.confirmed,source.confirmed);
  assert.deepEqual(reload.get(other.id),other);
  const applied=reload.setCalendarRange(a.id,first.start,first.end,2);
  if (expected.pendingBudget) assert.equal(applied,null);
  else {
    assert.deepEqual(applied.draft.calendar.events,[]);
    assert.deepEqual(intakeLimits(applied).starts,expected.starts);
    assert.deepEqual(intakeLimits(applied).budget,expected.budget);
  }
});

test('structured intake · independent anchors, changed trip length and scope',async()=>{
  const longer={...first,end:first.end+1440,starts:[...first.starts,480]};
  const text='Đoàn rời nhà lúc 11h15 hôm trước ngày cuối';
  const frame=hours(4,'hôm trước ngày cuối','rời nhà','11h15');
  assert.deepEqual((await client(longer,text,frame)).state.starts,[480,480,480,675,480]);
  assert.deepEqual((await client(first,text,frame)).state,first);
  assert.deepEqual((await client(pending,'Bạn ơi tính từ đầu tới cuối chuyến đi nhé',
    budget('trip','từ đầu tới cuối chuyến đi'))).state.budget,money);
});

test('structured intake · refuse unsupported meaning, forged spans, scope and authority',async()=>{
  const text='Hôm thứ nhì đoàn rời nhà lúc 9h15';
  const frame=hours(2,'Hôm thứ nhì','rời nhà','9h15');
  for(const [message,candidate] of [
    [text,{...frame,dayIndex:'3'}],[text,{...frame,execute:true}],
    [text,hours(2,'Hôm thứ nhì','rời nhà','9h')],
    [text,hours(2,'Hôm thứ nhì','rời nhà','10h15')],
    [text+' nếu trời đẹp',frame],['Đừng '+text,frame],[text+' hay 12h',frame],
    [text+', chốt luôn',frame],[text+'?',frame],[text+' và hôm cuối',frame],
    [text+' trừ khi đổi ý',frame],[text.replace('9h15','21h15'),hours(2,'Hôm thứ nhì','rời nhà','21h15')],
  ]) assert.deepEqual((await client(first,message,candidate)).state,first,message);
  const total=budget('trip','suốt chuyến');
  for(const [message,candidate] of [
    ['Bạn ơi mỗi ngày',budget('trip','mỗi ngày')],['Cho suốt chuyến nhé bạn',budget('day','suốt chuyến')],
    ['Cho suốt chuyến mỗi người bạn ơi',total],['Chưa quyết suốt chuyến',total],
    ['suốt chuyến hay một ngày',total],['suốt chuyến cho bữa trưa',total],
    ['Bạn ơi suốt chuyến', {...total,amount:42}]
  ]) assert.deepEqual((await client(pending,message,candidate)).state,pending,message);
});

test('structured intake · no stale response, duplicate fallback or retry',async t=>{
  const text='Cho suốt chuyến bạn ơi';
  let calls=0,active=true;
  const ai={available:async()=>true,intake:true,options:async()=>{
    calls++;active=false;return {intent:budget('trip','suốt chuyến')};
  }};
  await previewTurn(trip(pending),'Cả chuyến',[],ai,current);
  await previewTurn(trip(pending),'Cả nhóm 800k',[],ai,current);
  await previewTurn(trip(first),text,[],ai,current);
  assert.equal(calls,0);
  assert.equal(await previewTurn(trip(pending),text,[],ai,()=>active),undefined);
  assert.equal(calls,1);
  const input={task:'intake',agent:{tripId:'test',turnId:'turn',requestId:'request',level:'simple'},
    userMessage:text,days:4,pendingUnit:'group'};
  const server=createWanderAi({intake:true,mode:'mock',provider:async()=>{calls++;return {reason:'transport',retryable:true}}});
  const disabled=createWanderAi({mode:'mock'});
  t.after(()=>{server.close();disabled.close()});
  assert.equal((await disabled.suggest(input)).code,'input');
  assert.equal((await server.suggest({...input,userMessage:'Authorization: secret'})).code,'input');
  assert.equal((await server.suggest(input)).code,'provider');
  assert.equal(calls,2);
});

test('structured intake · offsets compose with trip anchors and different word orders',async()=>{
  for (const [day,index] of [['hôm trước ngày cuối',3],['ngày sau hôm đầu',2],['hôm trước ngày thứ ba',2]]) {
    for (const verb of ['rời nhà','rời nơi ở','ra khỏi khách sạn']) {
      const frame=hours(index,day,verb,'10h20');
      for (const phrase of [day+' đoàn '+verb+' lúc 10h20','10h20 đoàn '+verb+' vào '+day]) {
        const next=await client(first,phrase,frame);
        assert.deepEqual(next.state.starts,first.starts.with(index-1,620),phrase);
      }
    }
  }
});

test('structured intake · wrong model or missing usage holds the reservation and rejects intent',async t=>{
  for(const missing of ['model','usage']) {
    let sent=0;
    const ai=createWanderAi({mode:'openai',key:'offline',intake:true,ledger:createWanderLedger(':memory:'),
      fetcher:async(_,init)=>{
        sent++;
        const response={model:JSON.parse(init.body).model,status:'completed',usage:{input_tokens:500,output_tokens:120},
          output:[{content:[{type:'output_text',text:JSON.stringify(budget('trip','suốt chuyến'))}]}]};
        delete response[missing];
        return Response.json(response);
      }});
    t.after(()=>ai.close());
    const result=await ai.suggest({task:'intake',days:4,pendingUnit:'group',userMessage:'Bạn tính suốt chuyến nhé',
      agent:{tripId:'sample',turnId:'turn',requestId:'request',level:'simple'}});
    assert.equal(sent,1);
    assert.equal(result.code,'provider');
    assert.equal(result.intent,undefined);
    assert.equal(ai.stats()[0].unknown,606075);
  }
});
