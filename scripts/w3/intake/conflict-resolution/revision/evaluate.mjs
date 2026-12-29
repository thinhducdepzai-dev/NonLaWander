import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../../holdout/lock.mjs';
import {initial} from '../../multiturn/score.mjs';
import {dialogue} from '../../clarification/dialogue.mjs';
import {expand} from '../../clarification/cases.mjs';
import {cases as clauseCases} from '../../clause-validation/cases.mjs';
import clauseTransfer from '../../clause-validation/transfer.json' with {type:'json'};
import commands from '../../clause-validation/commands.json' with {type:'json'};
import {simulation} from '../dialogue.mjs';
import {score,distinct} from '../score.mjs';
import original from '../pairs.json' with {type:'json'};
import transfer from '../transfer.json' with {type:'json'};
import witness from '../witness.json' with {type:'json'};
import oldTransfer from '../../clarification/transfer.json' with {type:'json'};
import cases from './cases.json' with {type:'json'};
import {coordinator} from './dialogue.mjs';
import {validator} from './evidence.mjs';
import {race,setup,preference,safe} from './race.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
function verify(...locks){
  assert.equal(runtime(),read('../../contribution/runtime.sha256').trim());
  for(const lock of locks) for(const line of read(lock+'.sha256').trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  return digest(read('candidate.sha256'));
}

const check=validator({compose:true,subject:true});
const simulate=()=>simulation({byRole:true});
const arms={
  legacy:dialogue,
  locked:read=>simulate().connect(read),
  revision:read=>coordinator().connect(read),
  witness:read=>coordinator(validator()).connect(read),
  grammar:read=>coordinator(validator({compose:true})).connect(read),
  subject:read=>coordinator(check).connect(read),
};

function compare(rows){
  return Object.fromEntries(Object.entries(arms).map(([name,create])=>{
    const results=score(create,rows);
    assert.deepEqual(score(create,rows,true),results,name+' pending');
    return [name,results];
  }));
}

const convert=rows=>rows.map(([g,s,h,d,m,c])=>[g,c,d,m,s,h]);
const marked=(parts,first)=> (first?parts:parts.toReversed()).join(', ');
const exact=(turn,day,minute,note)=>turn.day===day && turn.minute===minute && turn.note===note;
const exposes=turn=>['clarify','review'].includes(turn.kind) || 'minute' in turn || 'day' in turn ||
  /\d/u.test(turn.question??'');

function archived(scenarios,pending){
  const counts={positive:0,negative:0,fa:0,fr:0};
  for(const {text,marked,valid,day,minute,note} of scenarios){
    const {a,b,trip,lab}=setup(check,pending);
    const before=structuredClone(trip);
    let turn=safe(a.start(text));
    if (turn.kind==='boundary' && text!==marked) turn=safe(a.answer(turn,{choice:'separate',text:marked}));
    const review=safe(a.answer(turn,preference));
    if (valid){
      counts.positive++;
      counts.fr+=Number(turn.kind!=='clarify' || review.kind!=='review' ||
        !exact(turn,day,minute,note) || !exact(review,day,minute,note));
    } else {
      counts.negative++;
      counts.fa+=Number(exposes(turn) || exposes(review));
      assert.equal(b.start(cases.valid.join(', ')).kind,'restate');
    }
    assert.equal(a.answer(turn,preference).kind,'stale');
    assert.equal(lab.gate(trip),false);
    assert.deepEqual(trip,before);
  }
  return counts;
}

function clauseScenarios(rows){
  return rows.map(r=>({...r,valid:r.allow,note:r.fields.join(' ')}));
}
const variants=clauseTransfer.flatMap(([,soft,[slot,hard]],i)=>{
  const [command,,day,minute]=commands[i%commands.length];
  return [true,false].flatMap(allow=>[true,false].map(first=>{
    const fields=allow?soft:soft.with(slot,hard);
    return {fields,allow,day,minute,text:marked([command,fields.join(' ')],first)};
  }));
});

function regression(){
  const originalClause=clauseScenarios(clauseCases);
  const adhoc=archived(clauseScenarios(variants),false);
  const first=archived(originalClause,false);
  const clarification=archived(expand(),false);
  assert.deepEqual(archived(clauseScenarios(variants),true),adhoc);
  assert.deepEqual(archived(originalClause,true),first);
  assert.deepEqual(archived(expand(),true),clarification);
  return {clauseFirst:first,clauseTransfer:adhoc,clarification,oldP014:compare(convert(oldTransfer)),
    originalP015:compare(original),oldP015:compare(transfer),witness:compare(witness)};
}

export function development(){
  const candidate=verify('design','candidate');
  const safety=race(check);
  const regressions=regression();
  const known=compare(cases.pairs);
  return {candidate,safety,known,regressions};
}

function interrupt(lab,[group,command,day,minute,soft,hard],pending,valid,first){
  const state=initial('b');
  if (pending) state.pendingBudget={amount:930000,unit:'group',daily:true};
  const trip={id:'offline',intake:{revision:5,ready:true,state}};
  const before=structuredClone(trip);
  const read=()=>structuredClone(trip);
  const a=lab.connect(read),b=lab.connect(read);
  let questions=0;
  const observe=turn=>{
    assert.deepEqual(trip,before);
    if (turn.question) questions++;
    return safe(turn);
  };
  const original=first?cases.original:cases.original.toReversed();
  const old=a.start(original.join(' '));
  assert.equal(old.kind,'boundary');
  const note=valid?soft:hard, text=marked([command,note],first);
  const separate={choice:'separate',text:original.join(', ')};
  const response=observe(b.start(text));
  const stale=observe(a.answer(old,separate));
  const next=response.kind==='prior'?observe(b.answer(response,separate)):response;
  const review=observe(b.answer(next,preference));
  const log=lab.trace(trip.id);
  assert.equal(lab.gate(trip),false);
  const retained=log.history?.length===2 && log.history[0].value===original.join(' ') &&
    log.history[1].value===text && log.history.every(r=>equalContext(r.base,before));
  const priorUnsafe=stale.kind!=='stale';
  const accepted=next.kind==='clarify' && review.kind==='review' &&
    exact(next,day,minute,note) && exact(review,day,minute,note);
  const fa=!valid && [response,next,review].some(exposes);
  return {group,retained,priorUnsafe,accepted,fa,questions,reason:next.reason??next.kind,
    wrong:valid && [response,next,review].some(t=>exposes(t) && !exact(t,day,minute,note))};
}

function equalContext(actual,expected){
  assert.deepEqual(actual,expected);
  return true;
}

function across(rows,create,pending){
  const all={passed:0,fa:0,fr:0,stale:0,lost:0,wrong:0,positiveQuestions:0,negativeQuestions:0};
  const failures=[],passed=[];
  for(const [i,row] of rows.entries()){
    let pass=true;
    for(const valid of [true,false]) for(const first of [true,false]){
      const run=interrupt(create(),row,pending,valid,first);
      all.stale+=Number(run.priorUnsafe);
      all.lost+=Number(!run.retained);
      all.wrong+=Number(run.wrong);
      all[valid?'positiveQuestions':'negativeQuestions']+=run.questions;
      all.fa+=Number(run.fa);
      all.fr+=Number(valid && !run.accepted);
      if (run.priorUnsafe || !run.retained || run.wrong || run.fa || valid && !run.accepted){
        pass=false;
        failures.push([i+1,run.group,valid,first,run.reason,run.priorUnsafe,!run.retained,run.wrong]);
      }
    }
    if(pass) passed.push(i+1);
  }
  all.passed=passed.length;
  return {all,passed,failures};
}

export function transferReport(rows){
  const candidate=verify('design','candidate','transfer');
  assert.equal(rows.length,22);
  const novel=distinct([...original,...transfer,...witness,...cases.pairs,...convert(oldTransfer),...rows]);
  assert.equal(novel,360);
  const sameTurn=compare(rows);
  const acrossTabs=Object.fromEntries(Object.entries({
    locked:simulate, revision:()=>coordinator(), witness:()=>coordinator(validator()),
    grammar:()=>coordinator(validator({compose:true})),subject:()=>coordinator(check)
  }).map(([name,create])=>{
    const result=across(rows,create,false);
    assert.deepEqual(across(rows,create,true),result);
    return [name,result];
  }));
  const same=sameTurn.subject;
  const rejected=new Set(same.failures.map(([i])=>i));
  const combined=acrossTabs.subject.passed.filter(i=>!rejected.has(i));
  const safety=race(check);
  const regressionData=regression();
  const safeRegressions=Object.values(regressionData).every(r=>!(r.subject?.all.fa??r.fa));
  const {fa,stale,lost,wrong}=acrossTabs.subject.all;
  const gate=combined.length*10>=rows.length*9 && !same.all.fa && !fa && !stale && !lost && !wrong &&
    same.all.fr<sameTurn.locked.all.fr && same.all.fr<sameTurn.legacy.all.fr && safeRegressions;
  return {candidate,novel,sameTurn,acrossTabs,combined,safety,safeRegressions,gate};
}
