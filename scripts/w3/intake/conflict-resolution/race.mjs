import assert from 'node:assert/strict';
import {simulation} from './dialogue.mjs';
import {verify} from './compare.mjs';
import {initial} from '../multiturn/score.mjs';

// Experimental invalidation before dispatch, even when start returns early.
function coordinated(){
  const lab=simulation({byRole:true});
  const owners=new Map();
  function connect(read){
    const tab=lab.connect(read);
    return {...tab,start(text){
      const id=read().id;
      owners.get(id)?.clear();
      owners.set(id,tab);
      return tab.start(text);
    }};
  }
  return {...lab,connect};
}

function probe(create){
  const counts={total:0,stale:0,review:0};
  for (const pending of [true,false]) for (const first of [true,false]){
    for (const interruption of ['Tôi hủy yêu cầu','Nếu có xe mới đi','Khoan sửa giờ','Đổi ý rồi']){
      const state=initial('b');
      if (pending) state.pendingBudget={amount:450000,unit:'person'};
      const trip={id:'a',intake:{revision:1,state,ready:true}};
      const read=()=>structuredClone(trip);
      const lab=create(),a=lab.connect(read),b=lab.connect(read);
      const parts=['Ngày hai khởi hành 9h24','Tôi thích đi muộn'];
      if (first) parts.reverse();
      const ticket=a.start(parts.join(' '));
      assert.equal(ticket.kind,'boundary');
      assert.equal(b.start(interruption).kind,'restate');
      const next=a.answer(ticket,{choice:'separate',text:parts.join(', ')});
      counts.total++;
      if (next.kind==='stale') counts.stale++;
      else {
        assert.equal(next.kind,'clarify');
        assert.equal(a.answer(next,{choice:'preference'}).kind,'review');
        counts.review++;
      }
      assert.deepEqual(lab.trace(trip.id).base,trip);
      assert.equal(lab.gate(trip),false);
    }
  }
  return counts;
}

const candidate=verify('race');
const locked=probe(()=>simulation({byRole:true}));
const control=probe(coordinated);
assert.equal(control.stale,control.total);
console.log(JSON.stringify({candidate,locked,control}));
if (locked.review) process.exitCode=1;
