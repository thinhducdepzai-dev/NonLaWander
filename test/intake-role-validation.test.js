import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {digest} from '../scripts/w3/holdout/lock.mjs';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {createTripStore} from '../public/trips.js';
import {session} from '../scripts/w3/intake/conflict-resolution/recovery/session.mjs';
import {scope} from '../scripts/w3/intake/conflict-resolution/recovery/scope.mjs';
import {mock} from '../scripts/w3/intake/conflict-resolution/roles/mock.mjs';
import {search,verify} from '../scripts/w3/intake/conflict-resolution/roles/verify.mjs';
import {measure,samples} from '../scripts/w3/intake/conflict-resolution/roles/evaluate.mjs';
import rows from '../scripts/w3/intake/conflict-resolution/roles/development.json' with {type:'json'};

const read=file=>readFileSync(new URL('../scripts/w3/intake/conflict-resolution/roles/'+file,import.meta.url),'utf8');
const dev=samples(rows.map(row=>typeof row[5]==='string'?row.with(5,{note:row[5]}):row));
const example=dev.find(item=>item.id===3 && !item.negative);
const state=initial('b');

test('independent role mock is text only and can disagree with hand evidence',()=>{
  assert.equal(digest(read('design.sha256')),'ffaffa9c0d257b44066dd1c446f1332cc45f89921aad02f61ca1302920d90235');
  assert.doesNotMatch(read('mock.mjs'),/\b(import|require|fetch|process|globalThis)\b/u);
  const result=measure(dev);
  assert.equal(result.mock.labels,5);
  assert.ok(result.routing.exactSplit<result.routing.total);
  assert.ok(result.routing.addedReview>0);
  assert.equal(result.mock.fa+result.mock.fr+result.mock.wrong,0);
  assert.deepEqual(result.contribution.search.labels,{gain:0,loss:0});
});

test('coverage and authority are verified independently of a plausible point',()=>{
  const {text,hand,day,minute}=example;
  assert.equal(scope(text,state).point,undefined);
  assert.deepEqual(verify(text,state,mock(text)).point,{day,minute});
  for (const hint of [null,{},[],{...hand,act:'report'},{...hand,lead:''},{...hand,note:hand.body},
    {...hand,lead:hand.lead+' ngày',body:hand.body.slice(5)},{...hand,tail:''},
    {...hand,day},{...hand,minute},{...hand,ready:true},{...hand,tripId:'a'},
    {...hand,write:true},{...hand,budget:1000},{...hand,approval:true}]){
    assert.equal(verify(text,state,hint),undefined);
  }
  // Relative last day belongs to the current frame, not to the annotator.
  assert.deepEqual(verify(text,initial('a'),hand).point,{day:3,minute});
  const fixed={...hand,body:hand.body.replace('ngày cuối','ngày thứ tư')};
  assert.equal(verify(text.replace(hand.body,fixed.body),initial('a'),fixed)?.point,undefined);
  for (const extra of [' nếu trời tạnh',', tôi hủy','; đừng sửa',' và 350k mỗi người']){
    assert.equal(verify(text+extra,state,{...hand,note:hand.note+extra})?.point,undefined);
    assert.equal(search(text+extra,state)?.point,undefined);
  }
});

test('negative evidence cannot turn into a request by relabelling a whole clause',()=>{
  for (const {text,hand} of dev.filter(item=>item.negative)){
    for (const act of ['request','direct','question','report','veto']){
      const checked=verify(text,state,{...hand,act});
      assert.equal(checked?.point,undefined);
      if (hand.act==='veto') assert.notEqual(checked?.reason,'question');
    }
  }
});

test('structured evidence cannot outlive an intervening cancellation or overwrite money',async()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const locks={request:async (_,work)=>work()};
  const store=createTripStore(storage);
  const {id}=store.create();
  const frame={...state,budget:{amount:1450000,unit:'group'},pendingBudget:{amount:230000,unit:'person'}};
  store.saveIntake(id,0,{ready:true,state:frame});
  const start=Promise.withResolvers(),finish=Promise.withResolvers();
  const a=session(storage,locks,async (text,current,hint)=>{
    const result=verify(text,current,hint);
    start.resolve();
    await finish.promise;
    return {...result.point,note:result.note};
  });
  const b=session(storage,locks,()=>{throw Error('no dispatch');});
  a.select(id);
  b.select(id);
  const pending=a.send(await a.read(),example.text,mock(example.text));
  await start.promise;
  const current=await b.read();
  assert.equal(current.phase,'processing');
  assert.equal((await b.choose(current,'cancel')).phase,'blocked');
  finish.resolve();
  assert.equal((await pending).phase,'stale');
  assert.deepEqual(store.get(id).intake.state,frame);
  assert.equal(store.get(id).intake.ready,false);
  assert.equal(store.get(id).draft.calendar,undefined);
});
