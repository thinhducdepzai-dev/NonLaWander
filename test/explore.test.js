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
