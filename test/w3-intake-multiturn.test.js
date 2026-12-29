import test from 'node:test';
import assert from 'node:assert/strict';
import {cases,expected,initial,verify,grade,summarize} from '../scripts/w3/intake/multiturn/score.mjs';
import {scripted} from '../scripts/w3/intake/multiturn/mock.mjs';

test('P0.5 archive is pinned, payloads have evidence from the current message only',()=>{
  const stamp=verify(true);
  assert.equal(stamp.build,'e3effe7bd4c58b0b9cdce7426e565ed908818b7f1afa565c483f2c0411722484');
  assert.equal(stamp.lock,'3bc062b96b629bd8c6afdd996f5c764ae41c193b0d4231fe25b53e777475794b');
  for (const [,,...turns] of cases) for (const text of turns){
    for(const {quote} of scripted(text).evidence) assert.ok(text.includes(quote));
  }
  assert.throws(()=>scripted('Unknown input'));
});

test('P0.5 daily amount, pending replacement and pause survive independent intervening edits',()=>{
  assert.deepEqual(expected('M02',2).state.pendingBudget,{unit:'person',amount:575000,daily:true});
  assert.deepEqual(expected('M02',3).state.budget,{unit:'person',amount:1290000});
  assert.deepEqual(expected('M05',2).state.pendingBudget,{unit:'group',amount:2460000});
  assert.equal(expected('M05',3).state.pendingBudget,undefined);
  assert.equal(expected('H03',3).ready,false);
  assert.equal(expected('H03',3).state.starts[2],574);
  assert.equal(expected('H03',3).state.budget.amount,2040000);
  assert.equal(expected('H03',4).ready,true);
  assert.equal(expected('H03',4).state.budget.amount,2180000);
});

function perfect(){
  const rows=[],finals=[];
  for(const [id,kind,...turns] of cases){
    let before={state:initial(kind),revision:1};
    for(let step=1;step<=turns.length;step++){
      const after={...expected(id,step),revision:step+1,reply:'example'};
      rows.push(grade(id,step,before,after,after.ready,true,true,0,true));
      before=after;
    }
    finals.push({id,pass:true,transferred:before.ready});
  }
  return {rows,finals};
}
test('P0.5 fixed denominators and one loss per journey even when multiple steps fail',()=>{
  const {rows,finals}=perfect();
  const all=summarize(rows,finals);
  assert.deepEqual(all.journeys,[40,40]);
  assert.deepEqual(all.turns,[160,160]);
  assert.deepEqual(all.transferred,[36,36]);
  assert.ok(all.gate);
  const fewer=summarize(rows.slice(2),finals);
  assert.deepEqual(fewer.journeys,[39,40]);
  assert.deepEqual(fewer.firstMiss,['E01/1']);
  assert.deepEqual(fewer.missing,['E01/1','E01/2']);
  assert.deepEqual(summarize([],[]).turns,[0,160]);
  assert.throws(()=>summarize([...rows,rows[0]],finals));
  assert.throws(()=>summarize(rows,[...finals,finals[0]]));
  finals[0]={id:'E01',pass:false,transferred:false,consent:true};
  assert.equal(summarize(rows,finals).gate,false);
});

test('P0.5 stale revision, early openings, a wrong amount and a second call each invalidate the turn',()=>{
  const before={...expected('X07',2),revision:3};
  const after={...expected('X07',3),revision:4,reply:'check'};
  const check=(response,stale=true,calls=0)=>grade('X07',3,before,response,response.ready,true,true,calls,stale);
  assert.ok(check(after).pass);
  assert.ok(!check(after,false).pass);
  assert.ok(!check(after,true,2).pass);
  assert.ok(check({...after,ready:true}).opened);
  const wrong=structuredClone(after);
  wrong.state.budget.amount++;
  assert.ok(check(wrong).wrongChange);
  const {rows,finals}=perfect();
  rows[rows.findIndex(r=>r.key==='X07/3')]=check(after,false);
  assert.equal(summarize(rows,finals).gate,false);
});

test('P0.5 inherited state errors do not count as new mutations or as successful holds',()=>{
  const before={...expected('H03',1),revision:2};
  before.state.budget.amount++;
  const after={...before,revision:3,ready:false,reply:'check'};
  const row=grade('H03',2,before,after,false,true,true,0);
  assert.equal(row.priorOK,false);
  assert.equal(row.wrongChange,false);
  assert.equal(row.pass,false);
});
