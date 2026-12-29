import test from 'node:test';
import assert from 'node:assert/strict';
import {previewTurn} from '../public/trip-intake.js';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {createTripStore} from '../public/trips.js';

const fresh=()=>({state:initial('b'),revision:1});
const scope=(role,quote)=>({intent:'budget_scope',dayIndex:'none',evidence:[{role,quote}]});
const clock=(n,day,start,time)=>({intent:'day_start',dayIndex:String(n),evidence:[
  {role:'day',quote:day},{role:'start',quote:start},{role:'time',quote:time}]});
async function turn(intake,text,frame,id='one'){
  const ai=frame && {intake:true,available:async()=>true,options:async()=>({intent:frame})};
  const next=await previewTurn({id,intake},text,[],ai,()=>true);
  return {...next,revision:intake.revision+1};
}

test('a grounded departure survives reload for exactly one reference on this trip and revision',async()=>{
  const data=new Map(),load=()=>createTripStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
  const {id}=load().create();
  const first=await turn({...fresh(),revision:0},'Ngày ba khởi hành 11h22',null,id);
  load().saveIntake(id,0,first);
  const focus=load().get(id).intake;
  for(const [ref,index] of [['ngày ấy',2],['hôm liền trước ngày đó',1],['ngày sau hôm ấy',3]]){
    const result=await turn(focus,'Đổi '+ref+' sang 9h47 nhé',null,id);
    const starts=focus.state.starts.slice();
    starts[index]=587;
    assert.deepEqual(result.state.starts,starts,ref);
  }
  const msg='Đổi hôm đó sang 9h47';
  for(const other of [fresh(),{...focus,revision:2},await turn(focus,'Mỗi người 370k trọn chuyến',null,id),
    await turn(focus,'Ngày đầu xuất phát 10h nếu còn vé',null,id)]){
    const held=await turn(other,msg,null,id);
    assert.deepEqual(held.state,other.state);
    assert.equal(held.ready,false);
  }
  assert.equal((await turn(focus,msg,null,'other')).ready,false);
  for(const text of [msg+' nếu còn xe',msg+' hay 10h',msg+' và hôm cuối','Không '+msg])
    assert.deepEqual((await turn(focus,text,null,id)).state,focus.state,text);
});

test('scope modifiers are grounded in payer, direction and number of days',async()=>{
  const input=await turn(fresh(),'Cả nhóm 876k');
  const quote='từ đầu đến hết hành trình',candidate=scope('trip',quote);
  const text='Tính chung khoản này cho toàn đoàn '+quote;
  assert.deepEqual((await turn(input,text,candidate)).state.budget,input.state.pendingBudget);
  for(const line of [text+' nếu đủ người',text+' hay mỗi hôm',text+' trừ ngày cuối',
    text.replace('toàn đoàn','từng người'),'Đừng '+text,'Chưa '+text,text+'?'])
    assert.deepEqual((await turn(input,line,candidate)).state,input.state,line);
  const daily=await turn(input,'Khoản chi vừa báo cho mỗi ngày một nhé',scope('day','mỗi ngày'));
  assert.equal(daily.state.pendingBudget.daily,true);
  assert.equal(daily.ready,false);
});

test('clock evidence cannot mask a deadline, another zone, another operation or negation',async()=>{
  const a=fresh(),candidate=clock(2,'hôm nhì','xuất phát','9h41');
  const msg='Cho nhà mình hẹn hôm nhì xuất phát lúc 9h41';
  const good=await turn(a,msg+' theo giờ Việt Nam',candidate);
  assert.equal(good.state.starts[1],581);
  for(const text of [msg+' theo giờ Paris',msg+' khi trời tạnh',msg+' rồi lưu',
    msg.replace('lúc','chậm nhất'),msg+' hoặc về lúc 18h','Đừng '+msg,msg+' hôm thứ ba']){
    assert.deepEqual((await turn(a,text,candidate)).state,a.state,text);
  }
});

test('a withdrawal across an independent quote needs the original target, time and whole prerequisite',async()=>{
  const a=await turn(fresh(),'Nếu có tài xế thì hôm ba khởi hành 10h23');
  const b=await turn(a,'Cả nhóm 1290k trọn chuyến');
  const text='Không cần tài xế, hôm ba khởi hành 10h23';
  assert.equal((await turn(b,text)).state.starts[2],623);
  for(const line of [text.replace('ba','hai'),text.replace('23','24'),text.replace('tài xế','vé'),
    text+' nếu có xe',text+' và ghi lại',text+'?',text.replace('Không','Vẫn')])
    assert.deepEqual((await turn(b,line)).state,b.state,line);
  assert.deepEqual((await turn(b,text,null,'elsewhere')).state,b.state);
  const both=await turn(fresh(),'Nếu có tài xế và có xe thì hôm ba khởi hành 10h23');
  assert.deepEqual((await turn(both,text)).state,both.state);
});

test('a connector is bound to a day or to an edit, never to an arrival deadline',async()=>{
  const c=clock(3,'hôm thứ ba','rời nhà','11h45');
  assert.equal((await turn(fresh(),'Đến hôm thứ ba, rời nhà 11h45',c)).state.starts[2],705);
  for(const text of ['hôm thứ ba rời nhà đến 11h45','hôm thứ ba rời nhà chậm nhất 11h45',
    'hôm thứ ba rời nhà sang 11h45','Đổi hôm thứ ba rời nhà sáng 11h45 nếu rảnh']){
    const a=fresh();
    assert.deepEqual((await turn(a,text,c)).state,a.state,text);
  }
});

test('a calculation already completed cannot be confused with a future prerequisite',async()=>{
  const a=fresh();
  for(const prefix of ['Sau khi tính tổng thì','Sau khi cộng lại thì']){
    const quote=await turn(a,prefix+' mỗi người 640k cho toàn chuyến');
    assert.equal(quote.state.budget?.amount,640000,prefix);
  }
  for(const prefix of ['Sau khi có vé thì','Khi đủ người thì','Chỉ khi tính tổng thì','Nếu tính đủ thì']){
    const answer=await turn(a,prefix+' mỗi người 640k cho toàn chuyến');
    assert.equal(answer.ready,false,prefix);
    assert.deepEqual(answer.state,a.state);
  }
});

test('only matching contribution and affirmative approval clauses qualify the amount',async()=>{
  const a=fresh();
  for(const text of ['Cả nhóm 1550k cho toàn bộ chuyến, bọn mình góp chung',
    'Cả nhóm 1550k cho toàn bộ chuyến là trần đã xác nhận']){
    assert.equal((await turn(a,text)).state.budget?.amount,1550000,text);
  }
  for(const text of ['Mỗi người 650k trọn chuyến, mình góp chung','Cả nhóm 1550k cả chuyến, mình chưa góp chung',
    'Cả nhóm 1550k cả chuyến là mức chưa duyệt','Mỗi người 660k trọn chuyến là mức đã duyệt nếu có vé']){
    assert.deepEqual((await turn(a,text)).state,a.state,text);
  }
});

test('deferral applies only to the unresolved day and leaves other day edits independent',async()=>{
  const hold=await turn(fresh(),'Ngày ba xuất phát 11h nếu có vé');
  const exact=clock(1,'ngày đầu','đi','9h24');
  const text='Tạm hoãn giờ ngày ba, ngày đầu đi 9h24';
  const next=await turn(hold,text,exact);
  assert.deepEqual(next.state.starts,[564,480,480,480]);
  for (const bad of [text+' khi có vé',text.replace('ba','hai'),text.replace('ba','đầu'),
    text.replace('Tạm hoãn','Không hoãn'),text+' rồi lưu nhé']){
    assert.deepEqual((await turn(hold,bad,exact)).state,hold.state,bad);
  }
  assert.deepEqual((await turn(fresh(),text,exact)).state,hold.state);
});

test('a new complete price following a cancelled wait does not reuse a suspended amount',async()=>{
  const a=await turn(fresh(),'Cả nhóm 1830k trọn chuyến nếu có xe');
  const b=await turn(a,'Không đợi xe nữa, cả nhóm 1570k suốt chuyến');
  assert.deepEqual(b.state.budget,{unit:'group',amount:1570000});
  assert.equal(b.ready,true);
  for(const msg of ['Không đợi xe nữa, cả chuyến','Không chờ xe nữa, cả nhóm 1570k suốt chuyến nếu rẻ',
    'Không chờ xe nữa, mỗi người 800k trọn chuyến?', 'Không đợi xe nữa, cả nhóm 1570k hay 1650k trọn chuyến',
    'Không đợi xe và đủ người nữa, cả nhóm 1570k suốt chuyến']){
    assert.equal((await turn(a,msg)).ready,false,msg);
  }
});

test('a suspended condition cannot be recalled after a conflicting edit, another side turn or a partial release',async()=>{
  const a=await turn(fresh(),'Ngày hai xuất phát 10h25 nếu có phòng');
  const command='Bỏ điều kiện có phòng, ngày hai xuất phát 10h25';
  const b=await turn(a,'Ngày ba xuất phát 11h41');
  assert.deepEqual((await turn(b,command)).state,b.state);
  const c=await turn(a,'Mỗi người 780k cho cả chuyến');
  const d=await turn(c,'Ngày bốn xuất phát lúc 15h');
  assert.deepEqual((await turn(d,command)).state,d.state);
  const compound=await turn(fresh(),'Ngày hai xuất phát 10h25 nếu có phòng và có xe');
  const e=await turn(compound,'Cả nhóm 1200k cho cả chuyến');
  assert.deepEqual((await turn(e,command)).state,e.state);
});

test('a full reversal of one predicate is different from two possible departure conditions',async()=>{
  const a=await turn(fresh(),'Nếu cửa hàng mở thì ngày hai khởi hành 11h25');
  const evidence=clock(2,'Ngày hai','khởi hành','11h25');
  const command='Ngày hai khởi hành cố định 11h25, ';
  const ok=await turn(a,command+'cửa hàng mở hoặc đóng cũng đi',evidence);
  assert.equal(ok.state.starts[1],685);
  for(const rest of ['cửa hàng mở hay còn chỗ cũng đi','quán mở hay đóng cũng đi',
    'cửa hàng mở hay đóng cũng đi nếu có tài xế','cửa hàng mở hay đóng cũng đi?'])
    assert.deepEqual((await turn(a,command+rest,evidence)).state,a.state,rest);
});

test('compound range + money is atomic and enforces the same period check as a follow-up',async()=>{
  const prefix='Ba người 15/11/2028 đến 17/11/2028 8h đến 19h, cả nhóm 2350k suốt chuyến';
  for(const suffix of [' vé rẻ mới tính',' năm ngày',' nếu được nghỉ',' nhưng còn hỏi lại']){
    const held=await turn({revision:0},prefix+suffix);
    assert.equal(held.ready,false,suffix);
    assert.deepEqual(held.state,{},suffix);
  }
  const good=await turn({revision:0},prefix);
  assert.equal(good.ready,true);
  assert.deepEqual(good.state.budget,{amount:2350000,unit:'group'});
});

test('literal delimiters cannot hide unsupported words after an evidence span',async()=>{
  const a=await turn(fresh(),'Mỗi người 875k');
  for(const text of ['Khoản vừa báo tính trọn chuyến | vé rẻ mới tính','Về tiền | trọn chuyến đừng áp dụng']){
    const held=await turn(a,text,scope('trip','trọn chuyến'));
    assert.deepEqual(held.state,a.state,text);
    assert.equal(held.ready,false,text);
  }
});

test('relative edits respect both trip boundaries across anchor, clock, qualifier and stale authority',async()=>{
  for (let anchor=1;anchor<=4;anchor++){
    const first=await turn(fresh(),'Ngày '+anchor+' khởi hành 10h55');
    assert.equal(first.state.starts[anchor-1],655);
    for (const [ref,offset] of [['ngày đó',0],['hôm sau ngày ấy',1],['ngày trước hôm đó',-1]]){
      const target=anchor+offset;
      for (const [time,minutes] of [['8h27',507],['11h30',690],['20h00',1200]]){
        for (const [id,revision,qualifier] of [['one',2,''],['other',2,''],['one',3,''],
          ['one',2,' nếu được giảm giá'],['one',2,' hay 12h22'],['one',2,'?']]){
          const text='Chỉnh '+ref+' sang '+time+qualifier;
          const expected=id==='one' && revision===2 && !qualifier && target>0 && target<=4 && minutes<1200;
          const after=await turn({...first,revision},text,null,id);
          assert.equal(after.ready,expected,text);
          const state=structuredClone(first.state);
          if(expected) state.starts[target-1]=minutes;
          assert.deepEqual(after.state,state,text);
        }
      }
    }
  }
});
