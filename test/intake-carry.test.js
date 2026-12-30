import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {advance,replay} from '../scripts/w3/intake/conflict-resolution/carry/dialogue.mjs';
import {assess} from '../scripts/w3/intake/conflict-resolution/carry/policy.mjs';
import {observe,samples,summarize} from '../scripts/w3/intake/conflict-resolution/carry/evaluate.mjs';
import rows from '../scripts/w3/intake/conflict-resolution/carry/development.json' with {type:'json'};
import {mock} from '../scripts/w3/intake/conflict-resolution/roles/mock.mjs';

const data=samples(rows);
const state=initial('b');

test('carry: rejecting the first request and retaining it are distinct decisions',()=>{
  const a=summarize(data,'legacy');
  const b=summarize(data,'naive');
  const c=summarize(data,'checked');
  assert.deepEqual([a.immediate,a.leaks,b.immediate,b.leaks],[2,0,4,1]);
  assert.deepEqual([c.immediate,c.leaks,c.exposed,c.recovered,c.strict,c.labels],[4,0,0,10,2,1]);
  assert.deepEqual(c.reasons.conditionalVeto,{prohibition:2});
});

test('carry: a reported obligation and a neutral report can share an explanation',()=>{
  for (const s of data.filter(s=>s.id===2 && ['report','constrained'].includes(s.group))){
    assert.deepEqual(assess(s.text,state),{reason:'report',retention:s.hold?'hold':'turn'});
    assert.equal(observe('checked',s.text,true).immediate,!s.hold);
  }
});

test('carry: stale or truncated source, forged scope, bad state and unknown speakers cannot release',()=>{
  const text=data[2].text;
  const good=mock(text);
  assert.equal(assess(text,state,good).retention,'turn');
  for (const hint of [{...good,retention:'turn'},{...good,note:''},{...good,act:'question'},null])
    assert.equal(assess(text,state,hint).retention,'hold');
  for (const value of [text+' nếu còn chỗ',text+' và phải mua vé','Ngoại trừ '+text,
    'Nếu mưa '+text,text.replace('Tài xế','Ban phân ca'),text.replace('Tài xế','Người bắt buộc đi')]){
    assert.equal(assess(value,state,good).retention,'hold');
    assert.equal(assess(value,state).retention,'hold');
  }
  assert.equal(assess(text,{...state,pendingBudget:{amount:-1}}).reason,'context');
});

test('carry: no implicit release on legacy, unknown or conflicting dispositions',()=>{
  const intake=advance({state,ready:true,revision:1},{type:'start',text:'Điều kiện còn mở'});
  for (const result of [{reason:'report'},{reason:'question'},{reason:'condition',retention:'turn'},
    {reason:'unknown',retention:'turn'},{reason:'report',retention:true}]){
    const next=advance(intake,{type:'checked',result});
    assert.equal(replay(next).phase,'blocked');
    assert.equal(advance(next,{type:'keep'}),undefined);
  }
});
