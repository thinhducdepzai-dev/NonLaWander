// Reuse the eight archived contrasts. The proposed action is deliberately
// identical on both sides. These partial quotes are probes, not model output.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';
import {observe} from './measure.mjs';
import {inspectTurn,shadowRoute} from './shadow.mjs';
import {inspectClauses} from '../context/clauses.mjs';

const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const source=read('../validation/limits.json');
assert.equal(digest(source),'75f6d458aec42d299b12ecfb42dc63da21f4f3225f5d0c3c6650f15736e14cf1');
const report={build:runtime(),rows:[]};
assert.equal(report.build,read('runtime.sha256').trim());
const clause=(kind,quote,fields={})=>({kind,quote,
  evidence:Object.entries(fields).map(([role,quote])=>({role,quote}))});
const annotations={
  Q1:{amount:'925k',person:'từng người bọn mình'},
  Q2:{amount:'1130k',person:'mỗi người trong nhóm'},
};
for(const [id,yes,no,label,quotes] of JSON.parse(source)){
  const [kind]=label;
  const state=initial('b');
  const expected={start:'departure',pending:'allocation',total:'period'}[kind];
  if(kind==='total') state.pendingBudget={unit:'group',amount:3750000};
  const clauses=yes.split(/[,;.]/u).map(s=>s.trim()).map(quote=>{
    if(kind==='pending') return clause(expected,quote,annotations[id]);
    if(kind==='total') return clause(expected,quote,{trip:quotes[0]});
    const [day,start,time]=quotes;
    return quote.includes(time)?clause(expected,quote,{day,start,time}):clause('preference',quote);
  });
  const candidate={clauses};
  for(const [positive,text] of [[true,yes],[false,no]]){
    const goal=!positive?['hold']:kind==='pending'?['amount',label[1],'person']:label;
    const actual=await observe(text,state,goal);
    const old=inspectClauses(text,candidate,state);
    const shadow=inspectTurn(text,candidate,state);
    const route=shadowRoute(text,state);
    report.rows.push({id:id+(positive?'+':'-'),route,expected,actual,old,shadow});
  }
}
console.log(JSON.stringify(report,null,2));
