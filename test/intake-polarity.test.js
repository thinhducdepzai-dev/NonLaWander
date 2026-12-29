import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {previewTurn} from '../public/trip-intake.js';
import {usableIntake} from '../public/intake-policy.js';
import {resolveIntake} from '../public/intake-parser.js';
import {vietnamese} from '../public/chat-routing.js';

const amount={unit:'person',amount:685000};
const period={intent:'budget_scope',dayIndex:'none',evidence:[{role:'trip',quote:'suốt chuyến'}]};
async function send(state,message){
  const intake={state:structuredClone(state),revision:3};
  const ai={intake:true,available:async()=>true,options:async()=>({intent:period})};
  return previewTurn({id:'p',intake},message,[],ai,()=>true);
}
async function hold(state,text){
  const r=await send(state,text);
  assert.deepEqual(r.state,state,text);
  assert.equal(usableIntake(r),undefined,text);
}

test('an affirmative allocation needs an unambiguous verb and the entire payer phrase',async()=>{
  const a=initial('b');
  for(const head of ['Mình chừa','Chúng ta chừa lại','Tớ dành','Tụi mình để riêng']){
    for(const owner of ['mỗi người trong đội','từng người trong đoàn','mỗi người trong nhóm','từng người']){
      const line=head+' 685k cho '+owner;
      for(const text of [line,line.toUpperCase().normalize('NFD')]){
        const r=await send(a,text);
        assert.deepEqual(r.state,{...a,pendingBudget:amount},text);
        assert.equal(usableIntake(r),undefined);
      }
      for(const tail of [' nếu có thưởng',' trừ người lái xe',' hay cả nhóm',' khi có xe','?'])
        await hold(a,line+tail);
    }
  }
});

test('folded spellings are insufficient evidence for a price or period',async()=>{
  const a={...initial('b'),pendingBudget:amount};
  for(const head of ['Mọi người','Mời người','Mới người','Moi nguoi','Moi người','Mỗi người trong nhóm khác']){
    await hold(a,head+' 990k suốt chuyến');
    await hold(a,head+' suốt chuyến');
    assert.equal(resolveIntake(vietnamese(head+' suốt chuyến'),a,period),undefined,head);
  }
  for(const head of ['Chưa','Chua','Chùa','Đừng','Dừng','DUNG','Khoan','Đợi','Không','Chưa chừa','Chờ']){
    await hold(a,head+' 990k cho từng người suốt chuyến');
  }
  await hold(a,'Để 900k cho mỗi người chừa hôm cuối');
  const yes=await send(a,'Mỗi người suốt chuyến');
  assert.deepEqual(yes.state.budget,amount);
});

test('collective actor is not a per-person rate and cannot change an existing payer',async()=>{
  const a={...initial('b'),pendingBudget:{...amount,unit:'group'}};
  for(const subject of ['Mọi người','Toàn đoàn','Cả nhóm']) for(const verb of ['dùng','xài']){
    const text=subject+' '+verb+' chung ngân sách này suốt chuyến';
    assert.deepEqual((await send(a,text)).state.budget,a.pendingBudget,text);
    for(const bad of [text+' nếu rẻ',text+' trừ ngày đầu',text.replace(verb,'đừng'),text.replace(verb,'dừng')])
      await hold(a,bad);
    await hold({...a,pendingBudget:amount},text);
  }
  await hold(a,'Mỗi người dùng chung quỹ suốt chuyến');
});

test('a soft attitude binds to its own speaker and action only',async()=>{
  const a=initial('b'),time='Hôm ba bắt đầu 9h28';
  for(const subject of ['Tớ','Chúng tôi']) for(const attitude of ['thích','chuộng','ưu tiên']){
    const note=subject+' '+attitude+' lên đường trễ';
    const next=await send(a,note+'; '+time);
    assert.deepEqual(next.state,{...a,starts:[480,480,568,480]},note);
    for(const extra of [' nếu có chỗ',' từ hôm sau',' hơn 11h',' hoặc sáng hôm sau'])
      await hold(a,note+extra+', '+time);
  }
});

test('unresolved actor and direct prices never cause a provider call or unlock a cold trip',async()=>{
  const ai={intake:true,available:async()=>true,options:async()=>assert.fail('unexpected provider')};
  const a={...initial('b'),pendingBudget:amount};
  for(const state of [a,{}]) for(const message of ['Mọi người suốt chuyến','Mời người suốt chuyến',
    'Mọi người 900k cho cả chuyến','Chưa để 685k mỗi người']){
    const next=await previewTurn({id:'p',intake:{state,revision:3}},message,[],ai,()=>true);
    assert.deepEqual(next.state,state);
    assert.equal(usableIntake(next),undefined);
  }
});
