import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createRealSandbox,openRealSandbox,openD9Sandbox} from '../library-d9-offline.mjs';
import {createLibraryReviewStore} from '../library-review-server.mjs';
import {hash} from '../library-d9-contract.mjs';

test('D11 sandbox cannot be opened as D9, and signatures are scoped to one receiver',()=>{
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  const manifest=hash(['test']);
  const a=createRealSandbox(publicKey,[],manifest);
  const b=createRealSandbox(publicKey,[],manifest);
  const now=Date.parse('2026-12-17T12:00:00Z');
  const one=openRealSandbox(a,{clock:()=>now}),two=openRealSandbox(b,{clock:()=>now});
  try{
    assert.throws(()=>openD9Sandbox(a),/sandbox-only/);
    assert.throws(()=>openRealSandbox({...a,path:'/tmp/not-a-sandbox'}),/sandbox-only/);
    const reviewedAt=new Date(now).toISOString(),branchId='live:one',contentHash=hash([]);
    const decisionId=hash([a.audience,branchId,contentHash,reviewedAt]);
    const body=JSON.stringify({audience:a.audience,issuer:'discovery:d11:sandbox',schema:'nonla.d11.sandbox.v1',
      policyVersion:'d8.backend.1',d6Version:'d6.1',reviewedAt,branchId,contentHash,decisionId,
      idempotencyKey:hash([decisionId,0]),expectedLibraryVersion:0,decision:'QUARANTINE',
      claims:[],withheld:1,expiresAt:new Date(now+10000).toISOString()});
    const packet={body,signature:sign(null,Buffer.from(body),privateKey).toString('base64url')};
    assert.throws(()=>two.apply(packet),/policy/);
    assert.equal(one.apply(packet).operation,'withheld');
    assert.equal(one.version(),0);
    // Test the production interface against a disposable in-memory database only.
    const production=createLibraryReviewStore(':memory:');
    try{
      assert.throws(()=>production.approve(packet,[],'user'));
      assert.equal(production.publicSnapshot().places.length,0);
    }finally{production.close();}
  }finally{one.close();two.close();}
});

import {standardAdmissions,wallMinute} from '../public/calendar.js';
test('D11 standard tickets are separate and bounded by hours, evidence and expiry',()=>{
  const t=hour=>wallMinute('2026-12-20',hour+':00');
  const e={id:'e',placeId:'test',start:t('10'),end:t('11')};
  const times={verifiedAt:'2026-12-17T00:00:00Z',recheckAt:'2026-12-21T00:00:00Z',status:'verified'};
  const ticket={admission:'day-standard',amount:27000,unit:'ticket',per:'visitor',currency:'VND'};
  const test={ticket,sandboxEvidence:[{field:'hours',value:'08:00-17:00',...times},
    {field:'price',ticket,unit:'ticket',...times}]};
  const calc=event=>standardAdmissions([event],{test});
  assert.equal(calc(e)[0].amount,27000);
  assert.equal(calc({...e,end:t('18')}).length,0);
  assert.equal(calc({...e,sessionId:'evening'}).length,0);
  for(const [k,v] of [['unit','group'],['currency','USD'],['per','group']]){
    const saved=ticket[k];
    ticket[k]=v;
    assert.deepEqual(calc(e),[]);
    ticket[k]=saved;
  }
  assert.equal(calc({...e,end:e.start}).length,0);
  test.ticket={...ticket,per:'group'};
  assert.deepEqual(calc(e),[]);
  test.ticket=ticket;
  const hours=test.sandboxEvidence[0];
  for(const value of [undefined,'08:00-25:00','08:00-17:00-extra']){
    hours.value=value;
    assert.deepEqual(calc(e),[]);
  }
  hours.value='08:00-17:00';
  test.sandboxEvidence[0].recheckAt='2026-12-20T03:30:00Z';
  assert.equal(calc(e).length,0);
});
