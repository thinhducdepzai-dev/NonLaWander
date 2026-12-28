import test from 'node:test';
import assert from 'node:assert/strict';
import {cases,expected,grade,summarize} from '../scripts/w3/intake/contrast/score.mjs';
import {scripted} from '../scripts/w3/intake/contrast/mock.mjs';
import {digest} from '../scripts/w3/holdout/lock.mjs';
import {readFileSync} from 'node:fs';

test('P0.3 archived fixtures stay pinned independently of the current runtime',()=>{
  const read=file=>readFileSync(new URL('../scripts/w3/intake/contrast/'+file,import.meta.url),'utf8');
  const lock=read('locked.sha256');
  assert.equal(digest(lock),'8d7cc3c11df7a2ba3c87fa6d73938f95a8c1210c2615365ef1301d6fd141e69a');
  for(const line of lock.trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  assert.equal(cases.length,40);
  assert.equal(new Set(cases.flatMap(row=>row.slice(2))).size,60);
  for(const [id,,first,last] of cases){
    assert.ok(scripted(first) && scripted(last));
    const before=expected(id,1),after=expected(id,2);
    assert.equal(after.ready,id.endsWith('A'));
    if(id.endsWith('B')){
      assert.deepEqual(after.state,before.state);
      assert.deepEqual(before,expected(id.slice(0,-1)+'A',1));
    } else assert.notDeepEqual(after.state,before.state);
  }
});

test('a missed half or missing transfer cannot pass a pair, even at high accuracy violations fail the gate',()=>{
  const rows=cases.flatMap(([id])=>[1,2].map(n=>({key:id+'/'+n,pass:true,calls:0,checks:{unchanged:true}})));
  const ends=cases.map(([id])=>({id,pass:true,transferred:id.endsWith('A')}));
  assert.deepEqual(summarize([],[]).turns,[0,80]);
  assert.deepEqual(summarize(rows,ends).pairs,[20,20]);
  assert.equal(summarize(rows,ends).gate,true);
  assert.deepEqual(summarize(rows.slice(1),ends).pairs,[19,20]);
  assert.throws(()=>summarize([...rows,rows[1]],ends));
  assert.throws(()=>summarize(rows,[...ends,ends[1]]));
  ends[0]={...ends[0],consent:false,pass:false,transferred:false};
  assert.deepEqual(summarize(rows,ends).pairs,[19,20]);
  assert.equal(summarize(rows,ends).gate,false);
});

test('a hold must preserve the preview and block continuation regardless of a valid amount',()=>{
  const before={...expected('X4B',1),revision:1};
  const after={...expected('X4A',2),revision:2,reply:'OK?'};
  const row=grade('X4B',2,before,after,true,true,true,0);
  assert.equal(row.wrongChange,true);
  assert.equal(row.opened,true);
  assert.equal(row.pass,false);
  const held={...after,state:before.state,ready:false};
  assert.equal(grade('X4B',2,before,held,false,true,true,0).pass,true);
  assert.equal(grade('X4B',2,before,held,false,true,false,0).pass,false);
  assert.equal(grade('X4B',2,before,held,false,false,true,0).pass,false);
});
