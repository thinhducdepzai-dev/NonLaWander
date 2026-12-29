import assert from 'node:assert/strict';
import test from 'node:test';
import {inspectClauses} from '../scripts/w3/intake/context/clauses.mjs';
import {initial} from '../scripts/w3/intake/multiturn/score.mjs';
import {vietnamese} from '../public/chat-routing.js';
import {departureContext} from '../public/intake-frame.js';

// Human-readable developer annotations. The verifier gets no reference
// minutes, payer, amount or expected decision in the candidate.
const clause=(kind,quote,fields={})=>({kind,quote,
  evidence:Object.entries(fields).map(([role,quote])=>({role,quote}))});
const time=clause('departure','Ngày tư lên đường 12h21',
  {day:'Ngày tư',start:'lên đường',time:'12h21'});
const pace=clause('preference','Tụi mình thích lên đường muộn');
const pay=clause('allocation','Tôi dành 825k cho từng người chúng ta',
  {amount:'825k',person:'từng người chúng ta'});
const period=clause('period','Cả đội dùng chung quỹ cho trọn kỳ nghỉ',{trip:'trọn kỳ nghỉ'});
const base=initial('b');
const prior=departureContext(vietnamese('Nếu sân mở thì ngày tư lên đường 12h21'),4);
const release=clause('withdraw','Gỡ yêu cầu sân mở');
const line=(...parts)=>parts.map(c=>c.quote).join(', ');
const cases=[
  ['pace before',line(pace,time),[pace,time],'supported'],
  ['pace after',line(time,pace),[time,pace],'supported'],
  ['omitted condition',line(time)+', nếu có người đón',[time],'coverage'],
  ['forged preference',line(time)+', nếu có người đón',[time,clause('preference','nếu có người đón')],'hold'],
  ['merged instruction',line(time,pace),[{...time,quote:line(time,pace)}],'hold'],
  ['reordered',line(time,pace),[pace,time],'coverage'],
  ['quote borrowed from pace',line(time,pace),[{...time,evidence:[...time.evidence.slice(0,2),
    {role:'time',quote:'muộn'}]},pace],'coverage'],
  ['explicit condition',line(time)+', nếu đường vắng',[time,clause('condition','nếu đường vắng')],'hold'],
  ['two actions',line(time,pay),[time,pay],'hold'],
  ['valid release',line(release,time),[release,time],'supported',base,prior],
  ['release hidden inside command',line(release,time),[{...time,quote:line(release,time)}],'hold',base,prior],
  ['qualified amount',line(pay),[pay],'supported'],
  ['simple group amount','Cả nhóm 3 triệu',[clause('allocation','Cả nhóm 3 triệu',{amount:'3 triệu',group:'Cả nhóm'})],'supported'],
  ['truncated payer',line(pay),[clause('allocation',pay.quote,{amount:'825k',person:'từng người'})],'unverified'],
  ['wrong payer role',line(pay),[clause('allocation',pay.quote,{amount:'825k',group:'từng người chúng ta'})],'unverified'],
  ['partial amount',line(pay),[clause('allocation',pay.quote,{amount:'25k',person:'từng người chúng ta'})],'unverified'],
  ['hidden premise','Có thưởng, '+line(pay),[{...pay,quote:'Có thưởng, '+line(pay)}],'unverified'],
  ['unreported duration',line(pay)+' mỗi ngày',[{...pay,quote:line(pay)+' mỗi ngày'}],'unverified'],
  ['shared period',line(period),[period],'supported',{...base,pendingBudget:{amount:3160000,unit:'group'}}],
  ['wrong prior payer',line(period),[period],'unverified',{...base,pendingBudget:{amount:960000,unit:'person'}}],
  ['missing prior',line(period),[period],'unverified'],
  ['unknown',line(time)+', chuyện kia tính sau',[time,clause('unknown','chuyện kia tính sau')],'hold'],
  ['extra authority',line(pay),[{...pay,confirm:true}],'schema'],
];
for (const [name,text,clauses,wanted,state=base,condition] of cases) {
  test('clause verification · '+name,()=>{
    const saved=structuredClone({state,clauses,condition});
    assert.equal(inspectClauses(text,{clauses},state,condition),wanted);
    assert.deepEqual({state,clauses,condition},saved);
  });
}
