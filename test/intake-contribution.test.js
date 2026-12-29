import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {previewTurn} from '../public/trip-intake.js';
import {resolveIntake} from '../public/intake-parser.js';
import {vietnamese} from '../public/chat-routing.js';
import {usableIntake} from '../public/intake-policy.js';

const never=async()=>assert.fail('unnecessary provider access');
const fresh=()=>({state:initial('b'),revision:1});
const turn=(intake,text,ai={intake:true,available:never,options:never})=>
  previewTurn({id:'probe',intake},text,[],ai,()=>true);
const pending=(unit='group')=>({...fresh(),state:{...initial('b'),pendingBudget:{unit,amount:2300000}}});

test('an unresolved prerequisite survives a local stop, then can be retracted by topic',async()=>{
  const before=fresh();
  const hold=await turn(before,'Hôm ba xuất phát 10h39 nếu nhận được thẻ');
  assert.deepEqual(hold.state,before.state);
  assert.equal(hold.ready,false);
  assert.deepEqual(hold.pendingDeparture.terms,['nhận','được','thẻ']);
  assert.match(hold.reply,/điều kiện/iu);
  const saved={...hold,revision:2};
  const cleared=await turn(saved,'Bỏ điều kiện nhận thẻ, hôm ba xuất phát 10h39');
  assert.deepEqual(cleared.state.starts,[480,480,639,480]);
  assert.ok(usableIntake(cleared));
  for(const text of ['Bỏ điều kiện nhận vali, hôm ba xuất phát 10h39',
    'Hôm ba xuất phát 10h39 nếu đủ người','Hôm ba xuất phát 10h39?']){
    const blocked=await turn(saved,text,null);
    assert.deepEqual(blocked.state,before.state);
    assert.ok(!usableIntake(blocked));
  }
});

test('one direct day, clock and explicit departure can reuse full evidence validation offline',async()=>{
  for(const text of ['Cả đội khởi hành ngày cuối lúc 10h22 giùm tớ',
    'Ngày thứ tư 10h22 là giờ xuất phát nhé bạn ơi']){
    const state=pending();
    const next=await turn(state,text);
    assert.deepEqual(next.state,{...state.state,starts:[480,480,480,622]});
    assert.ok(!usableIntake(next));
    assert.doesNotMatch(next.reply,/từ AI/);
  }
  for(const text of ['Ngày ba khởi hành 10h22 nếu trời tạnh','Ngày ba khởi hành 10h22?',
    'Ngày ba khởi hành 10h22 khi đủ người','Ngày ba khởi hành 10h22, nhà họ thích đi sớm',
    'Ngày ba bắt đầu lúc 10h22, đợi tín hiệu','Ngày ba khởi hành 10h22, tôi chưa quyết',
    'Ngày ba khởi hành 10h22, đi nhà','Ngày ba khởi hành 10h22, đi đi',
    'Ngày ba khởi hành lúc 20h01 nhé bạn']){
    const next=await turn(fresh(),text);
    assert.deepEqual(next.state,initial('b'),text);
    assert.ok(!usableIntake(next),text);
  }
});

test('a collective allocation confirms only the duration of an existing group quote',async()=>{
  const period={intent:'budget_scope',dayIndex:'none',evidence:[{role:'trip',quote:'suốt hành trình'}]};
  for(const subject of ['Quỹ của tụi tớ','Ngân sách chúng tôi','Khoản tiền cả đội']){
    for(const action of ['chia đều','trải đều']){
      const text=subject+' '+action+' cho suốt hành trình nhé';
      const a=pending(),next=await turn(a,text);
      assert.deepEqual(next.state,{...initial('b'),budget:a.state.pendingBudget});
      assert.ok(usableIntake(next));
      const b=pending('person');
      assert.equal(resolveIntake(vietnamese(text),b.state,period),undefined);
      const held=await turn(b,text);
      assert.deepEqual(held.state,b.state);
      assert.ok(!usableIntake(held));
    }
  }
  const a=pending();
  for(const text of ['Quỹ bọn họ chia đều cho suốt hành trình',
    'Quỹ tụi mình chưa chia đều cho suốt hành trình',
    'Quỹ tụi mình chia đều cho suốt hành trình nếu có tài trợ',
    'Quỹ tụi mình chia đều cho suốt hành trình trừ hôm đầu',
    'Quỹ tụi mình chia đều cho suốt hành trình tính cho tôi',
    'Quỹ tụi mình chia đều cho suốt hành trình?', 'Quỹ tụi mình chia đều cho suốt hành trình mỗi ngày']){
    const next=await turn(a,text,{intake:true,available:async()=>true,options:async()=>({intent:period})});
    assert.deepEqual(next.state,a.state,text);
    assert.ok(!usableIntake(next));
  }
});

test('a verified withdrawal takes priority over a waiting word, while a new prerequisite still holds',async()=>{
  const held=await turn(fresh(),'Hôm ba đi 10h16 nếu nhóm đồng ý');
  const saved={...held,revision:2};
  const candidate={intent:'day_start',dayIndex:'3',evidence:[
    {role:'day',quote:'hôm ba'},{role:'start',quote:'xuất phát'},{role:'time',quote:'10h16'}]};
  const ai={intake:true,available:async()=>true,options:async()=>({intent:candidate})};
  const command='Chốt giờ cố định hôm ba xuất phát 10h16, ';
  const ok=await turn(saved,command+'khỏi đợi nhóm',ai);
  assert.equal(ok.state.starts[2],616);
  assert.ok(usableIntake(ok));
  for(const tail of ['đợi nhóm','khỏi đợi tài xế','khỏi đợi nhóm nếu có vé']){
    const next=await turn(saved,command+tail,ai);
    assert.deepEqual(next.state,held.state,tail);
    assert.ok(!usableIntake(next));
  }
});

test('an ownership clause cannot lift a pause or turn a daily rate into a total',async()=>{
  const daily=pending();
  daily.state.pendingBudget.daily=true;
  for(const before of [daily,{...pending(),budgetPaused:true,needsQuote:true}]){
    const next=await turn(before,'Khoản của toàn nhóm trải đều cho trọn chuyến');
    assert.deepEqual(next.state,before.state);
    assert.ok(!usableIntake(next));
  }
});
