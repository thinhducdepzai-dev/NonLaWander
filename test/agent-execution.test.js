import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserTripStore, createTripStore } from '../public/trips.js';
import { mayAutoApply, canExecute, executionIssue, executionMode, executionSnapshot, sourceSnapshot, stillCurrent } from '../public/agent-execution.js';
import { advanceQuestion, editQuestion, exploreQuestions, missingTimeQuestion } from '../public/chat-clarification.js';
import { visitEdit } from '../public/chat-visit-edit.js';
import { routeChat } from '../public/chat-routing.js';
import { exploreRequest } from '../public/explore-retrieval.js';
import { wallMinute } from '../public/calendar.js';

const at = time => wallMinute('2027-01-12', time);
function setup() {
  const data = new Map();
  const adapter = { getItem:key=>data.get(key) ?? null, setItem:(key,value)=>data.set(key,value) };
  const store = createTripStore(adapter);
  const { id } = store.create();
  store.setCalendarRange(id, at('08:00'), at('22:00'));
  store.setCalendarMode(id,'manual');
  const event = { id:'a', title:'Gặp bạn', category:'other', start:at('10:00'), end:at('11:00') };
  assert.ok(store.changeCalendar(id,{type:'create',event}).trip);
  const before = store.confirm(id);
  const command = {type:'move',id:event.id,start:at('13:30')};
  const capture = () => executionSnapshot(store.get(id),crypto.randomUUID());
  const options = (snapshot, confirmed=false) => ({
    permission:{ snapshot, active:()=>true, direct:true, confirmed },
    sources:sourceSnapshot(before.draft.calendar,command),
    withConversation:(_,chat)=>({...chat,messages:[]}),
  });
  return { id, before, command, capture, options, store, adapter };
}

test('ask requires the exact preview and trip, consumes once, then binds undo to its own confirmation', () => {
  const {store,id,capture,command,options,before} = setup();
  const snapshot = capture();
  assert.equal(executionMode(before),'ask');
  assert.ok(store.changeCalendar(id,command,options(snapshot)).error);
  assert.ok(store.changeCalendar(id,command,options(snapshot,true)).error);
  store.saveConversation(id,{proposal:{snapshot,operation:{command}}});
  assert.ok(store.changeCalendar(id,{...command,start:at('14:15')},options(snapshot,true)).error);
  const result = store.changeCalendar(id,command,options(snapshot,true));
  assert.equal(result.event.start,command.start);
  assert.ok(store.changeCalendar(id,command,options(snapshot,true)).error);
  assert.equal(Object.keys(store.get(id).agentReceipts).length,1);
  const undo = capture();
  const permission = options(undo,true).permission;
  assert.equal(store.undoCalendar(id,result.undoId,permission),null);
  store.saveConversation(id, chat=>({...chat,proposal:{snapshot:undo,operation:{undoId:result.undoId}}}));
  const restored = store.undoCalendar(id,result.undoId,permission);
  assert.deepEqual(restored.draft.calendar,before.draft.calendar);
  assert.deepEqual(restored.confirmed,before.confirmed);
  assert.equal(restored.agentReceipts[undo.id].undone,result.undoId);
  assert.equal(store.undoCalendar(id,result.undoId,permission),null);
});

test('mode is scoped and persisted, toggling twice still revokes earlier authority', () => {
  const {store,id,capture,options,adapter,command} = setup();
  store.setAgentMode(id,'auto');
  const snapshot = capture();
  const tab = createTripStore(adapter);
  assert.equal(executionMode(tab.get(id)),'auto');
  assert.equal(executionMode(tab.create()),'ask');
  const {permission} = options(snapshot);
  assert.equal(canExecute(store.get(id),permission,{plan:{steps:[{},{}]}}),false);
  assert.equal(canExecute(store.get(id),{...permission,active:()=>false},{command}),false);
  assert.equal(canExecute(store.get(id),{...permission,direct:false},{command}),false);
  tab.setAgentMode(id,'ask');
  tab.setAgentMode(id,'auto');
  assert.equal(stillCurrent(tab.get(id),snapshot),false);
  assert.ok(store.changeCalendar(id,command,options(snapshot)).error);
});

test('no lock, replaced sources and late writes to another tab fail closed', async () => {
  const {store,id,capture,options,adapter,command,before} = setup();
  store.setAgentMode(id,'auto');
  const opts = options(capture());
  const unsafe = createBrowserTripStore(adapter);
  assert.ok((await unsafe.changeCalendar(id,command,opts)).error);
  assert.equal(await unsafe.undoCalendar(id,before.draft.calendarUndoId,opts.permission),null);
  assert.ok(store.changeCalendar(id,command,{...opts,sources:[['other','stale']]}).error);
  let run;
  const locked = createBrowserTripStore(adapter,{request:(_,fn)=>new Promise(resolve=>{ run=()=>resolve(fn()); })});
  const pending = locked.changeCalendar(id,command,opts);
  const edited = store.changeCalendar(id,{...command,start:at('16:00')});
  run();
  assert.ok((await pending).error);
  assert.deepEqual(store.get(id).draft,edited.trip.draft);
});

test('failures in validation and incomplete budget or travel evidence block writes', () => {
  assert.match(executionIssue({issues:[{message:'Trùng lịch'}]}),/Trùng/);
  assert.match(executionIssue({event:{placeId:'p'},opening:'Ngoài giờ'}),/Ngoài/);
  assert.match(executionIssue({afterLegs:[{minutes:null}]}),/di chuyển/);
  assert.match(executionIssue({costs:{missingCostCount:1},budget:45000}),/giá/);
  assert.equal(executionIssue({costs:{missingCostCount:1},budget:null}),'');
});

const visits = [
  {id:'late',title:'Bữa tối',category:'food',start:1110,end:1170,placeId:'z'},
  {id:'second',title:'Trà',start:710,end:780,placeId:'x'},
  {id:'first',title:'Trà',start:540,end:590,placeId:'x'},
];
test('ordinals use visit time, repeated branches need a visit ID and protected dinner cannot move', () => {
  const text = 'Dời điểm thứ hai sang 15:30, giữ nguyên bữa tối.';
  assert.equal(routeChat(text,{}, {visits}).route,'local');
  const edit = (q,context)=>visitEdit(q,{events:visits},[],null,[],context);
  assert.deepEqual(edit(text).command,{type:'move',id:'second',start:930});
  assert.equal(edit('Dời quán này sang 13h',{visitId:'first'}).command.id,'first');
  assert.equal(edit('Dời quán vừa thêm sang 13h',{lastAddedId:'second'}).command.id,'second');
  assert.equal(edit('Dời điểm cuối sang 20h, giữ bữa tối').command,undefined);
  assert.equal(edit('Giữ nguyên hai điểm đầu, đổi điểm cuối').command,undefined);
  assert.equal(edit('Dời điểm thứ tư sang 12h').command,undefined);
  const pending = edit('Dời lượt ghé sang 11h').pending;
  const question = editQuestion({},pending,{events:visits});
  assert.ok(advanceQuestion(question,'next','Trà').error);
  const {selection} = advanceQuestion(question,'next',question.steps[0].choices[1]);
  assert.equal(visitEdit(selection,{events:visits},[],pending).command.id,'second');
  assert.equal(visitEdit(selection,{events:visits.slice(1)},[],pending).command,undefined);
});

test('clarification navigation preserves answers, has no mutation or execution capability', () => {
  const q = exploreQuestions({});
  assert.ok(advanceQuestion(q,'next','').error);
  const next = advanceQuestion(q,'next','Nặn gốm').form;
  const previous = advanceQuestion(next,'back','Yên tĩnh').form;
  assert.deepEqual(previous.answers,['Nặn gốm','Yên tĩnh']);
  assert.deepEqual(advanceQuestion(next,'skip',''),{query:'Nặn gốm',preference:''});
  assert.equal(routeChat('Thôi, làm như cũ đi.',{pending:'question',undoId:'x'}).reason,'cancel');
  assert.equal(routeChat('Thôi, làm như cũ đi.',{undoId:'x'}).reason,'undo');
});

test('Explore criteria keep exclusion and preference separate and flag unsupported negatives', () => {
  const catalog=[{name:'Mây'}];
  assert.deepEqual(exploreRequest('Tìm trà ưu tiên yên tĩnh trừ Mây',catalog),
    {required:'tim tra',preferred:'yen tinh',excluded:'may',unresolved:null});
  assert.ok(exploreRequest('Tìm trà không đường',catalog).unresolved);
});

test('ask only for missing time and reject non-time instructions in the answer', () => {
  const form = missingTimeQuestion({},routeChat('Dời điểm cuối').input);
  assert.ok(advanceQuestion(form,'next','Bỏ điểm đầu').error);
  assert.equal(advanceQuestion(form,'next','16:10').selection,'Dời điểm cuối sang 16h10');
  assert.equal(missingTimeQuestion({},routeChat('Dời điểm cuối sang 16h10').input),undefined);
});

test('the storage boundary rejects a repeated clock edit even with a new request ID', () => {
  const {store,id,capture,options,command} = setup();
  store.setAgentMode(id,'auto');
  const first = store.changeCalendar(id,command,options(capture()));
  assert.ok(first.trip);
  assert.ok(store.changeCalendar(id,command,options(capture())).error);
  assert.equal(store.get(id).draft.calendarUndoId,first.undoId);
});

test('P0 · a second tab can revoke chat and button approval without changing the draft',()=>{
  const {store,id,adapter,capture,command,options,before}=setup();
  const tab=createTripStore(adapter);
  const snapshot=capture();
  const pending=store.saveConversation(id,{proposal:{snapshot,operation:{command}}});
  const chat=options(snapshot,true);
  chat.permission.confirmationRevision=pending.conversation.memory.revision;
  assert.ok(canExecute(pending,chat.permission,{command}));
  tab.saveConversation(id,current=>({...current,messages:[{author:'demo',text:'?'}]}));
  assert.ok(store.changeCalendar(id,command,chat).error);
  assert.ok(canExecute(store.get(id),options(snapshot,true).permission,{command}));
  tab.saveConversation(id,current=>({...current,proposal:null}));
  assert.ok(store.changeCalendar(id,command,options(snapshot,true)).error);
  const latest=store.get(id);
  assert.deepEqual(latest.draft,before.draft);
  assert.deepEqual(latest.confirmed,before.confirmed);
  assert.deepEqual(latest.agentReceipts,before.agentReceipts);
});

test('P0 · auto-save cannot override a question, unresolved reference or model decision',()=>{
  const turn={snapshot:{mode:'auto'},routing:routeChat('Dời điểm đầu sang 10h',{}, {visits:[{id:'a'}]})};
  assert.equal(mayAutoApply(turn),true);
  for(const patch of [{readOnly:true},{requiresClarification:true},{route:'clarify'},{route:'fallback'},{writeEligible:false}])
    assert.equal(mayAutoApply({...turn,routing:{...turn.routing,...patch}}),false);
  for(const patch of [{snapshot:{mode:'ask'}},{analysis:{}},{fromStep:true},
    {routing:routeChat('Áp dụng phương án đó')}])
    assert.equal(mayAutoApply({...turn,...patch},true),false);
});

test('reload keeps an event in the confirmed copy across approved edit, stale replay and Undo',()=>{
  const {store,adapter,id,capture,options,command,before}=setup();
  const other=store.create();
  const reload=()=>createTripStore(adapter);
  assert.equal(before.confirmed.calendar.events.length,1);
  const snapshot=capture();
  store.saveConversation(id,{proposal:{snapshot,operation:{command}}});
  const result=reload().changeCalendar(id,command,options(snapshot,true));
  assert.equal(result.event.start,command.start);
  assert.deepEqual(reload().get(id).confirmed,before.confirmed);
  assert.ok(reload().changeCalendar(id,command,options(snapshot,true)).error);
  const undo=capture(),permission=options(undo,true).permission;
  store.saveConversation(id,chat=>({...chat,proposal:{snapshot:undo,operation:{undoId:result.undoId}}}));
  assert.equal(reload().undoCalendar(other.id,result.undoId,permission),null);
  assert.ok(reload().undoCalendar(id,result.undoId,permission));
  assert.equal(reload().undoCalendar(id,result.undoId,permission),null);
  const restored=reload().get(id);
  assert.deepEqual(restored.draft.calendar,before.draft.calendar);
  assert.deepEqual(restored.confirmed,before.confirmed);
  assert.deepEqual(reload().get(other.id),other);
});
