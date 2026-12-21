import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentExplore} from '../scripts/current-explore.mjs';
import {openExplore} from '../scripts/explore.mjs';
import {agentSearch} from '../public/agent-schedule.js';
import {searchLibraryPlaces} from '../public/data.js';

test('D13 standalone catalog is signed, has no implicit status upgrade and excludes suspended branches',t=>{
  const load=k=>JSON.parse(readFileSync(new URL('../scripts/release/'+k+'.json',import.meta.url)));
  const signed=load('signed'),dataset=load('hanoi'),health=load('health');
  assert.throws(()=>openExplore(signed,dataset));
  assert.throws(()=>openExplore(signed,dataset,Date.now,{...health,body:health.body+' '}));
  const catalog=currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
  t.after(()=>catalog.close());
  const {places,retired}=catalog.publicSnapshot();
  assert.equal(new Set([...places,...retired].map(p=>p.id)).size,107);
  assert.equal(places.length,105);
  assert.equal(places.filter(p=>p.explore.health.state==='UNKNOWN').length,101);
  assert.equal(places.filter(p=>p.image).length,42);
  assert.equal(places.flatMap(p=>p.explore.gallery??[]).length,7);
  assert.ok(places.every(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&p.explore.health));
  for(const p of retired){
    assert.equal(p.unavailable,'uncertain');
    assert.ok(!agentSearch({text:p.name},places,{wardIds:[]}).rows.some(x=>x.id===p.id));
    assert.ok(!searchLibraryPlaces(p.name,'',places).some(x=>x.id===p.id));
  }
});
