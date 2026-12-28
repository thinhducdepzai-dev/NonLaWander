import test from 'node:test';
import assert from 'node:assert/strict';
import {cases,initial,expected,grade,summarize} from '../scripts/w3/intake/e2e/score.mjs';
import {scripted} from '../scripts/w3/intake/e2e/mock.mjs';

test('P0.1 · fixed denominator, missing steps and failed consent cannot earn a journey',()=>{
  const rows=cases.flatMap(([id])=>[1,2].map(n=>({key:id+'/'+n,pass:true,calls:0,checks:{unchanged:true}})));
  const ends=cases.map(([id])=>({id,pass:true}));
  assert.deepEqual(summarize([],[]).turns,[0,48]);
  assert.deepEqual(summarize(rows,ends).journeys,[24,24]);
  assert.deepEqual(summarize(rows.slice(1),ends).journeys,[23,24]);
  ends[1].pass=false;
  assert.deepEqual(summarize(rows.slice(1),ends).journeys,[22,24]);
  assert.throws(()=>summarize([...rows,rows[1]],ends));
  assert.throws(()=>summarize(rows,[...ends,ends[1]]));
});

test('P0.1 · whole-state comparison catches unintended effects, transfer and a lost reload',()=>{
  const before={revision:1,state:initial('time')};
  const after={revision:2,state:expected('E1',1).state,reply:'OK',ready:true};
  const check=(response,unchanged=true,reload=true,calls=0)=>grade('E1',1,before,response,true,unchanged,reload,calls);
  assert.equal(check(after).pass,true);
  assert.equal(check({...after,state:{...after.state,people:5}}).wrongChange,true);
  assert.equal(check(after,false).pass,false);
  assert.equal(check(after,true,false).pass,false);
  assert.equal(check(after,true,true,2).pass,false);
  assert.equal(check({...after,revision:1}).pass,false);
  const hold=grade('X1',1,before,{...after,state:before.state},true,true,true,0);
  assert.equal(hold.opened,true);
  assert.equal(hold.pass,false);
});

test('P0.1 · hard negatives and pending amounts remain independent from scripted answers',()=>{
  const message=cases.find(([id])=>id==='H2')[2];
  assert.equal(scripted(message).intent,'day_start');
  assert.equal(expected('H2',1).ready,false);
  assert.equal(expected('E5',1).state.pendingBudget.daily,true);
  assert.equal(expected('E5',1).state.budget,undefined);
  assert.deepEqual(expected('X6',2).state.budget,{amount:1300000,unit:'person'});
  assert.throws(()=>scripted(''));
});

test('P0.1 · carrying an earlier miss forward is not a second unrequested mutation',()=>{
  const state=initial('time');
  const second={...state,starts:state.starts.with(0,505)};
  const row=grade('E1',2,{revision:2,state},{revision:3,state:second,ready:true,reply:'OK'},true,true,true,0);
  assert.equal(row.pass,false);
  assert.equal(row.wrongChange,false);
});
