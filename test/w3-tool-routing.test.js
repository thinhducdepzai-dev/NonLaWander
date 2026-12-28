import test from 'node:test';
import assert from 'node:assert/strict';
import { clockQuote, exploreIntent, fallbackDomain, routeChat, vietnamese } from '../public/chat-routing.js';
import { missingTimeQuestion, timeReply } from '../public/chat-clarification.js';
import { ambiguousOccurrence, localVisitTurn, namedCard, visitPrice } from '../public/semantic-slots.js';
import { mayAutoApply } from '../public/agent-execution.js';
import { searchLibraryPlaces } from '../public/data.js';

const visits=['a','b','c','b','e'].map((placeId,i)=>({
  id:'v'+i,placeId,start:510+i*110,end:550+i*110,category:i%2 ? 'food':'cafe',
}));
const calendar={start:420,end:1350,events:visits.toReversed()};
const route=(text,list=visits)=>routeChat(text,{},{visits:list,available:false});
function local(text,ids,memory={}) {
  const routing=route(text);
  return localVisitTurn(routing.input,calendar,routing,memory,false,ids);
}
const features={indoor:'Trong nhà',study:'Học tập',green:'Không gian xanh'};
const places=[['indoor','study'],['study'],['green','indoor']].map((ids,i)=>({
  id:'p'+i,name:'Quán Lá '+i,description:'Quán cà phê',duration:40,
  explore:{features:ids.map(id=>({id,label:features[id],kind:'review'}))},
}));

test('W3 · preserve location nouns and intersect conditions on one branch',()=>{
  for (const text of ['Cho xem các quán học tập ở trong nhà','Tim noi trong nha ma con hop hoc bai',
    'Nơi nào có trong nhà mà còn hợp học tập vậy?', 'Tìm chỗ trong nhà và học tập nha']) {
    const request=exploreIntent(vietnamese(text));
    assert.ok(request?.browse,text);
    assert.deepEqual(searchLibraryPlaces(request.query,'',places).map(p=>p.id),['p0'],text);
  }
  for (const suffix of [' và có bể bơi',' mà còn có tủ đồ',' hoặc học tập',' không học tập'])
    assert.deepEqual(searchLibraryPlaces('Trong nhà'+suffix,'',places),[]);
});

test('W3 · reset only a browse filter, never a scheduled visit or a time restriction',()=>{
  const query=vietnamese('Không cần phòng tập nữa, lọc quán có không gian xanh');
  assert.equal(exploreIntent(query),undefined);
  assert.deepEqual(exploreIntent(query,{refining:true}),{query:'quan co khong gian xanh',browse:true});
  for (const text of ['Không cần đổi giờ nữa, tìm nơi học tập','Không cần lượt hai nữa, tìm nơi học tập',
    'Cho xem giờ của lượt cuối','Không cần phòng tập nữa, tìm quán lúc 11h'])
    assert.equal(exploreIntent(vietnamese(text),{refining:true}),undefined,text);
  assert.equal(fallbackDomain('Chắc còn thiếu một lượt trong nháp'),'schedule');
  assert.equal(fallbackDomain('Địa chỉ ấy nằm bên nào?'),'inquiry');
  assert.equal(fallbackDomain('Thế là sao nhỉ?'),undefined);
});

test('W3 · explicit card requires a unique name, no extra operation or unsupported condition',()=>{
  const text='Mình muốn xem thẻ Quán Lá 2 thôi';
  assert.deepEqual(namedCard(vietnamese(text),places),{browse:true,query:'quan la 2'});
  for (const other of [' rồi xóa lượt ba',' lúc 8h',' có phòng riêng',' và Quán Lá 0'])
    assert.equal(namedCard(vietnamese(text+other),places),undefined);
  assert.equal(namedCard(vietnamese(text),[...places,{...places[2],id:'extra'}]),undefined);
});

test('W3 · exact minute belongs to the pending turn but never grants direct write access',()=>{
  const form=missingTimeQuestion({},vietnamese('Tôi muốn đổi giờ ghé điểm thứ tư'));
  assert.equal(timeReply(form,'Cho vào 16 giờ 47 nha'),'Dời điểm thứ tư sang 16h47');
  for (const t of ['16 giờ 72','16 giờ 8','16 giờ 12 hoặc 15h','16 giờ 31 rồi xóa điểm đầu','-16 giờ 05'])
    assert.equal(timeReply(form,t),undefined,t);
  for (const t of ['16 giờ 83','16 giờ 1','-16 giờ 08']) {
    assert.equal(clockQuote(t),undefined);
    assert.equal(route('Dời điểm đầu đến '+t).reason,'invalid_clock');
  }
  const routing=route('Chuyển điểm đầu sang 10 giờ 43');
  assert.deepEqual(routing.input.times,[{kind:'start',minutes:643}]);
  assert.equal(mayAutoApply({routing,snapshot:{mode:'auto'}}),false);
  assert.equal(route('Mình ghé lại nơi nào hai lần, xem cả hai giờ?').reason,'repeat_visits');
});

test('W3 · bind a repeated occurrence to the displayed group, never the global ordinal',()=>{
  const msg='Cho chuyển lần ghé thứ hai tới 16 giờ 12';
  assert.deepEqual(local(msg,['v1','v3']).command,{type:'move',id:'v3',start:972});
  for (const ids of [undefined,[],['v1'],['v3','v1'],['v2','v3'],['v1','stale']])
    assert.equal(local(msg,ids)?.reason,'position');
  assert.equal(local(msg,['v1','v3'],{order:{ids:['a','b']}}),undefined);
  assert.equal(local(msg+' nếu đủ thời gian',['v1','v3'])?.command,undefined);
  const request=vietnamese('Đổi giờ lần ghé thứ hai');
  assert.equal(ambiguousOccurrence(request,visits,['v1','v3']),true);
  assert.equal(ambiguousOccurrence(request,visits,undefined),true);
  assert.equal(ambiguousOccurrence(request,[visits[3],visits[1]],['v1','v3']),false);
  assert.equal(ambiguousOccurrence(vietnamese('Đổi giờ lượt thứ hai'),visits,['v1','v3']),false);
  const pair='Giữ lần ghé đầu, dời lần ghé thứ hai đến 16h12';
  assert.ok(!local(pair,undefined)?.pair);
  assert.equal(local(pair,['v1','v3']).pair.move.id,'v3');
});

test('W3 · contextual ordinals constrain the group and the price category before lookup',()=>{
  const query='Năm lần ghé cùng một chỗ thì lượt kế cuối lúc nào?';
  const one=visits.map(v=>({...v,placeId:'b'}));
  assert.equal(route(query,one).position,4);
  for (const rows of [visits,one.slice(1)]) assert.ok(route(query,rows).ambiguous);
  assert.equal(route('Lượt ở giữa bắt đầu khi nào?',visits.slice(1)).position,undefined);
  const price=vietnamese('Giá của quán ăn cuối ngày bao nhiêu?');
  assert.equal(visitPrice(price,calendar).event.id,'v3');
  assert.ok(visitPrice(price,{...calendar,end:2400}).ambiguous);
  assert.equal(visitPrice(vietnamese('Giá quán ăn đầu ngày mai bao nhiêu?'),calendar),undefined);
});

test('W3 · sharing a keep predicate works in either direction and cannot elevate a preview',()=>{
  const before=structuredClone(calendar);
  for (const keep of ['Điểm đầu và lượt cuối giữ nguyên','Giữ điểm đầu và lượt cuối']) {
    const move='dời lượt thứ ba tới 13 giờ 12';
    for (const msg of [keep+', '+move,move+'; '+keep]) {
      const action=local(msg);
      assert.equal(action?.pair?.move.id,'v2',msg);
      assert.deepEqual([action.pair.keep.id,action.pair.others[0].id],['v0','v4']);
      assert.equal(action.command,undefined);
      assert.ok(!local(msg+'?')?.pair);
      assert.ok(!local(msg.replace(' và ',' hoặc '))?.pair);
      assert.ok(!local(msg.replace('thứ ba','đầu'))?.pair);
      assert.ok(!local('Chỉ mô phỏng, '+msg)?.pair);
    }
  }
  assert.deepEqual(calendar,before);
});

test('W3 · a relative trial keeps both endpoints and is only a simulation even in auto mode',()=>{
  const before=structuredClone(calendar);
  for (const [ref,id] of [['lượt giữa','v2'],['điểm ở giữa','v2'],['lượt ghé áp chót','v3']]) {
    for (const guard of ['Giữ nguyên hai đầu lịch','Đừng chạm vào hai đầu lịch']) {
      const preview='Thử dời '+ref+' tới 10h45 thì có trùng lịch không?';
      for (const text of [guard+', '+preview,preview+'; '+guard,'Xem thử cho '+ref+' sang 10h45']) {
        const routing=route(text);
        assert.ok(routing.readOnly && !mayAutoApply({routing,snapshot:{mode:'auto'}}),text);
        const result=local(text);
        assert.equal(result?.question,true,text);
        assert.deepEqual(result.command,{type:'move',id,start:645});
        assert.ok(!result.pair);
      }
    }
  }
  assert.deepEqual(calendar,before);
});

test('W3 · no relative trial on incomplete, stale, conflicting or conditional instructions',()=>{
  const msg='Thử dời lượt giữa đến 14:10';
  for (const text of ['Chuyển lượt giữa đến 14:10','Đừng '+msg,'Xóa hai đầu lịch, '+msg,
    msg+' nếu mở cửa',msg+' rồi thêm quán',msg+' hay 16h',msg+' với 90k',msg+' ngày mai',
    'Thử chuyển lượt giữa và lượt cuối đến 12:45','Thử cho điểm giữa sang -15:00'])
    assert.ok(!local(text)?.command,text);
  for (const memory of [{pending:'proposal'},{order:{ids:['a','c']}}])
    assert.ok(!local(msg,undefined,memory)?.command);
  for (const events of [visits.slice(0,4),visits.slice(0,1),visits.map((v,i)=>({...v,fixed:i===2}))]) {
    const text='Giữ hai đầu lịch, '+msg;
    const routing=route(text,events);
    assert.ok(!localVisitTurn(routing.input,{...calendar,events},routing,{})?.command);
  }
});

test('W3 · a hypothetical relative move can protect coordinated endpoints in either order',()=>{
  for (const subject of ['Đầu và cuối','Cuối với đầu','Điểm đầu và điểm cuối']) {
    const trial='nếu chuyển lượt ở chính giữa về 11h20 thì trùng ai không?';
    for (const text of [subject+' giữ nguyên, '+trial,trial+'; '+subject+' cứ y như vậy']) {
      const result=local(text);
      assert.equal(result?.question,true,text);
      assert.deepEqual(result.command,{type:'move',id:'v2',start:680});
      assert.ok(route(text).readOnly);
    }
  }
  for (const msg of ['Nếu cho lượt chính giữa về 10h','Nếu cho điểm chính giữa về 10h thì xóa nhé',
    'Đầu và đầu giữ nguyên, nếu dời lượt giữa tới 9h có trùng không?',
    'Đầu và cuối đều xóa, thử dời điểm chính giữa tới 10h','Giữ nguyên đầu với cuối, nếu trời đẹp cho lượt giữa sang 9h có trùng không?'])
    assert.ok(!local(msg)?.command,msg);
});
