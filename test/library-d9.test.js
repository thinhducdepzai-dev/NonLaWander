import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {rmSync} from 'node:fs';
import {dirname} from 'node:path';
import {createD9Sandbox,openD9Sandbox} from '../library-d9-offline.mjs';
import {authenticate,hash,mergeFacts,project} from '../library-d9-contract.mjs';

test('D9 is bound to a fresh offline catalog, receiver and signer',t=>{
  const {privateKey,publicKey}=generateKeyPairSync('ed25519');
  const h=createD9Sandbox(publicKey,[]);
  t.after(()=>rmSync(dirname(h.path),{recursive:true,force:true}));
  assert.throws(()=>openD9Sandbox({...h,path:':memory:'}),/sandbox-only/);
  assert.throws(()=>openD9Sandbox({...h,audience:'other'}),/audience/);
  const db=openD9Sandbox(h);
  t.after(()=>db.close());
  assert.throws(()=>db.apply({body:'{}',signature:'admin',reviewerId:'discovery:d8:shadow'}),/signature/);
  const reviewedAt=new Date().toISOString(),branchId='fixture:wind',contentHash=hash('wind');
  const decisionId=hash([h.audience,branchId,contentHash,reviewedAt]);
  const body=JSON.stringify({schema:'nonla.d9.offline.v1',issuer:'discovery:d8:shadow',audience:h.audience,
    policyVersion:'d8.backend.1',d6Version:'d6.1',branchId,decisionId,contentHash,reviewedAt,
    expiresAt:new Date(Date.parse(reviewedAt)+60000).toISOString(),expectedLibraryVersion:0,
    idempotencyKey:hash([decisionId,0]),decision:'QUARANTINE',withheld:3,claims:[]});
  const message={body,signature:sign(null,Buffer.from(body),privateKey).toString('base64url')};
  assert.throws(()=>authenticate(message,publicKey,h.audience,Date.parse(reviewedAt)+60000),/expired/);
  assert.equal(db.apply(message).operation,'withheld');
  assert.ok(db.apply(message).duplicate);
  assert.equal(db.version(),0);
  assert.throws(()=>db.rollback(0),/no-rollback/);
});

test('D9 does not erase prior facts on omission or accept older contradictory proof',()=>{
  const f={value:'Có wifi',state:'yes',actor:'org',evidence:{role:'venue'},publishedAt:'2026-12-11',
    recheckAt:'2027-01-09T00:00:00Z'};
  const now=Date.parse('2026-12-17');
  assert.deepEqual(mergeFacts({wifi:f},{},now),{wifi:f});
  for (const change of [{actor:'other'},{value:'Không có wifi',state:'no'},{publishedAt:'2026-12-01'}])
    assert.throws(()=>mergeFacts({wifi:f},{wifi:{...f,...change}},now),/weaker/);
  assert.deepEqual(mergeFacts({wifi:f},{},Date.parse(f.recheckAt)),{});
});

test('D9 v1 projection never converts an item price or unknown into a visit cost',()=>{
  const facts=Object.fromEntries([['name','Vườn Gió'],['address','42 Ngõ Giả Lập, Hà Nội'],['topic','trà'],
    ['price','Trà 60k/ly']].map(([field,value])=>[field,{field,value,evidence:{url:'https://source.invalid/test'},
      reviewedAt:'2026-12-16T02:00:00Z'}]));
  const candidate=()=>project('fixture:wind',facts).candidates[0];
  assert.equal(candidate().pricePerPersonVnd,undefined);
  delete facts.price;
  assert.equal(candidate().pricePerPersonVnd,undefined);
  facts.price={...facts.topic,field:'price',amount:0};
  assert.equal(candidate().pricePerPersonVnd,0);
});

test('D10 expired signatures reconcile only exact receipts, ordinary denials have no withdrawal authority',t=>{
  const {privateKey,publicKey}=generateKeyPairSync('ed25519');
  const handle=createD9Sandbox(publicKey,[]);
  let now=Date.parse('2026-12-17T00:00:00Z');
  const db=openD9Sandbox(handle,{clock:()=>now});
  t.after(()=>{db.close();rmSync(dirname(handle.path),{recursive:true,force:true});});
  function denial(decision){
    const reviewedAt=new Date(now).toISOString(),branchId='fixture:branch',contentHash=hash(decision);
    const decisionId=hash([handle.audience,branchId,contentHash,reviewedAt]);
    const body=JSON.stringify({schema:'nonla.d9.offline.v1',issuer:'discovery:d8:shadow',audience:handle.audience,
      policyVersion:'d8.backend.1',d6Version:'d6.1',branchId,decisionId,contentHash,reviewedAt,
      expiresAt:new Date(now+60000).toISOString(),expectedLibraryVersion:0,
      idempotencyKey:hash([decisionId,0]),decision,withheld:1,claims:[]});
    return {body,signature:sign(null,Buffer.from(body),privateKey).toString('base64url')};
  }
  for(const reason of ['REJECT','ENRICH','QUARANTINE']){
    const m=denial(reason);
    assert.equal(db.reconcile(m),null);
    const receipt=db.apply(m);
    assert.equal(receipt.operation,'withheld');
    now+=60000;
    const state=db.monitor();
    assert.throws(()=>db.apply(m),/expired/);
    assert.deepEqual(db.reconcile(m),receipt);
    assert.throws(()=>db.reconcile({...m,body:'x'}),/signature/);
    assert.deepEqual(db.monitor(),state);
    assert.equal(db.version(),0);
  }
});
