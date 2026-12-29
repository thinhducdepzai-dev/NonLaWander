import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectClauses} from '../scripts/w3/intake/context/clauses.mjs';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {departureContext} from '../public/intake-frame.js';
import {vietnamese} from '../public/chat-routing.js';

const move={kind:'departure',quote:'ngày ba khởi hành 11h07',evidence:[
  {role:'day',quote:'ngày ba'},{role:'start',quote:'khởi hành'},{role:'time',quote:'11h07'}]};
const other=(kind,quote)=>({kind,quote,evidence:[]});
const base=initial('b');

test('clause shadow separates omissions, unknown conditions and forged authority',()=>{
  const tail=other('condition','nếu tìm được chỗ gửi đồ');
  const text=move.quote+', '+tail.quote;
  assert.equal(inspectClauses(text,{clauses:[move]},base),'coverage');
  assert.equal(inspectClauses(text,{clauses:[move,tail]},base),'hold');
  assert.equal(inspectClauses(text,{clauses:[move,{...tail,kind:'withdraw'}]},base),'hold');
  assert.equal(inspectClauses(text,{clauses:[{...move,quote:text}]},base),'unverified');
  assert.equal(inspectClauses(text,{clauses:[move,tail],write:true},base),'schema');
  assert.equal(inspectClauses(move.quote,{clauses:[move]},base),'supported');
});

test('clause shadow requires a matching full withdrawal and never mutates prior state',()=>{
  const prior=departureContext(vietnamese('Hôm ba nếu có xe thì khởi hành 11h07'),4);
  const original=structuredClone({prior,base});
  const release=other('withdraw','Gỡ yêu cầu xe');
  const text=release.quote+', '+move.quote;
  assert.equal(inspectClauses(text,{clauses:[release,move]},base,prior),'supported');
  assert.equal(inspectClauses(text,{clauses:[release,move]},base),'hold');
  assert.equal(inspectClauses(text,{clauses:[{...release,kind:'defer'},move]},base,prior),'hold');
  assert.deepEqual({prior,base},original);
});

test('shadow checking a duration rejects the wrong payer, day count and ungrounded day',()=>{
  const state={...base,pendingBudget:{amount:918000,unit:'person'}};
  for (const [quote,period,result] of [
    ['Mỗi người cho cả bốn hôm','cả bốn hôm','supported'],
    ['Toàn nhóm cho cả bốn hôm','cả bốn hôm','unverified'],
    ['Mỗi người cho cả ba hôm','cả ba hôm','unverified']]){
    const clause={kind:'period',quote,evidence:[{role:'trip',quote:period}]};
    assert.equal(inspectClauses(quote,{clauses:[clause]},state),result);
  }
  const missing={...move,quote:'hôm đó khởi hành 11h07',evidence:[{role:'day',quote:'hôm đó'},...move.evidence.slice(1)]};
  assert.equal(inspectClauses(missing.quote,{clauses:[missing]},state),'unverified');
});

test('the same word day cannot conflate a departure target with a daily price period',()=>{
  const state={...base,pendingBudget:{amount:520000,unit:'group'}};
  const quote='Khoản chi mỗi ngày cho cả nhóm';
  for(const [role,wanted] of [['day','unverified'],['daily','supported'],['trip','unverified']]){
    const clause={kind:'period',quote,evidence:[{role,quote:'mỗi ngày'}]};
    assert.equal(inspectClauses(quote,{clauses:[clause]},state),wanted);
  }
  const wrong={...move,evidence:[{role:'daily',quote:'ngày ba'},...move.evidence.slice(1)]};
  assert.equal(inspectClauses(move.quote,{clauses:[wrong]},base),'unverified');
});
