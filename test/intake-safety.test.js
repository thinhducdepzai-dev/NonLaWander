import test from 'node:test';
import assert from 'node:assert/strict';
import {previewTurn} from '../public/trip-intake.js';
import {createTripStore} from '../public/trips.js';
import {intakeLimits} from '../public/calendar-planning.js';
import {cases,initial,expected} from '../scripts/w3/intake/multiturn/score.mjs';
import {scripted} from '../scripts/w3/intake/multiturn/mock.mjs';

const current=()=>true;
const local=(intake,text)=>previewTurn({intake},text,[],null,current);
function memory(){
  const data=new Map(),adapter={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  return ()=>createTripStore(adapter);
}

for (const [id,count] of [['H03',2],['H07',3],['H05',2],['M03',2]]) {
  test('P0.6 · '+id+' preserves the blocking state through reload and rejects a stale turn',async()=>{
    const [,,...turns]=cases.find(([key])=>key===id);
    for(const enabled of [false,true]){
      const store=memory(),trip=store().create(),other=store().create();
      const state=expected(id,0).state;
      store().saveIntake(trip.id,0,{state,ready:true});
      for (const [i,text] of turns.slice(0,count).entries()){
        const before=store().get(trip.id);
        const next=await previewTurn(before,text,[],{intake:enabled,available:async()=>true,
          options:async()=>({intent:scripted(text)})},current);
        assert.ok(store().saveIntake(trip.id,i+1,next));
        assert.equal(store().saveIntake(trip.id,i+1,before.intake),null);
        const saved=store().get(trip.id);
        const target=expected(id,i+1);
        assert.deepEqual(saved.intake.state,target.state,text);
        assert.equal(saved.intake.ready,target.ready,text);
        if(!target.ready) assert.equal(store().setCalendarRange(trip.id,state.start,state.end,i+2),null);
        assert.deepEqual(saved.draft,trip.draft);
        assert.deepEqual(saved.confirmed,trip.confirmed);
        assert.deepEqual(store().get(other.id),other);
      }
    }
  });
}

test('a precondition may precede or follow the amount, with or without punctuation',async()=>{
  const state={...initial('a'),budget:{amount:950000,unit:'group'}};
  for (const clause of ['phải có ưu đãi mới được','chỉ khi đủ người','miễn là được giảm giá','nếu có người góp thêm']){
    for (const msg of ['Cả nhóm 1700k toàn chuyến nhưng '+clause,clause+', cả nhóm 1700k toàn chuyến']){
      const next=await local({state},msg);
      assert.equal(next.ready,false,msg);
      assert.deepEqual(next.state,state,msg);
      const later=await local(next,'Ngày hai khởi hành lúc 10h');
      assert.equal(later.ready,false,msg);
      assert.equal(later.state.starts[1],600);
    }
  }
});

test('a time pause survives a budget change but can be resolved by a clear departure',async()=>{
  const state=initial('a');
  for (const msg of ['Về giờ xuất phát, cho mình suy nghĩ thêm','Khoan chỉnh giờ, mình cần hỏi lại']){
    const pause=await local({state},msg);
    assert.equal(pause.ready,false,msg);
    const budget=await local(pause,'Mỗi người 685k trọn chuyến');
    assert.equal(budget.ready,false,msg);
    assert.equal(budget.state.budget.amount,685000);
    const resume=await local(budget,'Ngày hai khởi hành 10h41');
    assert.equal(resume.ready,true);
    assert.equal(resume.state.starts[1],641);
  }
});

test('storage and planning both reject an inconsistent ready flag over unresolved dialogue',()=>{
  for (const blocker of [{budgetPaused:true},{departurePaused:true},{pendingDeparture:{day:1}},
    {state:{...initial('a'),pendingBudget:{unit:'person',amount:750000}}}]){
    const store=memory()(),trip=store.create(),state=initial('a');
    const intake={state,ready:true,...blocker};
    store.saveIntake(trip.id,0,intake);
    assert.equal(store.setCalendarRange(trip.id,state.start,state.end,1),null);
    const candidate={...trip,intake:{...intake,revision:1},calendarSetup:{intakeRevision:1},
      draft:{...trip.draft,participants:state.people,calendar:{start:state.start,end:state.end,events:[]}}};
    assert.equal(intakeLimits(candidate),undefined);
  }
});

test('a rejected replacement needs a fresh quote even after a valid model clock and a bare period',async()=>{
  const state={...initial('b'),budget:{amount:900000,unit:'person'}};
  const paused=await local({state},'Cả nhóm 3250k toàn chuyến khi có xe');
  const modelTime='Hôm liền trước ngày cuối rời khách sạn lúc 10h40';
  let calls=0;
  const ai={intake:true,available:async()=>true,options:async({pendingUnit})=>{
    calls++;
    assert.equal(pendingUnit,null);
    return {intent:{intent:'day_start',dayIndex:'3',evidence:[
      {role:'day',quote:'Hôm liền trước ngày cuối'},{role:'start',quote:'rời khách sạn'},{role:'time',quote:'10h40'}]}};
  }};
  const moved=await previewTurn({intake:paused},modelTime,[],ai,current);
  assert.equal(moved.state.starts[2],640);
  assert.equal(moved.ready,false);
  const ambiguous=await previewTurn({intake:moved},'Toàn chuyến',[],ai,current);
  assert.equal(ambiguous.ready,false);
  assert.deepEqual(ambiguous.state.budget,state.budget);
  assert.equal(calls,1);
  assert.equal((await local(ambiguous,'Bỏ ngân sách')).ready,true);
  assert.equal((await local(ambiguous,'Mỗi người 920k trọn chuyến')).ready,true);
});

test('two independent pauses require two resolutions, including reaffirming the same time',async()=>{
  const state=initial('a');
  const first=await local({state},'Chưa quyết giờ khởi hành');
  const both=await local(first,'Cả nhóm 2300k cả chuyến nếu còn vé');
  assert.ok(both.departurePaused && both.budgetPaused);
  for(const [a,b] of [['Ngày ba xuất phát 8h','Cả nhóm 1750k cả chuyến'],
    ['Cả nhóm 1750k cả chuyến','Ngày ba xuất phát 8h']]){
    const partial=await local(both,a);
    assert.equal(partial.ready,false);
    assert.equal((await local(partial,b)).ready,true);
  }
  assert.deepEqual((await local(both,'Bắt đầu lại')).state,{});
});

test('only unambiguous period corrections may resolve a quote, never a daily or disputed amount',async()=>{
  const money={unit:'person',amount:850000};
  const state={...initial('a'),pendingBudget:money};
  const valid='Khoản này không phải từng ngày, cho xuyên suốt kỳ nghỉ';
  const next=await local({state},valid);
  assert.deepEqual(next.state.budget,money);
  for(const msg of ['Không phải mỗi ngày, cũng chưa tính cho toàn chuyến',
    'Không phải toàn chuyến, cho toàn chuyến','Không phải từng ngày, đừng dùng trọn chuyến',
    'Không phải từng ngày, dùng cho trọn chuyến nếu có xe',valid+'?']){
    const held=await local({state},msg);
    assert.deepEqual(held.state,state,msg);
    assert.equal(held.ready,false,msg);
  }
  const daily=await local({state},'Không phải trọn chuyến, mỗi ngày');
  assert.equal(daily.state.pendingBudget.daily,true);
  assert.equal((await local(daily,valid)).ready,false);
});

test('a claimed trip duration must match and untrusted speech cannot clear a time pause',async()=>{
  const state={...initial('b'),pendingBudget:{amount:1120000,unit:'group'}};
  for(const n of [3,4,5]){
    const quote='suốt kỳ nghỉ '+n+' ngày';
    const ai={intake:true,available:async()=>true,options:async()=>({intent:{
      intent:'budget_scope',dayIndex:'none',evidence:[{role:'trip',quote}]}})};
    const answer=await previewTurn({intake:{state}},'Quỹ vừa báo dùng '+quote,[],ai,current);
    assert.equal(answer.ready,n===4,quote);
  }
  const pause=await local({state:initial('a')},'Khoan đổi giờ');
  for(const suffix of [' nếu có phòng',' khi đủ người',' hay 9h25','?']){
    const text='Ngày hai khởi hành 9h15 không có điều kiện gì'+suffix;
    const ai={intake:true,available:async()=>true,options:async()=>({intent:{intent:'day_start',dayIndex:'2',
      evidence:[{role:'day',quote:'Ngày hai'},{role:'start',quote:'khởi hành'},{role:'time',quote:'9h15'}]}})};
    const held=await previewTurn({intake:pause},text,[],ai,current);
    assert.equal(held.ready,false,text);
    assert.deepEqual(held.state,pause.state,text);
  }
});

test('unknown qualifiers inside a monetary clause and inconsistent trip lengths fail closed',async()=>{
  const state={...initial('a'),budget:{amount:1400000,unit:'group'}};
  for(const msg of ['Cả nhóm 2700k trọn chuyến tùy giá khách sạn',
    'Cả nhóm 2700k suốt hành trình năm ngày','Cả nhóm 2700k trọn chuyến giả dụ có khuyến mãi',
    'Cả nhóm 2700k toàn chuyến phụ thuộc nhà xe','Cả nhóm 2700k cho kỳ nghỉ 4 ngày',
    'Toàn bộ hành trình bốn hôm cả nhóm 2700k','Cả nhóm 2700k suốt chuyến miễn đủ ghế',
    'Cả nhóm 2700k trọn chuyến vé giảm mới chi']){
    const held=await local({state},msg);
    assert.equal(held.ready,false,msg);
    assert.deepEqual(held.state,state,msg);
  }
  for(const msg of ['Cả nhóm 2700k suốt hành trình ba ngày','Cả nhóm 2700k cho trọn chuyến nhé']){
    const ok=await local({state},msg);
    assert.equal(ok.ready,true,msg);
    assert.equal(ok.state.budget.amount,2700000,msg);
  }
});
