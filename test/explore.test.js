import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createWanderServer} from '../server.mjs';
import {openExplore} from '../scripts/explore.mjs';
import {calendarCosts,openingNote,wallMinute,calendarCommand} from '../public/calendar.js';
import {agentTry} from '../public/agent-schedule.js';

test('Explore ignores production settings and disables all review writes',async t=>{
  const explore={publicSnapshot:()=>({places:[],explore:'test'}),close(){}};
  const server=createWanderServer({explore,testData:true,env:{NONLA_LIBRARY_DB:'/no-such-path/db',NONLA_LLM_MODE:'openai'},
    authenticateLibraryReviewer:()=>({id:'test'}),ai:{mode:'openai'}});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const api=path=>fetch('http://127.0.0.1:'+server.address().port+'/api/'+path);
  assert.deepEqual(await (await api('library')).json(),{version:1,places:[],explore:'test'});
  assert.equal((await (await api('wander-ai/status')).json()).mode,'mock');
  assert.equal((await (await api('library/review')).json()).canApprove,false);
  assert.throws(()=>openExplore({body:'{}',signature:'invalid'},{}),/Invalid Explore/);
});

test('Explore manual duration is approximate, unknown hours and prices block constrained scheduling',()=>{
  const p={id:'test',name:'Điểm thử',duration:60,explore:{state:'PARTIAL'},cost:null};
  const start=wallMinute('2026-12-20','12:00'),end=start+120;
  const event={placeId:p.id,title:p.name,start,end:start+30,category:'sight'};
  const calendar={start,end,events:[]},catalog={test:p};
  assert.deepEqual(calendarCommand(calendar,{type:'create',event},100000,catalog).issues,[]);
  assert.equal(calendarCosts([event],undefined,catalog).missingCostCount,1);
  const attempt=budget=>agentTry({calendar,catalog,criteria:{exactIds:['test']},
    window:{start,end,exact:true},candidates:[{id:p.id}],budget,repair:false});
  assert.ok(!attempt(null).valid?.length);
  p.hours=[{start:'00:00',end:'24:00'}];
  assert.equal(openingNote(event,catalog),'');
  assert.equal(attempt(null).valid.length,1);
  assert.ok(!attempt(100000).valid?.length);
});

test('Explore filters the same pins and ticket scope without treating unknown or item prices as free',async()=>{
  const {pinZone,exploreMatch,searchLibraryPlaces}=await import('../public/data.js');
  const ring=n=>[[n,n],[10-n,n],[10-n,10-n],[n,10-n],[n,n]];
  const polygons=[{properties:{name:'Vùng'},geometry:{coordinates:[[ring(0),ring(2)]]}}];
  assert.equal(pinZone({lat:1,lon:1},polygons),'Vùng');
  assert.equal(pinZone({lat:5,lon:5},polygons),undefined);
  const p={name:'Bánh cuốn',category:'Đồ ăn',explore:{zone:'Vùng'},cost:null};
  for(const q of ['banh cuon','Bánh cuốn','vung'])assert.equal(searchLibraryPlaces(q,'Đồ ăn',[p]).length,1);
  assert.equal(exploreMatch(p,'Vùng','300000'),false);
  assert.equal(exploreMatch(p,'','unknown'),true);
  p.explore.reference={amount:50000};
  assert.equal(exploreMatch(p,'Vùng','50000'),true);
  assert.equal(exploreMatch(p,'Vùng','40000'),false);
  assert.equal(exploreMatch(p,'Khác','50000'),false);
  assert.equal(exploreMatch(p,'','visit-300000'),false);
  assert.equal(exploreMatch({...p,cost:300000},'','visit-300000'),true);
  assert.equal(exploreMatch({...p,cost:300001},'','visit-300000'),false);
  assert.equal(p.cost,null);
});

test('Signed Explore composes accents and preferences, preserves qualifiers and encodes search links',async()=>{
  const {searchLibraryPlaces,exploreSearchLinks}=await import('../public/data.js');
  const {placeCandidate}=await import('../public/calendar-options.js');
  const point={name:'A & B',category:'Trà',address:'2 C, Hà Nội',description:'Quán cà phê',icon:'coffee',
    vibes:['reading','study'],explore:{features:[{id:'reading',label:'Đọc sách',kind:'review'},
      {id:'study',label:'Học tập',kind:'suggestion'}]},cost:null};
  const direct={...point,name:'Quán khác',explore:{features:[{id:'study',label:'Học tập',kind:'site'}]}};
  for(const query of ['cafe hoc tap','Cà phê học tập'])assert.deepEqual(searchLibraryPlaces(query,'Trà',[point,direct]),[direct,point]);
  assert.deepEqual(searchLibraryPlaces('cafe yen tinh','',[point]),[]);
  assert.deepEqual(searchLibraryPlaces('hoc','Khác',[point]),[]);
  assert.deepEqual(searchLibraryPlaces('','',[point]),[point]);
  const candidate=placeCandidate(point,{describe:()=>({})});
  assert.equal(candidate.price,null);
  assert.deepEqual(candidate.evidence,['Nhận xét · Đọc sách','Trà']);
  for(const link of exploreSearchLinks(point)){
    const params=new URL(link.url).searchParams;
    assert.equal(params.get('q'),'A & B 2 C, Hà Nội');
    assert.equal(params.size,1);
    assert.match(link.title,/^Tìm trên /);
  }
});
