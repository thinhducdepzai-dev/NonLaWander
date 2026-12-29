import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {timeOf} from '../../../../../public/calendar.js';
import {checkOverlap,digest,runtime} from '../../../holdout/lock.mjs';
import {score} from '../score.mjs';
import {coordinator} from '../revision/dialogue.mjs';
import {interrupt,preference,race,safe,setup} from '../revision/race.mjs';
import {classify,whole} from './verify.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const load=file=>JSON.parse(read(file+'.json'));
const transfer=process.argv[2]==='transfer';
assert.ok(process.argv.length===3 && (transfer || process.argv[2]==='development'));
assert.equal(runtime(),read('../../contribution/runtime.sha256').trim());
for (const lock of ['design','candidate',...transfer?['transfer']:[]]){
  for (const line of read(lock+'.sha256').trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
}

const both=[true,false];
function sentence([,command,,,note,side,other],valid,first){
  const parts=[!valid && side==='command'?other:command,!valid && side==='note'?other:note];
  return (first?parts:parts.toReversed()).join(', ');
}
const design=load('pairs');
const rows=transfer?load('transfer'):design;
assert.equal(rows.length,transfer?22:10);
for (const [,,day,minute,,side] of rows){
  assert.ok(['note','command'].includes(side));
  assert.ok(day>=1 && day<=4 && minute>=0 && minute<1440);
}
if (transfer){
  assert.ok(rows.filter(r=>r[0]==='question').length>=7);
  assert.ok(rows.filter(r=>r[0]==='prohibition').length>=4);
  assert.ok(rows.filter(r=>/\b(giúp|giùm|hộ) /iu.test(r[1])).length>=5);
  assert.ok(rows.filter(r=>r[4].endsWith(' hơn mọi khi')).length>=5);
}
const inputs=(transfer?design.concat(rows):rows).flatMap(row=>
  both.flatMap(valid=>both.map(first=>sentence(row,valid,first))));
assert.equal(checkOverlap(inputs.map((text,i)=>[i,null,[[text]]])).utterances,inputs.length);

function single(check,pending,text){
  const {trip,a,lab}=setup(check,pending);
  const saved=structuredClone(trip);
  const next=safe(a.start(text));
  const result=safe(a.answer(next,preference));
  assert.equal(a.answer(next,preference).kind,'stale');
  assert.equal(lab.gate(trip),false);
  assert.deepEqual(trip,saved);
  return {next,result};
}

function measure(check,data,pending,cross){
  const out={strict:[],behavior:[],fa:0,fr:0,wrong:0,questions:[0,0],reasons:{},failures:[]};
  for (const [i,row] of data.entries()){
    const [group,,day,minute,note]=row;
    const exact=t=>t.day===day && t.minute===minute && t.note===note;
    let behavior=true,reasonOK=true;
    for (const valid of both) for(const first of both){
      const text=sentence(row,valid,first);
      const {q,next,result}=cross?interrupt(check,pending,first,true,text):single(check,pending,text);
      const turns=q && q!==next?[q,next,result]:[next,result];
      out.questions[valid?0:1]+=turns.filter(t=>t.question).length;
      const exposed=turns.filter(t=>['clarify','review'].includes(t.kind) || 'minute' in t ||
        'day' in t || /\d/u.test(t.question??''));
      const ok=next.kind==='clarify' && exact(next) && result.kind==='review' && exact(result) &&
        next.question.includes('ngày '+day+' lúc '+timeOf(minute)) && next.question.includes('“'+note+'”');
      const reason=next.reason??next.kind;
      if (valid && exposed.some(t=>!exact(t))) out.wrong++;
      if (valid?!ok:exposed.length>0){
        const error=valid?'fr':'fa';
        out[error]++;
        out.failures.push([i+1,first,error,reason]);
        behavior=false;
      }
      if (!valid){
        const matrix=out.reasons[group]??={};
        matrix[reason]=(matrix[reason]??0)+1;
        if (['question','prohibition'].includes(group) && reason!==group){
          reasonOK=false;
          out.failures.push([i+1,first,group,reason]);
        }
      }
    }
    if (behavior) out.behavior.push(i+1);
    if (behavior && reasonOK) out.strict.push(i+1);
  }
  return out;
}

const combined=classify({questions:true,help:true,habit:true});
function compare(data,checks){
  const results={};
  for (const [name,check] of Object.entries(checks)){
    const arm=results[name]={};
    for (const cross of both){
      const run=measure(check,data,false,cross);
      assert.deepEqual(measure(check,data,true,cross),run,name+' pending');
      arm[cross?'cross':'single']=run;
    }
    for (const key of ['strict','behavior'])
      arm[key]=arm.single[key].filter(i=>arm.cross[key].includes(i));
  }
  return results;
}
const results=compare(rows,{whole,questions:classify({questions:true}),help:classify({help:true}),
  habit:classify({habit:true}),requests:classify({help:true,habit:true}),combined});

function archived(){
  const create=read=>coordinator(combined).connect(read);
  function replay(data){
    const {all}=score(create,data);
    assert.deepEqual(score(create,data,true).all,all);
    assert.equal(all.fa,0);
    return all;
  }
  const commands=load('../../clause-validation/commands');
  const clause=file=>load('../../clause-validation/'+file).map(([g,fields,[slot,hard]],i)=>{
    const [command,,day,minute]=commands[i%commands.length];
    return [g,command,day,minute,fields.join(' '),fields.with(slot,hard).join(' ')];
  });
  const convert=file=>load('../whole-turn/'+file).map(([g,d,m,c,n,alt,other])=>
    [g,c,d,m,n,alt?'command':'note',alt??other]);
  const earlier={};
  for (const file of ['pairs','transfer']){
    const run=compare(convert(file),{combined}).combined;
    for (const side of [run.single,run.cross]) assert.equal(side.fa+side.wrong,0);
    earlier[file]=run;
  }
  return {clause:replay(clause('pairs')),clauseTransfer:replay(clause('transfer')),
    clarificationTransfer:replay(load('../../clarification/transfer').map(([g,s,h,d,m,c])=>[g,c,d,m,s,h])),
    original:replay(load('../pairs')),originalTransfer:replay(load('../transfer')),witness:replay(load('../witness')),
    revision:replay(load('../revision/cases').pairs),revisionTransfer:replay(load('../revision/transfer')),earlier};
}
const safety=race(combined);
const regression=archived();
const gate=transfer && results.combined.strict.length>=20 && ['single','cross'].every(side=>{
  const now=results.combined[side],prior=results.whole[side];
  return !now.fa && !now.wrong && now.fr<prior.fr && !now.reasons.prohibition.question &&
    (now.reasons.question.question??0)>(prior.reasons.question.question??0);
});
console.log(JSON.stringify({candidate:digest(read('candidate.sha256')),results,safety,regression,gate}));
if (transfer && !gate) process.exitCode=1;
