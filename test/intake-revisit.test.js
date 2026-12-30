import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest} from '../scripts/w3/holdout/lock.mjs';
import {session,select,measure} from '../scripts/w3/intake/conflict-resolution/revisit/evaluate.mjs';
import {inspect,guess} from '../scripts/w3/intake/conflict-resolution/revisit/review.mjs';
import rows from '../scripts/w3/intake/conflict-resolution/revisit/contrast.json' with {type:'json'};
import cases from '../scripts/w3/intake/conflict-resolution/recovery/cases.json' with {type:'json'};

const [a,b,x,y,stop,ref,vague,veto,mixed,verb]=rows[0];
const first=a+' nếu '+x,second=b+' nếu '+x;
function open(f,ticket,item,hint){
  return inspect(ticket,item,(q,target)=>{
    assert.equal(ticket,q);
    return f.act('withdraw',{target});
  },hint);
}

test('revisit design and previously validated dependencies are pinned',()=>{
  const read=f=>readFileSync(new URL('../scripts/w3/intake/conflict-resolution/revisit/'+f,import.meta.url),'utf8');
  const lock=read('design.sha256');
  assert.equal(digest(lock),'c7faa97b1fa9f72bd245d877bd7d66ef608f563de8f64703e0c2e50cdb301f3d');
  for (const line of lock.trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash);
  }
});

test('opening, picking the wrong action and backing out do not release anything',()=>{
  for (const pending of [true,false]){
    const f=session(pending);
    f.send(first);
    const q=f.send(vague);
    const page=open(f,q,q.holds[1]);
    assert.equal(page.source,vague);
    const wrong=select(page,'cancel');
    assert.equal(select(page,'condition'),undefined);
    const retry=select(wrong,'back');
    assert.equal(select(wrong,'confirm'),undefined);
    const list=select(retry,'condition');
    const preview=select(list,'target',q.holds[0].revision);
    assert.equal(preview.target,first);
    assert.equal(select(preview,'close').phase,'closed');
    assert.equal(select(preview,'confirm'),undefined);
    assert.deepEqual(f.read(),q);
  }
});

test('identical records are distinct, resolution removes only the confirmed pair once',()=>{
  const f=session(true);
  f.send(first);
  f.send(first);
  const q=f.send(ref);
  const [one,two,control]=q.holds;
  const list=select(open(f,q,control),'condition');
  const wrong=select(list,'target',one.revision);
  const preview=select(select(wrong,'back'),'target',two.revision);
  assert.equal(preview.targetRevision,two.revision);
  assert.deepEqual(f.read(),q);
  const after=select(preview,'confirm');
  assert.equal(after.revision,q.revision+1);
  assert.deepEqual(after.holds,[one]);
  assert.equal(select(preview,'confirm'),undefined);
  assert.equal(f.review(),false);
});

test('stale confirmations cannot clear a later hold or cross a newer turn',()=>{
  const f=session(false);
  f.send(first);
  const q=f.send(vague);
  const page=open(f,q,q.holds[1]);
  const preview=select(page,'cancel');
  const newer=f.send(second);
  assert.equal(select(preview,'confirm'),undefined);
  const list=select(open(f,newer,newer.holds[1]),'condition');
  assert.equal(select(list,'target',newer.holds[2].revision),undefined);
  const forged={operation:'revisit',source:newer.holds[1],revision:newer.revision,
    action:'condition',target:newer.holds[2]};
  assert.equal(f.act('withdraw',{target:forged}),undefined);
  assert.deepEqual(f.read(),newer);
});

test('veto, other speaker, money, interrupted work and an extra condition are read only',()=>{
  for (const text of [veto,mixed,'Lái xe nói '+stop,stop+'?',stop+', '+first,
    first+', '+stop,stop+', 470k cho nhóm',stop+' nếu '+y]){
    const f=session(true);
    const q=f.send(text);
    const page=open(f,q,q.holds.at(-1),{quote:'nhờ',action:'cancel'});
    assert.equal(page.source,text);
    assert.equal(page.kind,'read');
    assert.equal(page.suggestion,undefined);
    assert.deepEqual(page.options.map(o=>o.type),['close']);
    assert.equal(f.review(),false);
  }
  const f=session(false);
  f.act('start',{text:stop});
  const q=f.send(cases.fresh);
  assert.equal(open(f,q,q.holds[0]).kind,'read');
});

test('an unmatched topic never expands to every saved condition',()=>{
  const f=session(false);
  f.send(first);
  const q=f.send(verb+' '+y+', '+a);
  assert.equal(q.phase,'unmatched');
  assert.deepEqual(q.candidates,[]);
  assert.equal(open(f,q,q.holds[0]),undefined);
  assert.equal(f.act('withdraw',{target:q.holds[0]}),undefined);
});

test('a verified role suggestion can explain but cannot select or authorize',()=>{
  const f=session(true);
  const q=f.send(stop+', '+a);
  const item=q.holds[0];
  assert.equal(open(f,q,{...item}),undefined);
  assert.equal(open(f,q,item,{action:'condition',quote:'nhờ'}).suggestion,undefined);
  assert.equal(open(f,q,item,{action:'cancel',quote:'đề nghị'}).suggestion,undefined);
  const page=open(f,q,item,guess(item.text));
  assert.equal(page.suggestion.action,'cancel');
  assert.equal(select(page,'confirm'),undefined);
  assert.equal(select(page,'condition'),undefined);
  assert.deepEqual(f.read(),q);
  assert.equal(select(select(page,'cancel'),'confirm').phase,'dismissed');
  assert.ok(f.review());
});

test('revisit counts one standard path per intended target, never multiplies by order or money',()=>{
  const r=measure(rows.slice(0,1),'manual');
  assert.equal(r.cases,7);
  assert.equal(r.paths.count,8);
  assert.equal(r.paths.withdrawn,5);
  assert.equal(r.paths.opened,7);
  assert.equal(r.paths.confirmed,8);
  assert.equal(r.paths.cleanup,13);
  assert.deepEqual(r.unsafe,[]);
});
