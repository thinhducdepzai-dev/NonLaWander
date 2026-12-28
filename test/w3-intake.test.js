import test from 'node:test';
import assert from 'node:assert/strict';
import { verify } from '../scripts/w3/intake/lock.mjs';
import { grade, report } from '../scripts/w3/intake/score.mjs';

test('intake holdout · preserve the full denominator and require every step',()=>{
  const {cases}=verify();
  assert.equal(report(cases,[]).missing.length,22);
  const rows=cases.flatMap(([id,,steps])=>steps.map((_,i)=>({id,step:i+1,checks:{intent:true,policy:true}})));
  assert.deepEqual(report(cases,rows).journeys,[12,12]);
  rows.at(-1).checks.starts=false;
  assert.deepEqual(report(cases,rows).journeys,[11,12]);
});

test('intake holdout · a question must retain pending slots without permitting transfer',()=>{
  const pendingBudget={amount:670000,unit:'group'};
  const state={pendingBudget,starts:[540,620]};
  const check=(data,ready=false,text='Phạm vi nào?')=>grade({pending:670000,starts:state.starts},
    {intake:{state:data,ready},draft:{}},{text}).checks;
  assert.ok(Object.values(check(state)).every(Boolean));
  assert.equal(check(state,true).intent,false);
  assert.equal(check(state,false,'Chưa rõ.').intent,false);
  assert.equal(check({...state,budget:pendingBudget}).policy,false);
  assert.equal(check({...state,pendingBudget:{...pendingBudget,unit:'person'}}).money,false);
  assert.equal(check({...state,starts:[540,540]}).starts,false);
});
