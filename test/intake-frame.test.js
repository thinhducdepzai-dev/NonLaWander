import test from 'node:test';
import assert from 'node:assert/strict';
import { intakeTurn } from '../public/trip-intake.js';

const turn=(state,message)=>intakeTurn(state,message,[]);
const initial=turn(null,'Từ 8/3/2028 tới 11/3/2028, 7h đến 19h, ba người').state;

test('Day references and start predicates compose independently of word order',()=>{
  const before=structuredClone(initial);
  for (const [day,i] of [['hôm đầu tiên',0],['ngày thứ 2',1],['hôm ba',2],['ngày chót',3]]) {
    for (const time of ['10:35','10 giờ 35','10h35']) {
      for (const msg of [
        day+' xuất phát muộn hơn một chút, lúc '+time,
        'Đổi buổi sáng '+day+' thành '+time,
        'Buổi sáng '+day+' dời đến '+time,
        'Lúc '+time+' mình khởi hành '+day,
        day+' mình bắt đầu lúc '+time+', chưa ghi lịch',
      ]) {
        const result=turn(initial,msg);
        assert.equal(result.ready,true,msg);
        assert.deepEqual(result.state,{...initial,starts:initial.starts.with(i,635)},msg);
      }
    }
  }
  assert.deepEqual(initial,before);
});

test('Approximate clock can be suggested explicitly but cannot describe a duration or a price',()=>{
  const msg='Riêng hôm cuối cứ thong thả chút, tầm chín rưỡi mình mới xuất phát.';
  const result=turn(initial,msg);
  assert.deepEqual(result.state.starts,[420,420,420,570]);
  assert.match(result.reply,/09:30/);
  assert.match(result.reply,/tạm|đề xuất/i);
  for (const text of ['Hôm cuối khởi hành lúc 9h trong hai giờ','Hôm hai xuất phát lúc 9h, 3 triệu rưỡi',
    'Hôm hai lúc 10h khởi hành nếu đủ người','Hôm ba xuất phát trễ lúc 6h','Ngày hai khởi hành sớm hơn lúc 12h',
    'Ngày đầu xuất phát 9h?','Hôm cuối xuất phát 9h rồi về 18h','Ngày hai xuất phát 10h hoặc 11h',
    'Đổi sáng ngày thứ hai sang 13h','Đổi sáng ngày thứ ba sang -10h','Ngày 3 bắt đầu 9h30-10h',
    'Hôm giữa khởi hành lúc 9h','Ngày cuối không xuất phát lúc 9h','Ngày đầu bắt đầu lúc 9h, trừ khi mưa',
    'Đừng đổi sáng ngày đầu 10h','Ngày hai đổi giờ ăn sáng thành 9h','Hôm đầu và hôm chót khởi hành lúc 8h']) {
    const next=turn(initial,text);
    assert.equal(next.ready,false,text);
    assert.deepEqual(next.state,initial,text);
  }
});

test('Only delimiters between two valid clocks form a same-day interval',()=>{
  for (const sep of ['-',' – ',' — ',' tới ',' đến ']) {
    const msg='Hai người đi ngày 28-02-2028, 08:25'+sep+'16:50';
    assert.deepEqual(turn(null,msg).state.starts,[505],msg);
  }
  for (const interval of ['-8h đến 16h','8h đến -16h','8h--16h','18h - 9h','8h-24h','8h-17h qua đêm'])
    assert.equal(turn(null,'Hai người ngày 28/02/2028, '+interval).ready,false,interval);
});

test('Only a single affirmative scope can resolve the previously quoted amount and unit',()=>{
  const pending=turn(initial,'Cả nhóm dự trù 650k').state;
  for (const text of ['Tính cho toàn bộ chuyến đi','Suốt chuyến nhé','Mình tính chung cho cả chuyến này']) {
    const next=turn(pending,text);
    assert.deepEqual(next.state.budget,pending.pendingBudget,text);
    assert.equal(next.state.pendingBudget,undefined);
    assert.equal(next.ready,true);
  }
  for (const text of ['Cả chuyến?','Tính cả chuyến nếu đi đủ','Đừng tính cho cả chuyến',
    'Cho suốt chuyến hay mỗi ngày','Toàn chuyến trừ bữa trưa','Cả chuyến cho mỗi người','Cả chuyến sau']) {
    const next=turn(pending,text);
    assert.equal(next.ready,false,text);
    assert.deepEqual(next.state,pending,text);
  }
  const daily=turn(pending,'Tính cho từng ngày');
  assert.equal(daily.state.pendingBudget.daily,true);
  assert.equal(turn(daily.state,'Cả chuyến').state.budget,undefined);
  assert.deepEqual(turn(initial,'Toàn bộ chuyến đi, cả nhóm 650k').state.budget,pending.pendingBudget);
});

test('Period qualifiers and accents constrain the clock, even before the day',()=>{
  for (const [text,t] of [['Tôi muốn ngày hai khởi hành lúc 9h',540],
    ['Chiều ngày hai xuất phát lúc 3 giờ',900],['Ngày hai đổi buổi chiều thành 14:25',865],
    ['Chiều hôm thứ hai bắt đầu lúc 4 giờ rưỡi',990]]) {
    assert.deepEqual(turn(initial,text).state.starts,initial.starts.with(1,t),text);
  }
  for (const text of ['Tối hôm hai xuất phát lúc 9h','Ngày hai xuất phát lúc 25h',
    'Chiều hôm hai xuất phát lúc 9 giờ sáng','Sáng hôm hai xuất phát lúc 5 giờ chiều',
    'Ngày hai bắt đầu lúc 10h và khởi hành 25h','Hôm hai xuất phát 9h về',
    'Sáng hôm thứ hai xuất phát lúc 11:','Sáng hôm thứ hai xuất phát lúc 9h, chiều mới về',
    'Ngày hai đến lúc 10h, xuất phát','Ngày hai xuất phát 9h nếu có xe']) {
    const result=turn(initial,text);
    assert.equal(result.ready,false,text);
    assert.deepEqual(result.state,initial,text);
  }
});

test('A connector cannot stand in for a period and malformed turns cannot confirm old money',()=>{
  const pending=turn(initial,'Tổng nhóm 450k').state;
  for (const msg of ['Hôm hai đổi sang 9h','Hôm cuối chuyển sang 10h','Đổi ngày đầu sang 8h']) {
    const result=turn(initial,msg);
    assert.equal(result.ready,false,msg);
    assert.deepEqual(result.state,initial,msg);
  }
  for (const msg of ['Ngày ba đổi sáng thành 9h, cả nhóm 500k','Nhóm 4 người, tổng nhóm 700k']) {
    const failed=turn(pending,msg);
    assert.equal(failed.ready,false,msg);
    assert.equal(turn(failed.state,'Cho cả chuyến').state.budget,undefined,msg);
  }
  assert.equal(turn(initial,'Cả nhóm có 680k cho mỗi ngày hoặc cả chuyến').state.budget,undefined);
  assert.equal(turn(initial,'Cả nhóm chi 700k cho bữa tối suốt chuyến').state.budget,undefined);
});

test('Read-only shadow compares quoted slots without granting authority to a model',async()=>{
  const {compareIntake}=await import('../scripts/w3/intake/shadow.mjs');
  const message='Hôm thứ ba khởi hành muộn lúc 10:15';
  const time={role:'time',quote:'10:15'},day={role:'day',quote:'Hôm thứ ba'};
  const action={role:'start',quote:'khởi hành'},direction={role:'later',quote:'muộn'};
  const frame={intent:'day_start',evidence:[time,day,action,direction]};
  assert.equal(compareIntake(message,frame),'agree');
  assert.equal(compareIntake(message,{...frame,apply:true}),'schema');
  assert.equal(compareIntake(message,{...frame,evidence:[time,day,action]}),'disagree');
  assert.equal(compareIntake(message,{...frame,evidence:[time,day,{...action,quote:'ghi'}]}),'evidence');
  assert.equal(compareIntake(message,{...frame,evidence:[time,day,action,action]}),'evidence');
  assert.equal(compareIntake(message,{...frame,evidence:[time,day,action,{...direction,quote:'thứ ba'}]}),'evidence');
  assert.equal(compareIntake('Đừng '+message,frame),'unresolved');
  assert.equal(compareIntake(message+' nếu kịp xe',frame),'unresolved');
  assert.equal(compareIntake(message,{intent:'clarify',evidence:[]}),'clarify');
  assert.equal(compareIntake('Cho trọn chuyến nhé',{intent:'budget_scope',
    evidence:[{role:'trip',quote:'trọn chuyến'}]}),'agree');
  assert.equal(compareIntake('Cho từng ngày',{intent:'budget_scope',
    evidence:[{role:'trip',quote:'từng ngày'}]}),'disagree');
});
