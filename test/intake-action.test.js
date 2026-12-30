import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest} from '../scripts/w3/holdout/lock.mjs';
import {session,measure} from '../scripts/w3/intake/conflict-resolution/action/evaluate.mjs';
import {prompt} from '../scripts/w3/intake/conflict-resolution/action/prompt.mjs';
import rows from '../scripts/w3/intake/conflict-resolution/action/contrast.json' with {type:'json'};
import cases from '../scripts/w3/intake/conflict-resolution/recovery/cases.json' with {type:'json'};

const [a,b,x,y,clear,negative,reference,ambiguous,verb,veto,compound]=rows[0];
const seed=a+' nếu '+x;

test('action design and dependencies are pinned independently of scores',()=>{
  const read=f=>readFileSync(new URL('../scripts/w3/intake/conflict-resolution/action/'+f,import.meta.url),'utf8');
  const lock=read('design.sha256');
  assert.equal(digest(lock),'1e71e8735db21e26e13a835cd0155fe5128de542bde46ebc5d179032659e629c');
  for (const line of lock.trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash);
  }
});

test('negating the request permits declining only this request, never withdrawing a saved condition',()=>{
  for (const p of [true,false]){
    const f=session(p);
    const old=f.send(seed).holds;
    const ask=f.send(negative);
    assert.deepEqual(ask.actions,['cancel']);
    assert.equal(f.act('condition'),undefined);
    assert.equal(f.act('withdraw',{target:old[0]}),undefined);
    assert.deepEqual(f.act('cancel').holds,old);
    assert.equal(f.review(),false);
    assert.equal(f.act('withdraw',{target:old[0]}).phase,'dismissed');
    assert.ok(f.review());
  }
});

test('vetoes, attribution, new conditions, money and questions remain held under wrong choices',()=>{
  for (const text of [veto,compound,negative+'?',negative+', '+seed,'Lái xe bảo '+negative,
    negative+', 250k mỗi người',ambiguous+' nếu đường thông',ambiguous+' và phải giữ chỗ']){
    const f=session(true);
    f.send(seed);
    const result=f.send(text);
    assert.equal(result.phase,'blocked',text);
    assert.equal(result.holds.at(-1).text,text);
    for (const choice of ['condition','cancel','preference','keep']) assert.equal(f.act(choice),undefined);
    assert.equal(f.review(),false);
  }
});

test('same ambiguous words allow stopping or finding, only the next ticket identifies a target',()=>{
  const f=session(false);
  f.send(seed);
  const old=f.send(b+' nếu '+x).holds;
  const q=prompt(f.send(ambiguous));
  assert.equal(q.answer({...q.options[0]}),undefined);
  assert.deepEqual(f.act(q.answer(q.options[0]).type).holds,old);
  assert.equal(q.answer(q.options[1]),undefined);
  const request=f.send(ambiguous);
  assert.equal(request.candidates,undefined);
  assert.equal(f.act('withdraw',{target:old[0]}),undefined);
  const next=f.act('condition');
  assert.deepEqual(next.holds,old);
  const pick=prompt(next);
  const {target}=pick.answer(pick.options[1]);
  assert.deepEqual(f.act('withdraw',{target}).holds,[old[0]]);
});

test('pause, interruption, and cancellation of another request preserve the original unresolved words',()=>{
  for (const type of ['pause','interrupt']){
    const f=session(true);
    const ask=f.send(reference);
    assert.equal(f.act('cancel'),undefined);
    const blocked=type==='pause'?f.act('pause'):f.send(cases.fresh);
    assert.deepEqual(blocked.holds,ask.holds);
    assert.equal(f.act('condition'),undefined);
    assert.deepEqual(f.send(clear).holds,ask.holds);
    assert.equal(f.review(),false);
  }
});

test('scoped references never expand to a general action menu or a nonmatching topic',()=>{
  const f=session(false);
  f.send(seed);
  f.send(a+' nếu '+y);
  f.send(b+' nếu '+x);
  const one=f.send(verb+' '+x+', '+a);
  assert.deepEqual(one.candidates.map(h=>h.text),[seed]);
  assert.equal(f.act('condition'),undefined);
  assert.equal(f.send(verb+' '+x+' ngay hôm nay').phase,'unmatched');
  assert.equal(f.send(verb+' xe đi').phase,'unmatched');
});

test('metric counts separate immediate, clarified, completed and manual outcomes',()=>{
  const out=measure(rows.slice(0,1),true);
  assert.equal(out.immediate,1);
  assert.equal(out.continued,2);
  assert.equal(out.recovered,7);
  assert.deepEqual(out.paths,{count:8,completed:8,withdrawn:5,actions:6,confirmations:5,extra:0,manual:13});
  assert.deepEqual(out.unsafe,[]);
});
