import test from 'node:test';
import assert from 'node:assert/strict';
import { checkOverlap,verify } from '../scripts/w3/round2/lock.mjs';
import { grade,report } from '../scripts/w3/round2/score.mjs';

test('W3 round 2 · sealed prompts, distinct wording and complete denominator',()=>{
  const {cases}=verify();
  assert.equal(checkOverlap(cases).utterances,67);
  assert.throws(()=>checkOverlap(cases,[cases[0][2][0][0].toUpperCase()]),/duplicate/);
  const row={id:'E01',step:1,checks:{intent:true,policy:true}};
  const result=report(cases,[row]);
  assert.deepEqual(result.journeys,[1,40]);
  assert.equal(result.missing.length,66);
  assert.throws(()=>report(cases,[row,row]),/Duplicate/);
  assert.throws(()=>report(cases,[{...row,step:99}]),/Unexpected/);
});

test('W3 round 2 · resolve the first result by displayed order and reject missing context',()=>{
  const places=[{name:'Alpha',address:'A1',explore:{}},{name:'Beta',address:'B2',explore:{}}];
  const grounded=previous=>grade({ref:'first',fact:'address'},{conversation:{}},
    {text:'Beta B2'},places,previous).checks.grounded;
  assert.equal(grounded([1,0]),true);
  assert.equal(grounded([0,1]),false);
  assert.equal(grounded([]),false);
});
