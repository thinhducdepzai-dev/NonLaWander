import test from 'node:test';
import assert from 'node:assert/strict';
import { routeChat, resolveVisitOrdinal, vietnamese } from '../public/chat-routing.js';
import { comparisonEditQuestion } from '../public/chat-comparison.js';
import { missingTimeQuestion, timeReply } from '../public/chat-clarification.js';
import { browseSlots, featureInquiry, localVisitTurn } from '../public/semantic-slots.js';

const visits = Array.from({length:9},(_,i)=>({
  id:'visit'+i, placeId:'branch'+(i%2), category:'cafe', start:480+i*80, end:510+i*80
}));
const calendar = {start:420,end:1380,events:[...visits.toReversed(),{id:'manual',start:401}]};

test('P0.5 · relative time reads check the stated size and never authorize edits',()=>{
  for (const count of [1,2,3,4,5,8,9]) {
    const list=visits.slice(0,count);
    for (const [query,expected] of [
      ['Trong '+count+' điểm, lượt giữa ghé lúc nào?',count%2 ? (count+1)/2 : undefined],
      ['Mấy giờ tới lượt ghé áp chót?',count>1 ? count-1 : undefined],
      ['Cho mình xem điểm giữa trong '+(count+1)+' điểm lúc mấy giờ?',undefined],
      ['Điểm áp chót ngày mai lúc mấy giờ?',undefined],
      ['Điểm giữa và điểm áp chót lúc mấy giờ?',undefined],
    ]) {
      const route=routeChat(query,{},{visits:list});
      assert.equal(route.reason,'visit_time',query);
      assert.equal(route.position,expected,query);
      assert.equal(route.requiresClarification,!expected,query);
      assert.ok(route.readOnly && !route.writeEligible);
    }
  }
  for (const text of ['Dời điểm áp chót sang 10:20','Xóa lượt giữa','Giờ mở cửa quán giữa là bao nhiêu?']) {
    assert.notEqual(routeChat(text,{},{visits}).reason,'visit_time');
    assert.ok(!decide(text)?.command);
    assert.ok(!routeChat(text,{visitId:'visit0'},{visits}).writeEligible);
  }
  const stop=routeChat('Khoan chỉnh lịch, lượt giữa ghé lúc nào?',{pending:'proposal'},{visits});
  assert.ok(stop.withdrawEdit && stop.position===5 && stop.readOnly);
});

test('P0.5 · price coverage is a draft aggregate only for an unfiltered count',()=>{
  for (const phrase of ['thiếu giá','chưa có giá trọn lượt','chưa biết giá']) {
    for (const text of ['Lịch nháp còn bao nhiêu lượt '+phrase+'?', 'Trong chuyến này '+phrase+' mấy điểm?']) {
      const route=routeChat(text,{placeId:'other'},{visits});
      assert.equal(route.reason,'total_cost',text);
      assert.ok(route.readOnly && !route.writeEligible && route.missingOnly);
    }
  }
  for (const text of ['Quán này chưa có giá?', 'Ngày mai có mấy lượt thiếu giá?',
    'Tìm mấy điểm chưa có giá','Bản chốt có mấy lượt thiếu giá?', 'Bao nhiêu lượt thiếu giá vé?'])
    assert.notEqual(routeChat(text).reason,'total_cost',text);
});

test('P0.5 · reconsideration is not an extra edit, but a second action stays unresolved',()=>{
  for (const lead of ['Tôi đổi ý','Mình nghĩ lại rồi','Nghĩ lại']) {
    for (const refusal of ['đừng xóa điểm ba','chưa bỏ lượt thứ tư','khoan chuyển chỗ cuối',
      'chưa chuyển điểm thứ ba nữa nhé','không dời lượt hai']) {
      const route=routeChat(lead+'; '+refusal,{pending:'proposal'},{visits});
      assert.equal(route.reason,'negative');
      assert.ok(route.readOnly && !route.writeEligible);
    }
  }
  for (const text of ['Nghĩ lại, chưa bỏ điểm hai và chuyển lượt ba','Xóa điểm cuối, chưa bỏ điểm đầu',
    'Mình đổi ý, chưa bỏ điểm đầu nếu trời mưa','Tôi nghĩ lại, chưa xóa lượt hai?']) {
    const route=routeChat(text,{},{visits});
    assert.ok(!route.writeEligible,text);
    assert.notEqual(route.reason,'negative',text);
  }
});

function decide(text, memory={}, fromStep=false, draft=calendar) {
  const {input,...route} = routeChat(text,memory,{visits,available:false});
  return localVisitTurn(input,draft,route,memory,fromStep);
}

test('P0 · role binding is independent of clause order and the position of the verb',()=>{
  for (const [a,b] of [['đầu','thứ tư'],['thứ ba','thứ tám'],['thứ sáu','cuối']]) {
    const move='lượt '+a+' ghé lúc 13h11', keep='giữ điểm '+b;
    for (const text of [move+' còn '+keep,keep+'; '+move, move+' và '+keep]) {
      const plan=decide(text);
      const expected=word=>resolveVisitOrdinal(vietnamese(word).search.replace('thu ',''),visits);
      assert.equal(plan.pair.move,expected(a));
      assert.equal(plan.pair.keep,expected(b));
      assert.equal(plan.command,undefined);
    }
  }
});

test('P0 · no review from a question, card, pending turn, conflicting roles or unparsed restriction',()=>{
  const move='Lượt ba ghé lúc 13h11', keep='còn giữ điểm tám';
  const request=move+' '+keep;
  for (const text of [request+'?',request+' nếu trời nắng',request+' và đi ăn',
    'Đừng '+request,'Thử '+request,move+' còn giữ lượt ba',
    move+' còn giữ mục hai',move+' còn giữ phương án ba']) {
    assert.ok(!decide(text)?.pair,text);
  }
  for (const memory of [{pending:'proposal'},{pending:'question'},{order:{ids:['branch0']}}])
    assert.ok(!decide(request,memory)?.pair);
  assert.ok(!decide(request,{},true)?.pair);
});

test('P0 · a position in a comparison must agree on visit and branch, even for repeated places',()=>{
  const pair=visits.slice(2,4).map(e=>({id:e.placeId,visitId:e.id}));
  assert.equal(resolveVisitOrdinal('hai',visits,pair),undefined);
  assert.equal(resolveVisitOrdinal('hai',visits.slice(2),pair),visits[3]);
  for(const text of ['giup toi bo cai thu hai','diem thu hai doi sang 13h','xoa giup toi quan dau'])
    assert.match(comparisonEditQuestion(text,pair,visits),/thứ mấy/);
  assert.equal(comparisonEditQuestion('quan thu hai doi chieu luc nao',pair,visits),undefined);
  assert.equal(resolveVisitOrdinal('dau',visits,[{id:'other',visitId:visits[0].id}]),undefined);
});

test('P0 · do not guess which day, or turn an impact question into approval',()=>{
  const text='Dịch lượt thứ ba của ngày sang 13h15 giúp tôi';
  assert.equal(decide(text).command.id,'visit2');
  assert.equal(decide(text,{},false,{...calendar,end:2300}).reason,'day');
  assert.equal(decide(text+'?').question,true);
  assert.equal(decide(text+' nếu còn vé'),undefined);
  assert.equal(decide(text,{pending:'question'}),undefined);
});

test('P0 · one exact answer binds to a pending clock, without confirming it',()=>{
  const form=missingTimeQuestion({},vietnamese('Đổi giờ lượt thứ bảy hộ tôi nhé'));
  assert.ok(form);
  for (const text of ['15:12 chiều','Lúc 3h12 chiều','15h12 nhé'])
    assert.equal(timeReply(form,text),'Dời lượt thứ bảy sang 15h12');
  for (const text of ['15:12 sáng','15:12?','15:','-15h','15h rồi chốt','15h hay 16h','tầm 15:12','trước 15:12'])
    assert.equal(timeReply(form,text),undefined,text);
});

test('P0 · a property question, a search refinement and an edit have distinct targets',()=>{
  const places=[{explore:{features:[{id:'green',label:'Không gian xanh'}]}}];
  assert.match(featureInquiry(vietnamese('Điểm ba có nhiều cây xanh không?'),places),/Không gian xanh.*diem ba/);
  assert.ok(!featureInquiry(vietnamese('Điểm ba có nhiều cây xanh và có bể bơi không?'),places));
  const refine=text=>browseSlots(vietnamese(text),places,{refine:true});
  assert.equal(refine('Thay sở thích, tôi cần nơi có không gian xanh').query,'Không gian xanh');
  for (const text of ['Thay quán đầu bằng nơi nhiều cây xanh','Đổi nhu cầu, cần nhiều cây xanh và hồ bơi'])
    assert.ok(!refine(text));
});

test('P0 · refusing an outstanding operation revokes it before mixed-intent routing',()=>{
  const pending={pending:'proposal'};
  for(const refusal of ['Đừng áp dụng', 'Không lưu', 'Khoan xác nhận', 'Chưa muốn thực hiện', 'Tôi rút lại']) {
    for(const tail of [' đề xuất đó', ', cứ để nguyên nháp', ' rồi dời lượt khác']) {
      const result=routeChat(refusal+tail,pending);
      assert.equal(result.reason,'cancel',refusal+tail);
      assert.equal(result.writeEligible,false);
      assert.equal(result.readOnly,true);
    }
  }
});

test('P0 · chat approval needs one explicit pending proposal and an unconditional decision',()=>{
  const memory={pending:'proposal'};
  const approval=routeChat('Áp dụng phương án đó',memory);
  assert.equal(approval.reason,'confirm_proposal');
  assert.equal(approval.writeEligible,true);
  assert.equal(approval.requiresClarification,false);
  assert.notEqual(routeChat('Áp dụng phương án đó').reason,'confirm_proposal');
  for (const message of ['Áp dụng phương án đó?', 'Nếu không áp dụng thì sao?', 'Đừng hủy đề xuất',
    'Áp dụng phương án đó nếu trời đẹp','Áp dụng phương án đó rồi xóa lượt cuối','Đưa quán đó vào lịch']) {
    const result=routeChat(message,memory);
    assert.notEqual(result.reason,'confirm_proposal',message);
    assert.equal(result.writeEligible,false,message);
    assert.notEqual(result.reason,'cancel',message);
  }
});

test('P0 · bind an ordinal and a clock before polite endings without granting a direct edit',()=>{
  for (const suffix of ['giúp mình với','hộ tôi','giùm tớ nha','giúp bạn nhé']) {
    const move=decide('Chuyển lượt thứ tư đến 15h12 '+suffix);
    assert.deepEqual(move?.command,{type:'move',id:'visit3',start:912},suffix);
    const pair=decide('Dời lượt thứ ba sang 17h20 '+suffix+', giữ điểm thứ hai');
    assert.equal(pair?.pair?.move.id,'visit2',suffix);
    assert.equal(pair.pair.keep.id,'visit1');
  }
  for(const tail of ['nếu còn chỗ','đừng đổi nữa','hoặc 16h','trừ thứ tư','hồ Tây','khoảng 15 phút'])
    assert.ok(!decide('Chuyển lượt thứ tư đến 15h12 '+tail)?.command,tail);
});

test('P0 · request only the missing clock and distinguish exact corrections from uncertainty',()=>{
  const form=missingTimeQuestion({},vietnamese('Đổi giờ ghé lượt thứ ba giúp tôi'));
  assert.ok(form);
  for(const answer of ['Đúng 16h25 nhé','Không phải tầm, chính xác 16:25','Khoảng thì không, đúng 16h25'])
    assert.equal(timeReply(form,answer),'Dời lượt thứ ba sang 16h25',answer);
  for(const answer of ['không đúng 16h25','Đừng 16h25','đúng 16h25 nếu được','Tầm 16h25','16h hay đúng 16h25','Đúng 16h25?'])
    assert.equal(timeReply(form,answer),undefined,answer);
});

test('P0 · a preference reset changes the search object only in a browsing context',()=>{
  const places=[{explore:{features:[{id:'green',label:'Không gian xanh'}]}}];
  for (const head of ['Đổi gu nhé, bây giờ','Thay tiêu chí, giờ','Đổi nhu cầu, hiện tại']) {
    const input=vietnamese(head+' tôi muốn tìm chỗ có không gian xanh');
    assert.equal(browseSlots(input,places,{refine:true})?.query,'Không gian xanh');
    assert.equal(browseSlots(input,places),undefined);
  }
  for(const other of ['và có phòng riêng','lúc 16h','nhưng đừng đổi giờ','và bỏ điểm ba'])
    assert.equal(browseSlots(vietnamese('Đổi gu, giờ cần nơi có không gian xanh '+other),places,{refine:true}),undefined);
});

test('P0 · a bare relative reference is not visit six, incomplete clocks do not authorize proposals',()=>{
  for (const text of ['Dời lần ghé sau đến 16h hộ tôi','Giữ lần ghé đầu, dời lần ghé sau sang 14h',
    'Chuyển lượt thứ ba đến 13: giúp tôi với','Dời điểm thứ tư sang -13h20 hộ tớ']) {
    const result=decide(text);
    assert.ok(!result?.pair && !result?.command,text);
  }
  assert.equal(decide('Dời lượt thứ sáu đến 16h hộ tôi').command.id,'visit5');
  assert.equal(decide('Dời điểm đầu sang 14h nhé'),undefined,'keep existing direct path');
});

test('P0 · reject ambiguous edits before any punctuation-stripping fallback',()=>{
  for(const [text,reason] of [['Dời điểm đầu sang -14h','invalid_clock'],['Chuyển điểm cuối tới 17:','invalid_clock'],
    ['Giữ điểm đầu, chuyển lần ghé sau tới 11h','visit_position']]){
    const result=routeChat(text,{},{visits});
    assert.equal(result.reason,reason);
    assert.ok(result.readOnly && result.requiresClarification && !result.writeEligible);
  }
});

test('P0 · permute eight Visit IDs, polite endings and clause order without changing target roles',()=>{
  const events=visits.slice(0,8);
  const draft={...calendar,events:[...events.toReversed(),{id:'manual',start:550,end:565}]};
  for(const [i,move] of events.entries()) for(const [j,keep] of events.entries()) {
    if (i===j) continue;
    for(const ending of ['hộ tớ','giúp tôi nhé','giùm mình với']) {
      const a='Chuyển lượt thứ '+(i+1)+' đến 13h11 '+ending;
      const b='Giữ điểm thứ '+(j+1);
      for(const query of [a+', '+b,b+'; '+a]) {
        const result=decide(query,{},false,draft);
        assert.equal(result?.pair?.move.id,move.id,query);
        assert.equal(result.pair.keep.id,keep.id,query);
        assert.equal(result.command,undefined);
        assert.ok(!decide(query+'?',{},false,draft)?.pair);
      }
    }
  }
});

test('P0.3 · a simulation stays read-only with or without a question mark',()=>{
  for (const lead of ['Coi thử','Xem thử','Thử','Xem trước']) {
    for (const tail of ['',' có bị trùng không',' có vướng gì không?',' có xung đột không']) {
      const text=lead+' chuyển điểm thứ tư sang 15:05'+tail;
      const route=routeChat(text,{},{visits});
      assert.ok(route.readOnly && !route.writeEligible,text);
      const result=decide(text);
      assert.equal(result?.question,true,text);
      assert.deepEqual(result.command,{type:'move',id:'visit3',start:905});
    }
  }
  const question=routeChat('Dời điểm thứ ba sang 16h có bị trùng không',{},{visits});
  assert.ok(question.readOnly && !question.writeEligible);
  for (const tail of [' nếu trời đẹp',' rồi bỏ lượt cuối',' nhưng chỉ sau 16h',' trừ ngày mai',' hoặc 15h20',' 15:0599'])
    assert.ok(!decide('Coi thử dời lượt thứ tư sang 15:05'+tail)?.command,tail);
});

test('P0.3 · bind revisions from scratch, keeping fixed visits and rejecting unknown clauses',()=>{
  const draft=structuredClone(calendar);
  draft.events.find(e=>e.id==='visit1').fixed=true;
  const keep='giữ điểm thứ hai', change='chuyển lượt thứ tư tới 15:05';
  for (const head of ['Vậy','Thế thì','Ý tôi là','Ý tớ là','Vậy,','Ý mình là,']) {
    for (const text of [head+' '+keep+', '+change,head+' '+change+'; '+keep]) {
      const result=decide(text,{},false,draft);
      assert.equal(result?.pair?.move.id,'visit3',text);
      assert.equal(result.pair.keep.id,'visit1');
      assert.ok(!decide(text+'?',{},false,draft)?.pair);
    }
    for(const text of [head+' đừng '+change+', '+keep,head+' '+change+', '+keep+' nếu kịp',
      head+' giữ điểm đầu, dời điểm hai đến 15:05',head+' '+change+', giữ điểm bốn'])
      assert.ok(!decide(text,{},false,draft)?.pair,text);
  }
});

test('P0.3 · out-of-range ordinals ask for a visit, never clamp or count a manual event',()=>{
  for (const n of ['0','10','mười','22']) {
    const text='Chuyển lượt ghé thứ '+n+' đến 15h10 trong lịch';
    assert.equal(decide(text)?.reason,'position',text);
    assert.equal(decide(text,{order:{ids:['branch0']}}),undefined);
  }
  assert.equal(decide('Dời lượt thứ chín tới 15:05 hộ tôi').command.id,'visit8');
});

test('P0.3 · acknowledging a time still requires a complete edit and matching simulation',()=>{
  for(const lead of ['Khung giờ này được','Giờ đó ổn','Mốc ấy hợp lý']){
    const text=lead+', chuyển điểm thứ tư tới 15:05';
    const result=decide(text);
    assert.equal(result?.needsPreview,true,text);
    assert.deepEqual(result.command,{type:'move',id:'visit3',start:905});
    assert.deepEqual(decide(lead),{reason:'acknowledgement'});
    assert.deepEqual(decide(text+' nếu được'),{reason:'acknowledgement'});
  }
});

test('P0.4 · bind a destination clock independently of the politeness marker',()=>{
  for(const verb of ['Dịch','Chuyển','Đẩy','Dời']) for(const suffix of ['',' đi bạn',' nha',' giúp tớ']) {
    const text=verb+' điểm thứ tư về 15h05'+suffix;
    const result=decide(text);
    assert.deepEqual(result?.command,{type:'move',id:'visit3',start:905},text);
    assert.equal(result.question,false);
    assert.equal(decide(text+'?')?.question,true);
  }
  for(const tail of [' nếu có thể',' nếu không mưa',' hoặc 16h',' trước 18h',' và bỏ chỗ đầu'])
    assert.ok(!decide('Chuyển điểm ba về 15h05'+tail)?.command,tail);
  assert.ok(!decide('Dịch lượt ba vé 15h05 đi bạn')?.command);
  for(const verb of ['rút lại','hủy']) {
    const result=routeChat('Tôi '+verb+' yêu cầu đổi giờ vừa rồi',{pending:'proposal'});
    assert.ok(result.readOnly && !result.writeEligible && result.reason==='cancel');
  }
});

test('P0.4 · a question or a protected visit can only reach a simulation',()=>{
  const move='Dời điểm thứ ba sang 15:05';
  for(const [keep,tail] of [['đừng chạm vào lượt đầu',''],['đừng đụng đến điểm đầu',''],
    ['đừng sửa điểm đầu',''],['không sửa lượt đầu',''],['đừng đổi giờ lượt đầu',''],
    ['giữ điểm đầu',' được không'],['giữ nguyên lượt đầu',' có bị trùng không?']]) {
    for(const text of [move+', '+keep+tail,keep+' và '+move+tail]){
      const result=decide(text);
      assert.deepEqual(result?.frame?.operations.map(o=>o.op).sort(),['keep','move'],text);
      assert.ok(!result.pair && !result.command,text);
      const route=routeChat(text,{},{visits});
      assert.ok(route.readOnly && !route.writeEligible,text);
    }
  }
  for(const text of ['Thử '+move+', giữ lượt đầu','Giữ lượt đầu, xem thử '+move]){
    const result=decide(text);
    assert.ok(result?.frame && !result.pair && !result.command,text);
  }
  for(const text of ['Đừng dời điểm ba sang 15:05, giữ điểm đầu',
    move+', đừng giữ điểm đầu',move+', đừng sửa điểm đầu nếu trời đẹp',
    move+', đừng dùng điểm đầu',move+', đừng xóa lượt đầu rồi dời lượt hai'])
    assert.ok(!decide(text)?.frame,text);
});

test('P0.4 · withdrawing an edit can coexist with a read-only schedule lookup',()=>{
  for (const stop of ['Đừng sửa nữa, ','Khoan đổi lịch; ','']) {
    for(const read of ['chỉ xem giờ lượt thứ tư thôi','tra khung giờ của điểm đầu trong lịch','xem giờ ghé điểm ba']) {
      const result=routeChat(stop+read,{pending:'proposal'},{visits});
      assert.equal(result.reason,'visit_time',stop+read);
      assert.equal(!!result.withdrawEdit,!!stop);
      assert.ok(result.readOnly && !result.writeEligible);
    }
  }
  for(const query of ['đừng xem giờ điểm ba','xem giờ mở cửa điểm ba','chỉ xem giờ phương án thứ hai',
    'xem giờ điểm đầu rồi dời điểm ba','xem giờ lượt sau','xem giờ điểm ba nếu đổi sang 13h'])
    assert.notEqual(routeChat(query,{},{visits}).reason,'visit_time',query);
  const pending={pending:'proposal'};
  assert.equal(routeChat('Đừng sửa nữa, chỉ xem giờ lượt sau',pending).reason,'cancel');
  assert.notEqual(routeChat('Đừng sửa lượt hai, chỉ dời lượt đầu',pending).reason,'cancel');
});

test('P0.4 · accent folding must not turn a source question or food preference into refusal',()=>{
  const memory={placeId:'branch0'};
  assert.equal(routeChat('Đây là nguồn không chính thức à?',memory).reason,'inquiry');
  assert.notEqual(routeChat('Tìm cà phê không sữa',memory).reason,'negative');
  for (const keep of ['không sửa lượt hai','không chỉnh điểm thứ hai','không chạm tới lượt hai']) {
    const text='Chuyển điểm thứ ba tới 14:05, '+keep;
    const route=routeChat(text,{},{visits});
    assert.ok(route.readOnly && !route.writeEligible,text);
    const local=decide(text);
    assert.ok(local?.frame && !local.pair && !local.command,text);
  }
});
