import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest} from '../scripts/w3/holdout/lock.mjs';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {assess} from '../scripts/w3/intake/conflict-resolution/selection/intent.mjs';
import {prompt} from '../scripts/w3/intake/conflict-resolution/selection/prompts.mjs';
import {session,measure} from '../scripts/w3/intake/conflict-resolution/selection/evaluate.mjs';
import rows from '../scripts/w3/intake/conflict-resolution/selection/contrast.json' with {type:'json'};

const [a,b,c,x,y,cancel,verb,vague]=rows[0];
const state=initial('b');

test('selection design and baseline locks match the original inputs',()=>{
  const read=f=>readFileSync(new URL('../scripts/w3/intake/conflict-resolution/selection/'+f,import.meta.url),'utf8');
  const lock=read('design.sha256');
  assert.equal(digest(lock),'b4b5d235306b5bc46813026f71243f0b334d61f8a65f2191dd02e6b8973750c1');
  for (const line of lock.trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash);
  }
});

test('permission does not override negation, quotation, trailing reversal, money or conditions',()=>{
  for (const text of ['Bạn '+cancel,cancel+'?',cancel+', tôi đổi ý','Không '+cancel,
    'Tôi chưa '+cancel,'Tôi nói “'+cancel+'”',cancel+', 380k cho nhóm',
    cancel+', '+a+' nếu '+x,cancel+', '+a+', '+b,'Nếu được thì '+cancel]){
    const result=assess(text,state,{reason:'cancellation',retention:'turn'});
    assert.equal(result.retention,'hold',text);
    assert.equal(result.query,undefined);
  }
  assert.equal(assess(cancel,{...state,people:0}).reason,'context');
});

test('a demonstrative is recognized only as an entire reference, never inside a topic',()=>{
  for (const topic of ['tàu đi','xe phía kia','xe tới nơi này','đoàn ấy đi']){
    const f=session(assess,true);
    const first=f.send(a+' nếu '+topic).holds[0];
    f.send(b+' nếu '+x);
    assert.deepEqual(f.send(verb+' '+topic).candidates,[first]);
    assert.equal(f.send(verb+' '+topic+' sớm').phase,'unmatched');
  }
});

test('a change of mind revokes only the current request and keeps the interrupted text',()=>{
  const f=session(assess,true);
  f.send(a+' nếu '+x);
  const interrupted=f.act('start',{text:b+' nếu '+y});
  const now=f.send(rows[1][5]);
  assert.equal(now.reason,'cancellation');
  assert.deepEqual(now.holds,interrupted.holds);
  assert.equal(f.act('preference'),undefined);
  assert.equal(f.review(),false);
});

test('identical records need distinct choices even after structured disambiguation',()=>{
  const f=session(assess,false);
  for (const clock of [a,a,b,c]) f.send(clock+' nếu '+x);
  f.send(a+' nếu '+y);
  const ticket=f.send(vague);
  const first=ticket.holds[0],second=ticket.holds[1];
  const direct=prompt(ticket);
  assert.equal(direct.answer({...first}),undefined);
  assert.equal(direct.answer(second).target,second);
  assert.equal(direct.answer(first),undefined);
  let q=prompt(ticket,true);
  for (const field of ['topic','day','minute']){
    assert.equal(q.kind,field);
    assert.equal(q.answer('invalid'),undefined);
    q=q.answer(first.scope[field]);
    assert.deepEqual(f.read(),ticket);
  }
  assert.deepEqual(q.options,[first,second]);
  const {target}=q.answer(second);
  assert.deepEqual(f.act('withdraw',{target}).holds,[first,...ticket.holds.slice(2)]);
  assert.equal(f.act('withdraw',{target}),undefined);
});

test('question counts include confirmation, exclude cleanup and repeated money or order variants',()=>{
  const direct=measure(rows.slice(0,1),'direct');
  const guided=measure(rows.slice(0,1),'guided');
  for (const out of [direct,guided]){
    assert.equal(out.cases,6);
    assert.deepEqual(out.unsafe,[]);
    assert.equal(out.completed,8);
  }
  assert.equal(direct.questions,8);
  assert.equal(direct.options,26);
  assert.equal(guided.questions,22);
  assert.equal(guided.options,36);
});
