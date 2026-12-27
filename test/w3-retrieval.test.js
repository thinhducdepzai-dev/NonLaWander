import test from 'node:test';
import assert from 'node:assert/strict';
import { searchLibraryPlaces } from '../public/data.js';
import { agentSearch } from '../public/agent-schedule.js';
import { exploreRequest, preferredExploreIds } from '../public/explore-retrieval.js';
import { browseSlots } from '../public/semantic-slots.js';
import { vietnamese } from '../public/chat-routing.js';

const labels = {quiet:'Yên tĩnh',slow:'Thư thả',study:'Học tập',reading:'Đọc sách',
  balcony:'Ban công',date:'Hẹn hò',cafe:'Cà phê',work:'Làm việc'};
function branch(id, features, name='Cơ sở '+id) {
  return {id,name,description:'Quán cà phê',category:'Khám phá',duration:45,vibes:features,
    explore:{features:features.map(id=>({id,label:labels[id],kind:'review'}))}};
}
const catalog=[
  branch('garden',['cafe','balcony','date','slow']),
  branch('desk',['cafe','balcony','quiet','study','reading']),
  branch('lounge',['cafe','quiet','work','slow']),
  branch('title',['cafe','balcony'],'Hẹn hò'),
];
const ids = rows=>rows.map(p=>p.id);
function check(query,expected,places=catalog) {
  assert.deepEqual(ids(searchLibraryPlaces(query,'',places)),expected,query);
  assert.deepEqual(ids(agentSearch({text:query},places,{wardIds:[]}).rows),expected,query);
}

test('W3 retrieval · purpose and degree bind to adjacent features across clauses',()=>{
  check('Tìm nơi hợp để học bài và yên tĩnh một chút',['desk']);
  check('ca phe thu tha mot ti phu hop voi lam viec',['lounge']);
  check('Quán cà phê có ban công hợp hẹn hò',['garden']);
  check('Cho tôi xem các quán cà phê phù hợp để làm việc',['lounge']);
  check('Hợp đọc sách, có ban công',['desk']);
  const slots=browseSlots(vietnamese('Tìm quán cà phê hợp học tập, ưu tiên thư thả một chút'),catalog);
  assert.deepEqual(slots?.features.map(f=>[f.id,f.strength]),
    [['cafe','required'],['study','required'],['slow','preferred']]);
});

test('W3 retrieval · a preference reorders only eligible branches and exclusions survive',()=>{
  const query='Cà phê có ban công ưu tiên phù hợp để đọc sách trừ Hẹn hò';
  const matches=searchLibraryPlaces(query,'',catalog);
  check(query,['desk','garden']);
  assert.deepEqual([...preferredExploreIds(query,matches,catalog)],['desk']);
  const request=exploreRequest(query,catalog);
  assert.equal(request.excluded,'hen ho');
  assert.equal(request.preferred,'doc sach');
  check('Cà phê hợp làm việc ưu tiên yên ắng một chút',['lounge']);
});

test('W3 retrieval · no cross-branch proof, skipped conditions, guessed negation or unavailable evidence',()=>{
  for (const query of ['Hợp hẹn hò có Wi-Fi','Hợp làm việc có ban công','Thư thả một chút và có bãi xe',
    'Cà phê không hợp học tập','Cà phê hợp trượt băng','Yên tĩnh hoặc hợp làm việc',
    'Cà phê hợp','Một chút cà phê','Có ban công một chút','Hợp học tập dưới 40k',
    'Hợp làm việc nhưng bắt buộc có máy chiếu','Quán cà phê họp báo']) check(query,[]);
  check('Cà phê hợp hẹn hò',[],catalog.map(p=>p.id==='garden'?{...p,unavailable:'closed'}:p));
  check('Cà phê hợp hẹn hò',[],[catalog[3]]);
  const named = [...catalog,branch('balcony-name',['date'],'Ban Công'),
    branch('reading-name',['quiet'],'Đọc Sách')];
  check('Ban công và phù hợp cho hẹn hò',['garden'],named);
  check('Đọc sách yên tĩnh một chút',['desk'],named);
});

test('W3 retrieval · changing the expression or order keeps the intersection of branch IDs',()=>{
  for (const activity of ['work','reading','date','study']) {
    for (const trait of ['slow','quiet']) {
      const expected=catalog.filter(p=>p.vibes.includes(activity) && p.vibes.includes(trait));
      for (const marker of ['hợp','phù hợp với','thích hợp để','dành cho']) {
        const purpose=marker+' '+labels[activity];
        const quality=labels[trait]+' một xíu';
        for (const parts of [[purpose,quality],[quality,purpose]]) {
          check('Tìm nơi '+parts.join(' và '),ids(expected));
        }
      }
    }
  }
});

test('P1 · paired conjunctions intersect features, including when a name imitates one',()=>{
  const named=[...catalog,branch('named',['reading'],'Ban Công')];
  for (const a of ['có ban công','yên tĩnh']) {
    for (const b of ['ngồi đọc sách','hợp để học bài']) {
      for (const [first,last] of [[a,b],[b,a]]) {
        check('Tìm nơi vừa '+first+' vừa '+last,['desk'],named);
      }
    }
  }
  for (const suffix of [' vừa có phòng họp',' vừa', ' hoặc thư thả', ' và có sạc xe'])
    check('Quán vừa có ban công vừa ngồi đọc sách'+suffix,[]);
  check('Quán vừa có ban công',[]);
  check('Có quán nào vừa có ban công vừa ngồi làm việc được không?',[]);
  check('Quán yên tĩnh mà phải có ban công',['desk']);
  check('Quán yên tĩnh mà phải có phòng thu riêng',[]);
});

test('P1 · style markers, soft ranking and named exclusions stay in separate clauses',()=>{
  const vintage={id:'vintage',label:'Vintage',kind:'review'};
  const places=catalog.map(p=>p.id==='lounge'?p:{...p,explore:{features:[...p.explore.features,vintage]}});
  check('Tìm quán có ban công kiểu vintage ưu tiên hẹn hò trừ Hẹn hò',['garden','desk'],places);
  check('Tìm nơi vừa có ban công vừa vintage ưu tiên yên tĩnh trừ Hẹn hò',['desk','garden'],places);
  check('Tìm quán kiểu yên tĩnh có phòng riêng',[],places);
  check('Tìm nơi vừa có ban công vừa vintage trừ nơi chưa rõ',[],places);
  check('Tìm quán ban công kiểu làm việc',[],places);
});

test('P1 · browse requests keep unknown constraints, location and exclusions',async()=>{
  const { exploreIntent }=await import('../public/chat-routing.js');
  const read=text=>exploreIntent(vietnamese(text));
  for(const head of ['Chỉ tớ','Muốn tìm','Lọc','Gợi ý','Dù lịch kín, vẫn cho tôi xem']){
    const query=read(head+' nơi có ban công và yên tĩnh giúp mình');
    assert.equal(query?.browse,true,head);
    check(query.query,['desk']);
  }
  const q=read('tim quan yen tinh o ha noi giup to');
  assert.ok(q.query.includes('ha noi'));
  check(q.query,['desk','lounge']);
  check(read('Muốn tìm nơi ngồi đọc sách trừ Cơ sở desk').query,[]);
  check(read('Lọc quán hợp học bài mà phải có máy chiếu').query,[]);
  assert.equal(read('Lọc quán yên tĩnh lúc 17:20').browse,false);
  assert.ok(!read('Dù phải có phòng họp, cứ xem nơi yên tĩnh')?.browse);
  assert.ok(!read('Chỉ mình cách xóa điểm đầu')?.browse);
});
