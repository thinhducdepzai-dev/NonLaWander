import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest} from '../scripts/w3/holdout/lock.mjs';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {conversation} from '../scripts/w3/intake/conflict-resolution/cancellation/evaluate.mjs';
import {assess} from '../scripts/w3/intake/conflict-resolution/cancellation/intent.mjs';
import {advance,replay} from '../scripts/w3/intake/conflict-resolution/cancellation/dialogue.mjs';
import cases from '../scripts/w3/intake/conflict-resolution/recovery/cases.json' with {type:'json'};
import rows from '../scripts/w3/intake/conflict-resolution/cancellation/contrast.json' with {type:'json'};
import {samples} from '../scripts/w3/intake/conflict-resolution/roles/evaluate.mjs';
import roles from '../scripts/w3/intake/conflict-resolution/roles/transfer.json' with {type:'json'};

const [a,b,c,x,y,cancel,verb]=rows[0];
const condition=a+' nếu '+x;
const request=verb+' '+x+', '+a;

test('P0.15 cancellation protocol, contrast and frozen dependencies',()=>{
  const read=f=>readFileSync(new URL('../scripts/w3/intake/conflict-resolution/cancellation/'+f,import.meta.url),'utf8');
  const lock=read('design.sha256');
  assert.equal(digest(lock),'c8f9db75d3867eb16309e618b79bfa1eda580305138295a031fe602c8aaa3c3a');
  for (const line of lock.trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash);
  }
});

test('same-turn cancellation revokes a proposal without clearing a prior condition',()=>{
  const items=samples(roles).filter(s=>s.negative && s.group==='cancellation');
  assert.equal(items.length,2);
  for (const {text} of items) for (const pending of [true,false]){
    const f=conversation(true,pending);
    assert.equal(f.send(text).phase,'dismissed');
    assert.ok(f.review());
    const old=f.send(condition).holds;
    assert.deepEqual(f.send(text).holds,old);
    assert.deepEqual(f.send(cases.fresh).holds,old);
    assert.equal(f.act('keep'),undefined);
    assert.equal(f.act('preference'),undefined);
  }
});

test('withdrawal requires matching topic, day, minute and exact original revision',()=>{
  const f=conversation(true,true);
  const first=f.send(condition).holds[0];
  for (const other of [b+' nếu '+x,c+' nếu '+x,a+' nếu '+y]) f.send(other);
  const before=f.read().holds;
  const ask=f.send(request);
  assert.equal(ask.phase,'confirm');
  assert.deepEqual(ask.candidates,[first]);
  assert.deepEqual(ask.holds,before);
  for (const target of [before[1],{...first,revision:first.revision+1},{...first,text:'khác'}])
    assert.equal(f.act('withdraw',{target}),undefined);
  assert.deepEqual(f.act('cancel').holds,before);
  assert.deepEqual(f.send(request).candidates,[first]);
  assert.deepEqual(f.act('withdraw',{target:first}).holds,before.slice(1));
  assert.equal(f.send(request).phase,'unmatched');
  assert.equal(f.act('withdraw',{target:before[1]}),undefined);
});

test('identical conditions are distinct records and a vague request never picks by recency',()=>{
  const f=conversation(true,false);
  f.send(condition);
  const {holds}=f.send(condition);
  const ask=f.send(request);
  assert.equal(ask.phase,'select');
  assert.deepEqual(ask.candidates,holds);
  assert.deepEqual(f.act('withdraw',{target:holds[1]}).holds,[holds[0]]);
  assert.deepEqual(f.send(cancel).holds,[holds[0]]);
});

test('quoted, conditional, negated, compound and budget-bearing words do not dismiss a hold',()=>{
  const state=initial('b');
  for (const text of [cancel+'?',cancel+' nếu được phép',condition+', '+cancel,'Đừng '+cancel,
    'Tài xế nói '+cancel,cancel+', 400k cho nhóm',cancel+', '+a+', '+b,request+' và đừng đi']){
    const result=assess(text,state,{reason:'cancellation',retention:'turn'});
    assert.equal(result.retention,'hold',text);
    assert.equal(result.query,undefined);
  }
  assert.equal(assess(cancel,{...state,people:0}).reason,'context');
});

test('an interrupted dispatch remains held across JSON reload and a spoken cancellation',()=>{
  let intake={state:initial('b'),revision:1,ready:true};
  const apply=event=>{intake=JSON.parse(JSON.stringify(advance(intake,event)));};
  apply({type:'start',text:condition});
  const old=replay(intake).holds;
  apply({type:'start',text:cancel});
  apply({type:'checked',result:assess(cancel,intake.state)});
  assert.deepEqual(replay(intake).holds,old);
  assert.equal(advance(intake,{type:'keep'}),undefined);
  assert.equal(advance(intake,{type:'checked',result:cases.expected}),undefined);
});
