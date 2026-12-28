import test from 'node:test';
import assert from 'node:assert/strict';
import {createTripStore} from '../public/trips.js';
import {intakeTurn,previewTurn} from '../public/trip-intake.js';
import {cases,expected,initial,verify} from '../scripts/w3/intake/regression/score.mjs';
import {scripted} from '../scripts/w3/intake/regression/mock.mjs';

const turn=(state,message)=>intakeTurn(state,message,[]);
const online=(intake,message,answer)=>previewTurn({id:'trip',intake},message,[],
  {available:async()=>true,intake:true,options:async()=>({intent:answer})},()=>true);
const money=(role,quote)=>({intent:'budget_scope',dayIndex:'none',evidence:[{role,quote}]});

test('new money and its unit survive when only the period is undecided',async()=>{
  verify();
  const [,,first,next]=cases.find(([id])=>id==='X6');
  const changed=turn(initial('group'),first);
  assert.deepEqual(changed.state,expected('X6',1).state);
  assert.equal(changed.ready,false);
  assert.match(changed.reply,/1.300.000.*mỗi người/);
  const done=await online(changed,next,scripted(next));
  assert.deepEqual(done.state,expected('X6',2).state);
  assert.ok(done.ready);
  const other=turn(initial('person'),'Cả nhóm 850k, chưa rõ theo ngày hay cho cả chuyến');
  assert.deepEqual(other.state.pendingBudget,{amount:850000,unit:'group'});
  for(const msg of ['Nếu mưa thì cả nhóm 850k','Đừng thay bằng 850k cho cả nhóm',
      'Cả nhóm 850k cho bữa tối','Cả nhóm 850k hoặc 900k','Cả nhóm 850k, chưa chắc số tiền']) {
    const blocked=turn(initial('person'),msg);
    assert.equal(blocked.ready,false,msg);
    assert.equal(turn(blocked.state,'Toàn chuyến').state.budget,undefined,msg);
  }
});

test('pausing a confirmed budget is sticky across reload and unrelated edits',async()=>{
  const [,,,text]=cases.find(([id])=>id==='H6');
  const state=expected('H6',1).state;
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const store=createTripStore(storage),{id}=store.create();
  const paused=await online({state},text,scripted(text));
  assert.equal(paused.ready,false);
  assert.deepEqual(paused.state,state);
  store.saveIntake(id,0,paused);
  const fresh=createTripStore(storage);
  assert.equal(fresh.setCalendarRange(id,state.start,state.end,1),null);
  const later=await online(fresh.get(id).intake,'Hôm ba khởi hành 10h');
  assert.equal(later.ready,false);
  assert.equal(later.state.starts[2],600);
  const resume=await online(later,'Cho toàn chuyến');
  assert.equal(resume.ready,true);
  assert.deepEqual(resume.state.budget,state.budget);
});

test('a grounded scope tolerates politeness but not a condition, different unit or second instruction',async()=>{
  const state=initial('person');
  for(const prefix of ['Dạ','Vâng','Bạn à','Vậy thì']) {
    const message=prefix+', khoản này cho từng ngày ạ';
    const next=await online({state},message,money('day','từng ngày'));
    assert.equal(next.state.pendingBudget.daily,true,message);
  }
  for(const suffix of ['nếu đủ tiền','hay cả chuyến','nhưng chưa quyết','cho cả đội','và thêm bảo tàng','trừ vé']) {
    const next=await online({state},'Khoản này cho từng ngày '+suffix,money('day','từng ngày'));
    assert.deepEqual(next.state,state,suffix);
    assert.equal(next.ready,false);
  }
});

test('the index, trip length and quoted scope are independently checked',async()=>{
  const state=initial('group');
  for(const [quote,pass] of [['cả năm hôm',true],['cả sáu hôm',false],['cả 4 ngày',false],['cả 5 ngày',true]]) {
    const answer=await online({state},'Mình tính cho '+quote+' bạn ạ',money('trip',quote));
    assert.equal(answer.ready,pass,quote);
  }
});

test('a veto on arithmetic leaves the duration intact, never permitting a new charge',async()=>{
  const state=initial('group');
  for(const text of ['Theo ngày, đừng tự nhân','Không cộng dồn nhé, mỗi ngày','Từng ngày, đừng nhân lên ạ']){
    const reply=await online({state},text,money('day',text.split(',').at(text.startsWith('Không')?1:0).trim()));
    assert.deepEqual(reply.state.pendingBudget,{...state.pendingBudget,daily:true},text);
    assert.equal(reply.ready,false);
  }
  for(const text of ['Đừng tính theo ngày','Theo ngày, đừng nhân nếu chỉ đi một hôm','Không phải theo ngày']){
    const reply=await online({state},text,money('day','theo ngày'));
    assert.deepEqual(reply.state,state,text);
  }
});

test('accents separate a shared fund from a prohibition, even with identical model output',async()=>{
  const state=initial('group');
  const answer=money('trip','từ đầu đến cuối');
  const yes=await online({state},'Đoàn dùng chung từ đầu đến cuối',answer);
  assert.deepEqual(yes.state.budget,state.pendingBudget);
  for(const veto of ['Đoàn đừng dùng chung','Mình chưa tính','Nếu cả nhóm dùng chung']){
    const no=await online({state},veto+' từ đầu đến cuối',answer);
    assert.deepEqual(no.state,state,veto);
    assert.equal(no.ready,false);
  }
});

test('declaring daily scope after a pause cannot reactivate an old trip total',async()=>{
  const state=expected('H6',1).state;
  const pause=await online({state},'Tạm dừng, mình chưa quyết');
  assert.equal(pause.ready,false);
  const daily=await online(pause,'Mỗi ngày');
  assert.equal(daily.ready,false);
  assert.deepEqual(daily.state.pendingBudget,{...state.budget,daily:true});
  assert.equal(daily.state.budget,undefined);
  assert.equal((await online(daily,'Cả chuyến')).ready,false);
  const changed=await online(daily,'Nhóm có 2700k cho cả nhóm suốt chuyến');
  assert.deepEqual(changed.state.budget,{amount:2700000,unit:'group'});
});

test('uncertain period and uncertain amount are different operations',()=>{
  for (const sep of [', ', ' nhưng ', '; ']){
    const ok=turn(initial('group'),'Mỗi người 510k'+sep+'chưa biết tính theo ngày hay trọn chuyến');
    assert.deepEqual(ok.state.pendingBudget,{amount:510000,unit:'person'});
    assert.equal(ok.ready,false);
    const no=turn(initial('group'),'Mỗi người 510k'+sep+'chưa chắc đủ tiền cho cả chuyến');
    assert.equal(no.ready,false);
    assert.equal(no.state.pendingBudget,undefined);
  }
});

test('a clock with a deadline or another constraint cannot be an exact departure',async()=>{
  const state=initial('time');
  const answer={intent:'day_start',dayIndex:'3',evidence:[
    {role:'day',quote:'hôm ba'},{role:'start',quote:'rời nhà'},{role:'time',quote:'10h35'}]};
  for (const message of ['hôm ba rời nhà muộn nhất đến 10h35','hôm ba rời nhà đến 10h35',
    'Chưa chắc hôm ba rời nhà 10h35','Nếu có vé thì hôm ba rời nhà 10h35','hôm ba rời nhà 10h35 hay 11h']){
    const result=await online({state},message,answer);
    assert.equal(result.ready,false,message);
    assert.deepEqual(result.state,state,message);
  }
});
