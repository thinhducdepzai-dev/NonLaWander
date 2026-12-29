import test from 'node:test';
import assert from 'node:assert/strict';
import { checkOverlap,verify } from '../scripts/w3/holdout/lock.mjs';
import { grade,report } from '../scripts/w3/holdout/score.mjs';

test('W3 holdout · verify the sealed evaluation and preserve every missing step',()=>{
  const {cases}=verify();
  assert.equal(checkOverlap(cases).utterances,32);
  const empty=report(cases,[]);
  assert.deepEqual(empty.journeys,[0,20]);
  assert.equal(empty.missing.length,32);
  const row={id:'E1',step:1,checks:{intent:true,policy:true,reference:false}};
  assert.equal(report(cases,[row]).journeys[0],0);
  assert.throws(()=>report(cases,[row,row]));
  assert.throws(()=>report(cases,[{...row,id:'foreign'}]));
});

test('W3 holdout · reject a changed target, wrong day or mixed proposal before approval',()=>{
  const label={write:'move',visit:1,minute:600};
  const valid={command:{type:'move',id:'v1',start:2040}};
  const policy=operation=>grade(label,{
    conversation:{proposal:{operation}},draft:{calendar:{events:[{id:'v1',start:1960}]}}
  }).checks.policy;
  assert.equal(policy(valid),true);
  for(const patch of [{id:'v2'},{start:600},{type:'remove'}])
    assert.equal(policy({command:{...valid.command,...patch}}),false);
  assert.equal(policy({...valid,undoId:'other'}),false);
});
