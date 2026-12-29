import test from 'node:test';
import assert from 'node:assert/strict';
import {previewTurn} from '../public/trip-intake.js';
import {resolveIntake} from '../public/intake-parser.js';
import {vietnamese} from '../public/chat-routing.js';
import {createTripStore} from '../public/trips.js';
import {initial,expected as old,cases as prior} from '../scripts/w3/intake/e2e/score.mjs';
import {scripted as priorReply} from '../scripts/w3/intake/e2e/mock.mjs';
import {expected,cases} from '../scripts/w3/intake/contrast/score.mjs';
import {scripted} from '../scripts/w3/intake/contrast/mock.mjs';

const turn=(intake,text,reply)=>previewTurn({id:'new',intake},text,[],{
  intake:!!reply,available:async()=>true,options:async()=>({intent:reply})
},()=>true);
const store=()=>{
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  return ()=>createTripStore(storage);
};

test('a suspended replacement preserves totals and pending amounts without implicit consent',async()=>{
  for(const id of ['M3B','X4B','X5B']){
    const [,,first,text]=cases.find(([key])=>key===id);
    for(const state of [initial(id==='X5B'?'person':'group'),expected(id,1).state]){
      const pause=await turn({state},text,scripted(text));
      assert.deepEqual(pause.state,state,text);
      assert.equal(pause.ready,false,text);
      assert.match(pause.reply,/\?/);
      const reload=store(),{id:trip}=reload().create();
      reload().saveIntake(trip,0,pause);
      assert.equal(reload().setCalendarRange(trip,state.start,state.end,1),null);
      const after=await turn(reload().get(trip).intake,'Hôm ba khởi hành 10h');
      assert.equal(after.state.starts[2],600);
      assert.equal(after.ready,false,first);
      if(state.pendingBudget) assert.equal((await turn(after,'Cả chuyến')).ready,false);
      const resumed=await turn(after,'Mỗi người 615k cho toàn chuyến');
      assert.equal(resumed.ready,true);
      assert.deepEqual(resumed.state.budget,{amount:615000,unit:'person'});
      assert.equal(resumed.state.pendingBudget,undefined);
    }
  }
});

test('a late reversal or condition vetoes the entire money proposal including a change in party',async()=>{
  const state=initial('group');
  for(const clause of ['thôi đợi đã','để tính sau','khoan đã','vẫn chưa chốt','nếu có giảm giá','đừng thay nhé','tạm hoãn']){
    const after=await turn({state},'Nhóm 3 người có 1780k cho cả nhóm cả chuyến, '+clause);
    assert.deepEqual(after.state,state,clause);
    assert.equal(after.ready,false);
    const quoted=await turn({state},'Cả nhóm 1780k cho cả chuyến, '+clause);
    assert.deepEqual(quoted.state,state,clause);
    assert.equal(quoted.ready,false);
  }
});

test('retracting a condition survives reload and changes only the grounded departure',async()=>{
  const [,,first,last]=prior.find(([id])=>id==='H2');
  const state=initial('time'),hold=await turn({state},first,priorReply(first));
  assert.deepEqual(hold.state,state);
  const reload=store(),{id}=reload().create();
  reload().saveIntake(id,0,hold);
  const next=await turn(reload().get(id).intake,last,priorReply(last));
  assert.deepEqual(next.state,old('H2',2).state);
  assert.equal(next.ready,true);
});

test('a retraction cannot authorize a new or partial condition, wrong day or second operation',async()=>{
  const state=initial('time');
  const start='Hôm hai nếu có xe thì xuất phát 9h36';
  const before=await turn({state},start);
  const frame={intent:'day_start',dayIndex:'2',evidence:[
    {role:'day',quote:'hôm hai'},{role:'start',quote:'xuất phát'},{role:'time',quote:'9h36'}]};
  const command='hôm hai xuất phát 9h36';
  for(const prefix of ['Rút điều kiện có xe','Gỡ yêu cầu có xe']){
    const accepted=await turn(before,prefix+', '+command,frame);
    assert.equal(accepted.state.starts[1],576,prefix);
  }
  for(const text of ['Chưa bỏ điều kiện có xe, '+command,'Bỏ điều kiện có xe, '+command+' nếu còn vé',
    'Bỏ điều kiện có xe, '+command+', lưu lịch','Nếu bỏ điều kiện có xe, '+command,
    'Bỏ yêu cầu có xe trừ khi mưa, '+command,'Gỡ điều kiện có phòng, '+command,
    'Giữ điều kiện có xe, '+command,'Gỡ yêu cầu có xe, '+command+'?']){
    const next=await turn(before,text,frame);
    assert.deepEqual(next.state,state,text);
    assert.equal(next.ready,false,text);
  }
  const compound=await turn({state},'Hôm hai nếu có xe và có vé thì xuất phát 9h36');
  assert.deepEqual((await turn(compound,'Gỡ điều kiện có xe, '+command,frame)).state,state);
  const request='Gỡ điều kiện có xe, '+command;
  assert.equal(resolveIntake(vietnamese(request),state,{...frame,dayIndex:'3'},before.pendingDeparture),undefined);
  for (const other of ['hôm ba xuất phát 9h36','hôm hai xuất phát 11h36']){
    assert.deepEqual((await turn(before,'Gỡ điều kiện có xe, '+other)).state,state);
  }
});

test('unknown money qualifications require a new quote, while supported scope survives',async()=>{
  const state=initial('person');
  for (const text of ['Mỗi người 535k cả chuyến, phụ thuộc bên tài trợ',
    'Bọn mình có 965k cả nhóm; còn phải xin ý kiến',
    'Mỗi người 410k cho toàn chuyến. Quyết định cuối thuộc về bạn mình']){
    const held=await turn({state},text);
    assert.deepEqual(held.state,state,text);
    assert.equal(held.ready,false);
    assert.equal((await turn(held,'Toàn chuyến')).ready,false);
  }
  const yes=await turn({state},'Mỗi người 535k, cho toàn chuyến nhé');
  assert.equal(yes.ready,true);
  assert.deepEqual(yes.state.budget,{amount:535000,unit:'person'});
});

test('departure context is local to one turn and cannot be fabricated by a model',async()=>{
  const state=initial('time');
  const hold=await turn({state},'Hôm ba nếu còn xe thì rời nhà 10h14');
  const answer={intent:'day_start',dayIndex:'3',evidence:[
    {role:'day',quote:'hôm ba'},{role:'start',quote:'rời nhà'},{role:'time',quote:'10h14'}]};
  const text='Bỏ điều kiện xe, hôm ba rời nhà 10h14';
  const intervening=await turn(hold,'Ngày cuối khởi hành 11h');
  for (const current of [{state},intervening]){
    const denied=await turn(current,text,answer);
    assert.equal(denied.ready,false);
    assert.deepEqual(denied.state,current.state);
  }
  const accepted=await turn(hold,text,answer);
  assert.equal(accepted.state.starts[2],614);
  assert.equal(accepted.pendingDeparture,undefined);
  const duplicate=await turn(hold,text+' rồi rời nhà',answer);
  assert.equal(duplicate.ready,false);
  assert.deepEqual(duplicate.state,state);
});

test('payer references must not turn an individual quote into a group total',async()=>{
  const state=initial('person');
  for (const text of ['Quỹ chung tính cho toàn chuyến','Tính cả chuyến cho đội mình nhé']){
    const held=await turn({state},text,{intent:'budget_scope',dayIndex:'none',
      evidence:[{role:'trip',quote:text.includes('toàn')?'toàn chuyến':'cả chuyến'}]});
    assert.deepEqual(held.state,state,text);
    assert.equal(held.ready,false);
  }
});
