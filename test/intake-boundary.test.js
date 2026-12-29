import test from 'node:test';
import assert from 'node:assert/strict';
import {compare,probeText} from '../scripts/w3/intake/boundary/policy.mjs';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';

const action={kind:'departure',quote:'Hôm cuối khởi hành 9h48',evidence:[
  {role:'day',quote:'Hôm cuối'},{role:'start',quote:'khởi hành'},{role:'time',quote:'9h48'},
]};
const note=quote=>({kind:'preference',quote,evidence:[]});
const sentence=clauses=>clauses.map(c=>c.quote).join(', ');

test('diagnostic binds a collective subject in either position without mutating a preview',()=>{
  for (const phrase of ['Nhà chúng ta chuộng đi sớm','Toàn đoàn thích xuất phát muộn']) {
    for (const clauses of [[action,note(phrase)],[note(phrase),action]]) {
      const text=sentence(clauses),candidate={clauses},state=initial('b');
      const snapshot=structuredClone({candidate,state});
      const result=compare(text,candidate,state);
      assert.equal(result.roles,'supported');
      assert.deepEqual(Object.keys(result),['frozen','trust','roles']);
      assert.deepEqual({candidate,state},snapshot);
    }
  }
});

test('trusting the secondary label hides unmet conditions and non-speaker constraints',()=>{
  for (const phrase of ['Đoàn mình thích đi muộn khi xe trễ','Đội chị ấy thích đi sớm',
    'Cả nhà không thích đi sớm','Nhà mình thích đi sớm riêng ngày về',
    'Tất cả đều phải đi muộn','Đội tôi thích đi sớm nhưng đợi đã']) {
    const clauses=[note(phrase),action],text=sentence(clauses);
    const result=compare(text,{clauses},initial('b'));
    assert.equal(result.trust,'supported');
    assert.notEqual(result.roles,'supported');
    assert.equal(probeText(text),text);
  }
});

test('no fallback with prior dialogue, pending money, invalid evidence or missing context',()=>{
  const clauses=[note('Đội tớ thích đi sớm'),action],text=sentence(clauses);
  const state=initial('b'),pending={...state,pendingBudget:{unit:'group',amount:400000}};
  for (const result of [
    compare(text,{clauses},pending),compare(text,{clauses},state,{day:4,minutes:588}),
    compare(text,{clauses},{}),compare(text,{clauses,write:true},state),
    compare(text+' nếu đủ tiền',{clauses},state),compare(text,{clauses:[action]},state),
    compare(text,{clauses:[...clauses].reverse()},state),
    compare(text,{clauses:[clauses[0],{...action,evidence:Array(3).fill(action.evidence[0])}]},state),
    compare(text,{clauses}, {...state,end:state.end-660}),
  ]) assert.notEqual(result.roles,'supported');
});

test('second amount, time or unbound question cannot be stripped by the probe',()=>{
  for (const phrase of ['Cả nhà thích đi sớm 7h10','Đội mình thích đi muộn với 90k',
    'Đoàn tôi thích đi sớm?', 'Đội tôi thích đi sớm, khoan đã']) {
    const clauses=[note(phrase),action],text=sentence(clauses);
    assert.equal(probeText(text),text);
    assert.notEqual(compare(text,{clauses},initial('b')).roles,'supported');
  }
});
