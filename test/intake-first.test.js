import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {previewTurn} from '../public/trip-intake.js';
import {usableIntake} from '../public/intake-policy.js';
import {resolveIntake} from '../public/intake-parser.js';
import {vietnamese} from '../public/chat-routing.js';

const start=()=>({state:initial('b'),revision:1});
async function send(intake,message,frame){
  const ai=frame && {intake:true,available:async()=>true,options:async()=>({intent:frame})};
  const result=await previewTurn({id:'example',intake},message,[],ai,()=>true);
  return JSON.parse(JSON.stringify({...result,revision:intake.revision+1}));
}
const action='Hôm ba xuất phát 10h17';
const candidate={intent:'day_start',dayIndex:'3',evidence:[
  {role:'day',quote:'Hôm ba'},{role:'start',quote:'xuất phát'},{role:'time',quote:'10h17'}]};
const scope=quote=>({intent:'budget_scope',dayIndex:'none',evidence:[{role:'trip',quote}]});

test('soft pace and explicit time are independent in either order and keep a grounded reference',async()=>{
  for(const extra of ['Bọn mình thích đi sớm','Ưu tiên khởi hành muộn','Tôi thích xuất phát trễ']){
    for(const message of [action+', '+extra,extra+'; '+action]){
      const a=start(),next=await send(a,message);
      assert.deepEqual(next.state,{...a.state,starts:[480,480,617,480]},message);
      assert.equal(usableIntake(next).starts[2],617);
      assert.equal(resolveIntake(vietnamese(message),a.state,candidate)?.minutes,617);
      const follow=await send(next,'Đổi hôm đó sang 11h09');
      assert.deepEqual(follow.state.starts,[480,480,669,480]);
    }
  }
});

test('preferences cannot launder a condition, a second target, a negation or a conflicting instruction',async()=>{
  for(const extra of ['ưu tiên đi sớm nếu còn ghế','không thích đi sớm','phải đi sớm','thích đi muộn hơn',
    'ưu tiên đi sớm hôm đầu','ưu tiên đi sớm, khi có tàu','ưu tiên đi sớm?','ưu tiên đi 9h']){
    const a=start(),line=action+', '+extra;
    const next=await send(a,line,candidate);
    assert.deepEqual(next.state,a.state,line);
    assert.equal(usableIntake(next),undefined,line);
  }
});

test('possessive pronouns stay attached to per-person amounts without granting a period',async()=>{
  for(const each of ['từng người','mỗi người']) for(const owner of ['tụi mình','chúng tôi','bọn tớ']){
    const a=start(),quote='Để 735k cho '+each+' '+owner;
    const next=await send(a,quote);
    assert.deepEqual(next.state.pendingBudget,{amount:735000,unit:'person'},quote);
    assert.equal(usableIntake(next),undefined);
    const later=await send(next,action);
    assert.deepEqual(later.state.pendingBudget,next.state.pendingBudget);
    const end=await send(later,'Cho trọn chuyến');
    assert.deepEqual(end.state.budget,next.state.pendingBudget);
    assert.equal(end.state.starts[2],617);
    for (const bad of [quote+' nếu còn dư',quote+' chưa chắc',quote+' cho toàn đoàn',
      'Có tài trợ thì '+quote,'Đợi duyệt, '+quote,'Có tài trợ, '+quote,'Được thưởng mới '+quote,quote+' hoặc cả nhóm']){
      const held=await send(a,bad);
      assert.deepEqual(held.state,a.state,bad);
      assert.equal(usableIntake(held),undefined);
    }
  }
});

test('collective sharing requires compatible payer, complete object and duration',async()=>{
  const group=await send(start(),'Cả nhà dự trù 2140k');
  const person=await send(start(),'Mỗi người 810k');
  for(const period of ['từ đầu tới cuối hành trình','trọn kỳ nghỉ','cả bốn ngày']){
    const text='Toàn đội cùng chia sẻ khoản tiền '+period;
    const good=await send(group,text);
    assert.deepEqual(good.state.budget,group.state.pendingBudget,text);
    assert.equal(resolveIntake(vietnamese(text),group.state,scope(period))?.scope,'trip');
    for(const [prior,line] of [[person,text],[group,'Đừng '+text],[group,text.replace('Toàn đội','Toàn đời')],[group,text+' trừ ngày cuối'],
      [group,text+' nếu có vé'],[group,text+' mỗi người'],[group,text+'?'],[group,text.replace('khoản tiền','phòng')]]){
      const next=await send(prior,line,scope(period));
      assert.deepEqual(next.state,prior.state,line);
      assert.equal(usableIntake(next),undefined);
    }
  }
});

test('scheduling verbs need a complete command, a local clock and an unqualified target',async()=>{
  for(const verb of ['Ấn định','Chọn','Đặt']){
    const text=verb+' cho '+action+' theo giờ Hà Nội';
    const a=start(),next=await send(a,text,candidate);
    assert.deepEqual(next.state.starts,[480,480,617,480],text);
    for(const bad of [text.replace('Hà Nội','Tokyo'),'Chưa '+text,text+' khi hết mưa',
      text+' hoặc ngày hai',text.replace('cho','hạn chót cho')]){
      const held=await send(a,bad,candidate);
      assert.deepEqual(held.state,a.state,bad);
      assert.equal(usableIntake(held),undefined);
    }
  }
});

test('activity days remain pending, cannot be converted to a total or override a condition',async()=>{
  const a=await send(start(),'Mỗi người 730k');
  const frame={intent:'budget_scope',dayIndex:'none',evidence:[{role:'day',quote:'mỗi ngày'}]};
  for(const activity of ['đi chơi','tham quan','du lịch']){
    const text='Khoản đó cho mỗi ngày '+activity+' luôn ạ';
    const daily=await send(a,text,frame);
    assert.deepEqual(daily.state.pendingBudget,{...a.state.pendingBudget,daily:true},text);
    assert.equal(usableIntake(daily),undefined);
    assert.equal((await send(daily,'Cả chuyến')).state.budget,undefined);
    for(const bad of [text+' nếu đủ tiền',text+' trừ thứ hai',text.replace('mỗi ngày','cả chuyến')]){
      const held=await send(a,bad,bad.includes('cả chuyến')?scope('cả chuyến'):frame);
      assert.deepEqual(held.state,a.state,bad);
    }
  }
});

test('unverified clauses before an amount cannot open transfer or replace a quote',async()=>{
  const saved=await send(start(),'Cả nhà 2600k cho toàn chuyến');
  for(const lead of ['Có tài trợ','Kiếm được vé rẻ','Vé đã hết','Bạn tôi tính lại','Được thưởng']){
    for(const claim of ['mỗi người 890k cho cả chuyến','mỗi người 890k','mỗi người 890k, chưa chốt thời hạn']){
      for(const a of [start(),saved]){
        const text=lead+', '+claim;
        const next=await send(a,text);
        assert.deepEqual(next.state,a.state,text);
        assert.equal(usableIntake(next),undefined,text);
        assert.equal(next.needsQuote,true,text);
      }
    }
  }
  for(const intro of ['Đính chính','Giữ nguyên giờ đi','Tôi sửa lại']){
    const next=await send(saved,intro+', mỗi người 790k cho cả chuyến');
    assert.deepEqual(next.state.budget,{unit:'person',amount:790000},intro);
  }
});

test('budget introductions consume the whole premise even without punctuation',async()=>{
  const a=start();
  for (const pre of ['Thu xếp được mới chi','Có tài trợ mới dành','Miễn có chỗ','Được thưởng mới để',
    'Thử tính','Với điều kiện đủ người','Bạn đồng ý rồi mới đặt','Chờ duyệt thì','Vé rẻ thì']){
    for(const suffix of [' mỗi người cho toàn chuyến',' mỗi người, thời hạn báo sau']){
      const msg=pre+' 790k'+suffix;
      const held=await send(a,msg);
      assert.deepEqual(held.state,a.state,msg);
      assert.equal(usableIntake(held),undefined,msg);
    }
  }
  for(const pre of ['Mức mới','Tôi dự trù','Đổi sang','Bọn mình dành riêng']){
    const msg=pre+' 670k cho mỗi người chúng tôi';
    const quote=await send(a,msg);
    assert.deepEqual(quote.state.pendingBudget,{unit:'person',amount:670000},msg);
  }
});
