import test from 'node:test';
import assert from 'node:assert/strict';
import { currentExplore } from '../scripts/current-explore.mjs';
import cases from '../scripts/w3/cases.json' with { type:'json' };
import { diagnoseIntent, intentContext, safeContext } from '../public/intent.js';
import { ordinalEdit, visitEdit } from '../public/chat-visit-edit.js';
import { compareVisits } from '../public/chat-comparison.js';
import { lakeViewAlternatives, searchExplore } from '../public/explore-retrieval.js';
import { beginTripAgent, runTripAgent } from '../public/trip-agent.js';
import { createTripStore } from '../public/trips.js';
import { wallMinute } from '../public/calendar.js';
import fixture from '../scripts/w3/inputs.json' with { type:'json' };
import { walkingQuestion } from '../public/chat-clarification.js';
import { previewPlan, routeChat, vietnamese } from '../public/chat-routing.js';

const message = n => cases[n-1][3][0];
const events = Array.from({length:8}, (_,i) => ({
  id:'v'+i, placeId:'p'+i, start:540+60*i, end:565+60*i, title:'Private '+i,
}));
const trip = { id:'trip', draft:{ calendar:{events:events.toReversed()} } };
const target = (ref,kind='visit') => ({kind,ref});
const time = {field:'time', value:'10:15', operation:'replace', scope:'item', quote:'10h15', unit:'none', strength:'required'};
const move = { version:'v1', intents:['preserve','move'], mode:'execute', targets:[target('v1'),target('v0')], changes:[time], missing:[] };
const compare = { version:'v1', intents:['compare'], mode:'information', targets:[target('v0','compare'),target('v1','compare')], changes:[], missing:[] };

test('W3 2 · bind roles to the original request, never to the order of model targets',()=>{
  const context = intentContext(trip,message(2));
  assert.ok(diagnoseIntent(move,context).valid);
  assert.equal(diagnoseIntent({...move,targets:[target('v1','selected')]},context).code,'unknown-reference');
  const sameBranch = {events:[events[0],{...events[1],placeId:'p0'}]};
  const edit = (intent,text=message(2)) => ordinalEdit(vietnamese(text),sameBranch,intent);
  assert.deepEqual(edit(move).command,{type:'move',id:'v0',start:615});
  assert.deepEqual(edit(undefined).command,edit(move).command);
  for (const bad of [{targets:[target('v1')]},{targets:[target('v0'),target('other')]},
    {intents:['move','remove']},{changes:[{...time,value:'10:16'}]},{changes:[{...time,strength:'excluded'}]}])
    assert.ok(!edit({...move,...bad})?.command);
  for (const text of ['Đừng dời điểm đầu sang 10h15', 'Giữ điểm đầu, dời điểm đầu sang 10h15',
    'Giữ điểm thứ hai, dời điểm đầu sang 10h15 và xóa điểm cuối', 'Nếu dời điểm đầu sang 10h15 thì sao?'])
    assert.ok(!edit(move,text)?.command);
});

test('W3 3 · compare resolves two distinct branches in scope, with consistent units',()=>{
  const context = intentContext(trip,message(3));
  const check = patch => diagnoseIntent({...compare,...patch},context);
  assert.equal(check({}).valid,true);
  assert.ok(check({targets:[target('p0','compare'),target('p1','compare')]}).valid);
  assert.equal(check({targets:[target('expired','compare'),target('p1','compare')]}).code,'unknown-reference');
  assert.equal(check({targets:[target('v0','compare'),target('p0','compare')]}).code,'ambiguous-target');
  const people = {...time,field:'people',scope:'trip',value:'3',quote:'3 người',operation:'add'};
  assert.ok(!check({changes:[{...people,unit:'person'}]}).valid);
  assert.ok(!check({changes:[{...people,value:'450',quote:'450k'}]}).valid);
  assert.ok(!check({changes:[{...people,field:'budget',value:'450000',quote:'450k',unit:'person'}]}).valid);
  const foreign = intentContext({id:'trip-b',draft:{calendar:{events:events.slice(2)}}},message(3));
  assert.equal(diagnoseIntent(compare,foreign).code,'unknown-reference');
});

test('W3 · sixth of eight is present in bounded context and the local command targets that same visit',()=>{
  for (const text of ['Dời điểm thứ sáu sang 17h15','Doi luot ghe thu 6 sang 17h15']) {
    const c = intentContext(trip,text);
    assert.ok(safeContext(c,trip.id));
    assert.ok(c.referencedVisits.some(x=>x.visitId==='v5' && x.ordinal===6));
    assert.ok(c.referencedPlaces.includes('p5'));
    assert.ok(!JSON.stringify(c).includes('Private'));
    assert.deepEqual(visitEdit(text,trip.draft.calendar,[]).command,{type:'move',id:'v5',start:1035});
  }
  const c = intentContext(trip,'Giữ điểm thứ bảy, dời điểm thứ sáu sang 17h15');
  assert.ok(['v5','v6'].every(id=>c.referencedVisits.some(v=>v.visitId===id)));
  const finalPair = intentContext(trip,'So sánh hai điểm cuối về giá');
  assert.deepEqual(finalPair.referencedVisits.slice(-2).map(v=>v.visitId),['v6','v7']);
});

const db = currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
const {places} = db.publicSnapshot();
db.close();
const scheduled = fixture.inputs[1].context.referencedVisits.map(({visitId,placeId,start})=>{
  const place = places.find(p=>p.id===placeId);
  return {id:visitId,placeId,start,end:start+place.duration,title:place.name,category:place.icon==='food'?'food':'cafe'};
});

test('W3 3 · exact branches, unknown prices and a group amount, never a seat guarantee',()=>{
  const input = vietnamese(message(3));
  const calendar = {events:scheduled.toReversed()};
  const context = intentContext({id:'t',draft:{calendar}},message(3));
  const targets = scheduled.slice(0,2).map(e=>target(e.id,'compare'));
  const answer = compareVisits(input,calendar,places,{...compare,targets},context);
  assert.deepEqual(answer.ids,scheduled.slice(0,2).map(e=>e.placeId));
  assert.match(answer.reply,/Loading T.*Chưa.*giá.*bàn ghế.*Chưa.*còn chỗ/);
  assert.match(answer.reply,/Tranquil.*Chưa.*giá.*Chưa.*chỗ ngồi/);
  assert.match(answer.reply,/450\.000 ₫ cho cả nhóm 3 người/);
  assert.doesNotMatch(answer.reply,/miễn phí|150\.000/);
  assert.ok(!compareVisits(input,calendar,places,compare,context).ids);
  assert.ok(!compareVisits(input,{events:[scheduled[0],scheduled[0]]},places).ids);
  assert.ok(!compareVisits(input,calendar,[]).ids);
});

test('W3 29 · exclude the existing branch and never substitute another dish',()=>{
  const calendar = {events:scheduled};
  const snapshot = structuredClone(calendar);
  const edit = visitEdit(message(29),calendar,places);
  assert.match(edit.reply,/Ngoài Bún Chả Ta.*chưa có/);
  assert.ok(!edit.command && !edit.pending);
  assert.deepEqual(calendar,snapshot);
  assert.match(visitEdit(message(29),{events:scheduled.slice(0,2)},places).reply,/cần giữ/);
});

function sandbox() {
  const data = new Map();
  const store = createTripStore({ getItem:k=>data.get(k) ?? null, setItem:(k,v)=>data.set(k,v) });
  const {id} = store.create();
  const at = time=>wallMinute('2026-12-23',time);
  store.setCalendarRange(id,at('08:00'),at('22:00'));
  store.setCalendarMode(id,'manual');
  const initial = store.confirm(id);
  const run = (text,model) => {
    const state = beginTripAgent(id,text,null,initial.draft.calendar,{allowAutoSave:false});
    if (model) state.browse = true;
    return runTripAgent({state,activeTripId:()=>id,getTrip:store.get,catalog:()=>places,model});
  };
  return {at,run,unchanged:()=>assert.deepEqual(store.get(id),initial)};
}

test('W3 17 · read-only ordered stages share the morning and include travel',async()=>{
  const {at,run,unchanged} = sandbox();
  const plan = previewPlan(vietnamese(message(17)));
  const result = await run(plan);
  assert.ok(!result.plan && !result.state.autoSave);
  const {picks,adviceOptions} = result.state;
  assert.ok(searchExplore('bảo tàng',places).some(p=>p.id===picks[0].id));
  const first = places.find(p=>p.id===picks[0].id);
  assert.ok(picks[0].start>=at('08:00'));
  const coffee = searchExplore('cà phê',places);
  assert.ok(adviceOptions.length);
  for (const option of adviceOptions) {
    const second = coffee.find(p=>p.id===option.id);
    assert.ok(option.start > picks[0].start + first.duration);
    assert.ok(option.start + second.duration <= at('12:00'));
  }
  assert.match(result.reply,/phút đi bộ/);
  unchanged();
});

test('W3 4–6 · model reordering cannot demote explicit preferences below other matches',async()=>{
  const {run,unchanged} = sandbox();
  for (const n of [4,5,6]) {
    let before;
    const result = await run(message(n),async({candidates})=>{
      before = candidates.map(c=>c.id);
      return {options:before.toReversed().slice(0,3).map(id=>({ids:[id]}))};
    });
    const wanted = cases[n-1][4][0].slice(2).map(i=>fixture.ids[i]);
    const preferred = before.filter(id=>wanted.includes(id));
    assert.ok(preferred.length && before.length<=8);
    assert.deepEqual(new Set(result.choices.slice(0,preferred.length)),new Set(preferred));
  }
  unchanged();
});

test('W3 1 · walking mode is not a scheduled leg, preserve hard and optional criteria separately',()=>{
  const question = events => walkingQuestion(vietnamese(message(1)),{events});
  assert.match(question([]),/chưa có chặng đi bộ.*chặng đi bộ nào.*trong nhà, ưu tiên nghệ thuật/);
  assert.match(question(scheduled),/chặng đi bộ nào/);
  assert.doesNotMatch(walkingQuestion(vietnamese('Đổi đoạn đi bộ, không ở trong nhà'),{events:[]}),/trong nhà/);
});

test('W3 15 · offer qualified alternatives without claiming proximity or dropping the other filters',()=>{
  assert.deepEqual(searchExplore(message(15),places),[]);
  assert.deepEqual(lakeViewAlternatives('hen ho ben ho',places).map(p=>p.id),[fixture.ids[18],fixture.ids[64]]);
  assert.deepEqual(lakeViewAlternatives('san truot tuyet ben ho',places),[]);
});

test('W3 17 · explicit follow-up selects a current option for review only',()=>{
  const memory = {order:{ids:['a','b','c']}};
  const selection = routeChat('Áp dụng phương án thứ hai',memory);
  assert.equal(selection.adviceIndex,1);
  assert.equal(selection.writeEligible,false);
  assert.equal(routeChat('Áp dụng phương án 4',memory).route,'clarify');
  assert.equal(routeChat('Đừng áp dụng phương án 2',memory).adviceIndex,undefined);
  assert.equal(routeChat('Áp dụng phương án 2?',memory).adviceIndex,undefined);
  assert.equal(previewPlan(vietnamese('Lap lich buoi sang di bao tang roi uong ca phe')),previewPlan(vietnamese(message(17))));
});

test('W3 · distinguish removing a visit, a trial and preserving that same visit',()=>{
  const remove = {...move,intents:['remove','preserve'],changes:[]};
  const request = vietnamese('Giữ điểm thứ hai, xóa điểm đầu');
  const result = ordinalEdit(request,trip.draft.calendar,remove);
  assert.deepEqual(result.command,{type:'remove',id:'v0'});
  const trial = ordinalEdit(request,trip.draft.calendar,{...remove,mode:'preview'});
  assert.deepEqual(trial.preview,result.command);
  assert.ok(!trial.command);
  assert.ok(!ordinalEdit(request,{events:[{...events[0],fixed:true},events[1]]},remove).command);
  assert.ok(!ordinalEdit(request,{events:[events[1]]},remove).command);
});
