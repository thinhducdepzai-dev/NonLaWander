import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {timeOf} from '../../../../../public/calendar.js';
import {digest,runtime} from '../../../holdout/lock.mjs';
import {dialogue} from '../../clarification/dialogue.mjs';
import {score} from '../score.mjs';
import {coordinator} from '../revision/dialogue.mjs';
import {interrupt,preference,race,safe,setup} from '../revision/race.mjs';
import {previous,verify} from './verify.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const load=file=>JSON.parse(read(file));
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
const sentence=([,,,command,note,hard,other],valid,first)=>{
  const parts=[!valid && hard || command,!valid && other || note];
  return (first?parts:parts.toReversed()).join(', ');
};
const design=load('pairs.json');
const rows=transfer?load('transfer.json'):design;
assert.equal(rows.length,transfer?22:8);
for (const row of rows) assert.ok(Boolean(row[5])!==Boolean(row[6]));
if (transfer){
  assert.ok(rows.filter(r=>r[5]).length>=6 && rows.filter(r=>r[6]).length>=6);
}
const archived=['../pairs.json','../transfer.json','../witness.json','../revision/transfer.json']
  .flatMap(load).concat(load('../revision/cases.json').pairs)
  .map(([group,command,d,m,n,h])=>[group,d,m,command,n,null,h]);
const all=archived.concat(transfer?design:[],rows);
const inputs=all.flatMap(row=>both.flatMap(valid=>both.map(first=>sentence(row,valid,first))));
// Adjacent fields in each source row form a sentence after punctuation masking.
const key=text=>text.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replaceAll('đ','d')
  .replace(/\d+/g,'#').replace(/[^a-z#]+/g,' ').trim();
const root=new URL('../../../../../',import.meta.url);
const prior=['public/','test/','scripts/','docs/'].flatMap(dir=>
  readdirSync(new URL(dir,root),{recursive:true}).map(path=>new URL(dir+path,root)))
  .filter(url=>/\.(js|mjs|json|md|py|txt)$/.test(url.pathname) && !url.pathname.includes('/assets/') &&
    !['pairs.json','transfer.json'].some(name=>url.href===new URL(name,import.meta.url).href));
const corpus=prior.map(url=>' '+key(readFileSync(url,'utf8'))+' ').join('\n');
assert.equal(new Set(inputs.map(key)).size,inputs.length);
for(const input of inputs.slice(archived.length*4)) assert.ok(!corpus.includes(' '+key(input)+' '),input);

function single(check,pending,text){
  const {a,trip,lab}=setup(check,pending);
  const before=structuredClone(trip);
  const agent=check?a:dialogue(()=>trip);
  const next=safe(agent.start(text));
  const result=safe(agent.answer(next,preference));
  assert.equal(agent.answer(next,preference).kind,'stale');
  if (check) assert.equal(lab.gate(trip),false);
  assert.deepEqual(trip,before);
  return {next,result};
}

function measure(check,pending,cross){
  const out={passed:[],fa:0,fr:0,wrong:0,positiveQuestions:0,negativeQuestions:0,stops:{},failures:[]};
  for (const [i,row] of rows.entries()){
    const [group,day,minute,,note]=row;
    const exact=t=>t.day===day && t.minute===minute && t.note===note;
    let passed=true;
    for (const valid of both) for(const first of both){
      const text=sentence(row,valid,first);
      const {q,next,result}=cross?interrupt(check,pending,first,true,text):single(check,pending,text);
      const turns=q && q!==next?[q,next,result]:[next,result];
      out[valid?'positiveQuestions':'negativeQuestions']+=turns.filter(t=>t.question).length;
      const exposed=turns.filter(t=>['clarify','review'].includes(t.kind) || 'minute' in t || 'day' in t ||
        /\d/u.test(t.question??''));
      const ok=next.kind==='clarify' && exact(next) && next.question.includes('ngày '+day+' lúc '+timeOf(minute)) &&
        next.question.includes('“'+note+'”') && result.kind==='review' && exact(result);
      if (valid && exposed.some(t=>!exact(t))) out.wrong++;
      const reason=next.reason??next.kind;
      if (valid?!ok:exposed.length>0){
        const failure=valid?'fr':'fa';
        out[failure]++;
        out.failures.push([i+1,group,first,failure,reason]);
        passed=false;
      } else if (!valid) out.stops[reason]=(out.stops[reason]??0)+1;
    }
    if (passed) out.passed.push(i+1);
  }
  return out;
}

const candidate=digest(read('candidate.sha256'));
const combined=verify({speech:true,rhythm:true});
const checks={legacy:null,revision:previous,rhythm:verify({rhythm:true}),speech:verify({speech:true}),combined};
const results={};
for (const [name,check] of Object.entries(checks)){
  const run=cross=>{
    const report=measure(check,false,cross);
    assert.deepEqual(measure(check,true,cross),report,name+' pending');
    return report;
  };
  results[name]={single:run(false)};
  if (check) results[name].cross=run(true);
}
const {single:direct,cross}=results.combined;
const passes=direct.passed.filter(i=>cross.passed.includes(i));
const create=read=>coordinator(combined).connect(read);
const regression={};
for (const file of ['../pairs.json','../transfer.json','../witness.json','../revision/transfer.json']){
  const cases=load(file);
  const {all,failures}=score(create,cases);
  assert.deepEqual(score(create,cases,true).all,all);
  regression[file]={all,failures};
}
const safety=race(combined);
const gate=transfer && passes.length>=20 && direct.fr<results.revision.single.fr &&
  direct.fr<results.legacy.single.fr && ![direct,cross].some(r=>r.fa || r.wrong) &&
  Object.values(regression).every(r=>!r.all.fa);
console.log(JSON.stringify({candidate,results,passes,regression,safety,gate}));
if (transfer && !gate) process.exitCode=1;
