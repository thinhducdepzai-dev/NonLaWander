import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {propose} from '../scripts/w3/intake/conflict-resolution/evidence.mjs';
import {scope} from '../scripts/w3/intake/conflict-resolution/recovery/scope.mjs';
import cases from '../scripts/w3/intake/conflict-resolution/recovery/cases.json' with {type:'json'};

const [command,note]=cases.old.split(', ');
const check=(c,n=note)=>scope([c,n].join(', '),initial('b'));

test('questions retain a veto inside either clause and never supply a command',()=>{
  for (const tag of ['đúng không ạ?', 'được chứ nhỉ?', 'hả']){
    assert.equal(check(command+' '+tag).reason,'question');
    assert.equal(check('Đừng '+command+' '+tag).reason,'prohibition');
    assert.equal(check(command+' '+tag,'Tôi đi nếu được nghỉ').reason,'condition');
  }
});

test('the subject must own the whole beneficiary span and cover the embedded command',()=>{
  for (const who of ['mình','cả đội','nhóm chúng tôi']){
    const op='Bạn xếp cho '+who+' ';
    assert.deepEqual(check(op+command).point,{day:2,minute:572});
    assert.equal(check('Xếp cho hàng xóm của '+who+' '+command).reason,'subject');
    for (const extra of ['chưa chắc','dự kiến','báo rằng','không muốn'])
      assert.equal(check(op+extra+' '+command).point,undefined);
  }
});

test('missing spans, reordered evidence and model claims never authorize review',()=>{
  for (const corrupt of [p=>p.pop(),p=>p.reverse(),p=>p[0].evidence.reverse(),
    p=>p[1].quote+=' thêm',p=>p[0].ready=true]){
    const proposal=propose(cases.old);
    corrupt(proposal);
    assert.deepEqual(scope(cases.old,initial('b'),proposal),{reason:'coverage'});
  }
});
