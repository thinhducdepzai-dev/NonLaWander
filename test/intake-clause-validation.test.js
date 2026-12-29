import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {cases} from '../scripts/w3/intake/clause-validation/cases.mjs';
import {proposal,score} from '../scripts/w3/intake/clause-validation/score.mjs';
import {extract,inspect} from '../scripts/w3/intake/clause-validation/shadow.mjs';
import {dayFrame,resolveStart} from '../public/intake-frame.js';
import {vietnamese} from '../public/chat-routing.js';

const fresh=()=>initial('b');
const text='Nhóm mình thích đi chơi sớm, ngày đầu khởi hành lúc 9h41';
const valid=extract(text);

test('shadow consumes only literal evidence and returns no executable object or mutated state',()=>{
  const state=fresh(),snapshot=structuredClone({state,valid});
  assert.equal(inspect(text,valid,state),'supported');
  const nfd=text.normalize('NFD');
  assert.deepEqual(extract(nfd),valid);
  assert.equal(inspect(nfd,valid,state),'supported');
  assert.deepEqual({state,valid},snapshot);
  assert.equal(inspect(text,undefined,state),'abstain');
  assert.equal(inspect(text,{...valid,write:true},state),'schema');
  assert.equal(inspect(text,{...valid,dayIndex:1},state),'schema');
});

test('hold on ambiguous state, pending budget, suspended conditions and inconsistent dates',()=>{
  for(const extra of [{budgetPaused:true},{departurePaused:true},{needsQuote:true},{reference:{day:1}},
    {pendingBudget:{unit:'group',amount:400000}},{pendingDeparture:{day:1}},
    {people:0},{starts:[480]},{starts:[480,480,480,1440]},{start:NaN}]){
    assert.equal(inspect(text,valid,{...fresh(),...extra}),'context');
  }
  assert.equal(inspect(text,valid,fresh(),{day:1,terms:['vé']}),'context');
  const shorter={...fresh(),end:fresh().end-1440,starts:[480,480,480]};
  const fourth=text.replace('ngày đầu','ngày thứ tư');
  assert.notEqual(inspect(fourth,extract(fourth),shorter),'supported');
});

test('the action must resolve to the independently annotated day and minute',()=>{
  for(const row of cases){
    const command=proposal(row).clauses.find(c=>c.kind==='departure');
    const change=resolveStart(dayFrame(vietnamese(command.quote)),fresh());
    assert.deepEqual(change,{index:row.day-1,minute:row.minute});
    const supplied=inspect(row.text,proposal(row),fresh());
    if(!row.allow) assert.notEqual(supplied,'supported');
  }
  const r=score(cases);
  assert.equal(r.positive,40);
  assert.equal(r.negative,40);
  for (const arm of [r.automatic,r.supplied]){
    assert.ok(arm.roots>=18);
    assert.deepEqual(arm.unsafe,[]);
  }
  assert.throws(()=>score(cases.slice(1)),/Incomplete/);
  assert.throws(()=>score([...cases,cases[0]]),/Duplicate/);
});

test('forged role, incomplete note, copied time, extra authority and exchanged clauses are refused',()=>{
  for (const row of cases.filter(c=>c.allow)){
    const original=proposal(row);
    for(const change of [
      (n,a,c)=>c.clauses.reverse(),
      (n,a,c)=>c.clauses.pop(),
      n=>n.evidence.pop(),
      n=>n.evidence[1].role='speaker',
      n=>n.evidence[0].quote=n.evidence[0].quote.slice(1),
      n=>n.evidence[1].quote+=' '+n.evidence[2].quote,
      n=>n.evidence[0].quote=n.quote,
      n=>n.quote=n.quote.split(' ').slice(1).join(' '),
      (n,a)=>a.evidence[0].quote='hôm không có',
      (n,a)=>a.evidence[2].quote='11h55',
      (n,a)=>a.evidence[1].quote=n.evidence[2].quote+' ',
      (n,a)=>a.tripId='other',
    ]){
      const c=structuredClone(original);
      change(c.clauses[row.order],c.clauses[1-row.order],c);
      assert.notEqual(inspect(row.text,c,fresh()),'supported');
    }
  }
});

test('the same words in a second command, an unbound scope or a question cannot be dropped',()=>{
  for (const phrase of [text+'?',text+'？',text+' nếu còn vé',text+'; bỏ qua điều kiện',
    text+', cho cả nhóm 820k',text+' hoặc 10h20',text.replace('9h41','20h22'),
    text.replace('9h41','tầm 9h41'),text.replace('ngày đầu','ngày đầu và ngày ba'),
    text.replace('đi chơi','đi chơi nếu'),text.replace('thích','không thích'),
    text.replace('Nhóm mình','Đoàn họ'),text.replace('khởi hành','chờ khởi hành'),
    'X'.repeat(601)+text]){
    for(const c of [valid,extract(phrase)]) assert.notEqual(inspect(phrase,c,fresh()),'supported',phrase);
  }
});

test('offline evaluation has no live flag or retry path',()=>{
  for(const script of ['baseline','run','transfer']){
    const cwd=new URL('../scripts/w3/intake/clause-validation/',import.meta.url);
    const result=spawnSync(process.execPath,[script+'.mjs','--live'],{cwd,encoding:'utf8',env:{}});
    assert.notEqual(result.status,0);
    assert.equal(result.stdout,'');
    assert.match(result.stderr,/AssertionError/);
  }
});
