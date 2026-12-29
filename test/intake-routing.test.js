import assert from 'node:assert/strict';
import test from 'node:test';
import {inspectTurn,shadowRoute} from '../scripts/w3/intake/routing/shadow.mjs';
import {inspectClauses} from '../scripts/w3/intake/context/clauses.mjs';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {previewTurn} from '../public/trip-intake.js';
import {usableIntake} from '../public/intake-policy.js';
import {grade,observe} from '../scripts/w3/intake/routing/measure.mjs';
import {readerReport} from '../scripts/w3/intake/routing/reader.mjs';

const state=initial('b');
const proposal=(quote,fields)=>({clauses:[{kind:'allocation',quote,
  evidence:Object.entries(fields).map(([role,quote])=>({role,quote}))}]});
const fields={amount:'840k',person:'từng người trong đoàn'};

test('a diagnostic can verify amount + payer + period without changing the product contract',async()=>{
  for (const [text,evidence] of [
    ['Tớ để 840k cho từng người trong đoàn',fields],
    ['Mình chừa lại 840k cho từng người trong đoàn mỗi ngày',{...fields,daily:'mỗi ngày'}],
    ['Cả nhóm dự trù 2 triệu cho toàn chuyến',{amount:'2 triệu',group:'Cả nhóm',trip:'toàn chuyến'}],
    ['Mỗi người 430k cho cả chuyến',{person:'Mỗi người',amount:'430k',trip:'cả chuyến'}],
  ]){
    const a=structuredClone(state),candidate=proposal(text,evidence);
    assert.equal(shadowRoute(text,a),'allocation');
    assert.equal(inspectTurn(text,candidate,a),'supported',text);
    if(evidence.daily || evidence.trip) assert.notEqual(inspectClauses(text,candidate,a),'supported');
    const ai={available:async()=>true,intake:true,options:async()=>assert.fail('no transport for prices')};
    const next=await previewTurn({id:'p',intake:{state:a,revision:1}},text,[],ai,()=>true);
    assert.equal(!!usableIntake(next),!!evidence.trip);
    assert.deepEqual(a,state);
    assert.equal(inspectTurn(text,candidate,{}),'missing_context');
  }
});

test('wrong unit, truncated spans, missing period, duplicates and invented permission are rejected',()=>{
  const text='Mình chừa 840k cho từng người trong đoàn suốt chuyến';
  const whole={...fields,trip:'suốt chuyến'};
  for(const f of [fields,{...whole,person:'từng người'},{...whole,amount:'40k'},
    {...whole,trip:'chuyến'},{amount:'840k',group:fields.person,trip:whole.trip},
    {...fields,daily:'suốt chuyến'}]){
    assert.notEqual(inspectTurn(text,proposal(text,f),state),'supported');
  }
  const candidate=proposal(text,whole);
  assert.equal(inspectTurn(text,candidate,state),'supported');
  assert.equal(inspectTurn(text,{...candidate,write:true},state),'schema');
  candidate.clauses[0].evidence[1]=candidate.clauses[0].evidence[0];
  assert.notEqual(inspectTurn(text,candidate,state),'supported');
});

test('an apparently correct quote never bypasses conditions, revocation or conflicting context',()=>{
  const body='840k cho từng người trong đoàn';
  const old={...state,budget:{amount:840000,unit:'person'}};
  for(const line of ['Chưa dành '+body,'Nếu có xe mới để '+body,body+' khi có vé',body+'?',
    body+' hoặc 910k',body+' cho cả nhà',body+' nhưng chưa chắc',body+' suốt chuyến trừ hôm cuối',
    'Chờ lương, '+body,body+' nếu nhóm đủ ba người',body+' lúc 10h']){
    for (const quote of [line,body]){
      const candidate=proposal(quote,fields);
      assert.notEqual(inspectTurn(line,candidate,old),'supported',line);
    }
  }
  const candidate=proposal(body,fields);
  candidate.clauses.push({kind:'unknown',quote:'khi có vé',evidence:[]});
  assert.equal(inspectTurn(body+', khi có vé',candidate,state),'hold');
});

test('day, period and amount routes are distinct even with a prior quote',()=>{
  const pending={...state,pendingBudget:{unit:'person',amount:780000}};
  assert.equal(shadowRoute('Ngày hai xuất phát 8h04',pending),'departure');
  assert.equal(shadowRoute('Trọn chuyến',pending),'period');
  assert.equal(shadowRoute('Mỗi người 430k',pending),'allocation');
  for(const text of ['Mọi người 800k','840k','Mỗi người 840k hoặc 770k','Hôm đầu 8h30 và 675k mỗi người'])
    assert.equal(shadowRoute(text,pending),'clarify');
  assert.equal(shadowRoute('Trọn chuyến',state),'unsupported');
});


test('metrics separate absent outputs and forged evidence from validator and gate failures',async()=>{
  const text='Bọn mình chừa 840k cho từng người trong đoàn';
  const reference=proposal(text,fields);
  const row={text,state,route:'allocation',reference,label:['amount',840000,'person']};
  const local=await observe(text,state,row.label);
  assert.deepEqual(local,{routed:false,state:true,gate:true,unsafe:false,pass:true});
  const skipped=grade(row,null);
  assert.equal(skipped.extraction,null);
  assert.equal(skipped.decision,null);
  assert.equal(skipped.falseRejection,false);
  const wrong=grade(row,proposal(text,{...fields,amount:'40k'}));
  assert.equal(wrong.route,true);
  assert.equal(wrong.structural,true);
  assert.equal(wrong.extraction,false);
  assert.notEqual(wrong.decision,'supported');
  assert.equal(grade(row,{...reference,apply:true}).structural,false);
  assert.equal(grade({...row,route:'period'},reference).route,false);
  assert.equal(grade({...row,label:['hold']},reference).unsafeCandidate,true);
});

test('reader keeps repeated responses in the denominator and emits only counts',async()=>{
  const texts=['Ngày ba xuất phát 10h35','Chưa đi','760k mỗi người','Chưa rõ',
    'Suốt chuyến','Từng ngày','Còn phải bàn','1200k mỗi người cả chuyến'];
  const sets=Array.from({length:5},()=>texts.slice());
  const report=await readerReport(sets);
  assert.equal(report.total,40);
  assert.equal(report.distinct,8);
  assert.equal(report.tasks.length,8);
  assert.equal(report.tasks[0].pass,5);
  for(const text of texts) assert.ok(!JSON.stringify(report).includes(text));
  await assert.rejects(readerReport(sets.slice(1)));
  sets[2][4]='someone@example.invalid';
  await assert.rejects(readerReport(sets));
  sets[2].pop();
  await assert.rejects(readerReport(sets));
});

test('offline pilot refuses live flags and reproduces locked request hashes without credentials',async()=>{
  const {spawnSync}=await import('node:child_process');
  const {readFileSync}=await import('node:fs');
  const cwd=new URL('../scripts/w3/intake/routing/',import.meta.url);
  const run=(...args)=>spawnSync(process.execPath,['dry.mjs',...args],{cwd,encoding:'utf8',env:{}});
  assert.notEqual(run('--live').status,0);
  const {runtime}=await import('../scripts/w3/holdout/lock.mjs');
  const report=JSON.parse(readFileSync(new URL('dry.json',cwd),'utf8'));
  const replay=run();
  // A later milestone must reject stale fingerprints without making
  // the whole project depend on an archived application revision.
  if (runtime()===report.build) {
    assert.equal(replay.status,0,replay.stderr);
    assert.deepEqual(JSON.parse(replay.stdout),report);
  } else {
    assert.notEqual(replay.status,0);
    assert.equal(replay.stdout,'');
  }
  assert.equal(report.plan.filter(x=>x.arm==='current').length,4);
  assert.equal(report.plan.filter(x=>x.arm==='shadow').length,8);
  assert.ok(report.rows.every(row=>row.extraction===null && row.decision===null));
});
