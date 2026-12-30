import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkOverlap,digest,runtime} from '../../../holdout/lock.mjs';
import {measure,samples} from './evaluate.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const mode=process.argv[2];
assert.ok(process.argv.length===3 && ['development','transfer'].includes(mode));
const transfer=mode==='transfer';
assert.equal(runtime(),read('../../contribution/runtime.sha256').trim());
for (const lock of ['design',...transfer?['candidate','transfer']:[]]){
  for (const line of read(lock+'.sha256').trim().split('\n')){
    const [sum,file]=line.split('  ');
    assert.equal(digest(read(file)),sum,file);
  }
}
const rows=JSON.parse(read(mode+'.json')).map(row=>
  typeof row[5]==='string'?row.with(5,{note:row[5]}):row);
assert.equal(rows.length,transfer?22:5);
if (transfer){
  for (const [group,min] of Object.entries({question:7,prohibition:4,report:3,subject:2}))
    assert.ok(rows.filter(row=>row[0]===group).length>=min);
  assert.ok(rows.filter(row=>row[5].note).length>=4);
}
for (const [group,day,minute,note,command,alt] of rows){
  assert.ok(group && note && Number.isInteger(day) && day>=1 && day<=4);
  assert.ok(Number.isInteger(minute) && minute>=480 && minute<1200);
  for (const a of alt.note?[command]:[command,alt]){
    assert.ok(a.length===4 && a.every(s=>typeof s==='string') && a[2]);
    assert.ok(['direct','request','report','question','veto'].includes(a[0]));
  }
}
const data=samples(rows);
if (transfer) assert.equal(checkOverlap(data.map(({text},i)=>[i,null,[[text]]])).utterances,88);
const current=measure(data);
const result={mode,current};
if (transfer){
  const history=JSON.parse(read('../recovery/transfer.json')).map(([g,c,d,m,n,side,other])=>
    [g,d,m,n,['direct','',c,''],side==='note'?{note:other}:['direct','',other,'']]);
  const previous=measure(samples(history,true));
  const {base}=previous;
  assert.deepEqual([base.behavior,base.strict,base.labels],[21,19,18]);
  result.regression=previous;
  const {mock,whole}=current;
  result.gate=mock.strict>=20 && mock.fr<whole.fr &&
    (mock.reasons.question.question??0)>(whole.reasons.question.question??0) &&
    !mock.reasons.prohibition.question && !mock.fa && !mock.wrong &&
    !previous.mock.fa && !previous.mock.wrong;
  if (!result.gate) process.exitCode=1;
}
console.log(JSON.stringify(result,null,2));
