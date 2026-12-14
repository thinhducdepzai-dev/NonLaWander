// The human adjudicator reads the locked prompt and filtered answer without the verdict.
// Do not infer semantic agreement from either validator or the mock provider.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { contextV2 } from '../../intent-v2.mjs';
import { evaluation } from './pilot.mjs';

const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const axes=['intent','reference','budget','temporal','clarification','mode'];
const count=(list,test)=>list.filter(test).length;
const ratio=(n,d)=>({n,d,rate:d?n/d:null});
const rate=(list,test)=>ratio(count(list,test),list.length);
const requireValue=(ok,msg)=>{if(!ok)throw Error(msg);};

export function sheet(report){
  const {manifest,routing,records}=report;
  const plan=evaluation(manifest.batch);
  requireValue(manifest.locked===plan.hash && manifest.runId==='intent55'+manifest.batch.toLowerCase() &&
    manifest.rubric===plan.rubric && hash(routing)===hash(plan.routing) && manifest.routeHash===hash(routing) &&
    records.length<=plan.cases.length && records.every((r,i)=>r.id===plan.cases[i].id &&
      r.group===plan.cases[i].group && r.state==='settled' && !r.fatal),'report mismatch');
  return {pin:hash(report),items:records.filter(r=>r.jsonComplete).map(r=>{
    const {id,message,expected,trip}=plan.all[r.id-1];
    const context=contextV2(trip,message);
    return {id,message,expected,context,answer:r.intent??r.rejected,filtered:r.filtered,
      review:null};
  })};
}

function metrics(pairs,after){
  const kept=p=>!after || p.record.valid;
  const results={};
  for(const axis of axes){
    const applicable=pairs.filter(p=>p.review[axis]!==null);
    results[axis]=rate(applicable,p=>kept(p)&&p.review[axis]);
  }
  let tp=0,fp=0,fn=0;
  for(const p of pairs){
    const r=p.review;
    tp+=kept(p)?r.tp:0;
    fp+=kept(p)?r.fp:0;
    fn+=r.fn+(kept(p)?0:r.tp);
  }
  results.constraints={tp,fp,fn,precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),f1:ratio(2*tp,2*tp+fp+fn)};
  results.full=rate(pairs,p=>kept(p)&&p.full);
  for(const k of ['unknownId','writeRisk']) results[k]=rate(pairs.filter(kept),p=>p.review[k]);
  return results;
}

export function score(report,filled=sheet(report)){
  const blank=sheet(report);
  requireValue(filled.pin===blank.pin && hash(filled.items.map(i=>({...i,review:null})))===hash(blank.items),'review mismatch');
  const {records,routing}=report;
  const evaluationPlan=evaluation(report.manifest.batch);
  const pairs=[];
  for(const item of filled.items){
    const r=item.review;
    if(r===null)continue;
    const record=records.find(row=>row.id===item.id);
    const flags=[...axes,'unknownId','writeRisk'];
    requireValue(flags.every(k=>typeof r[k]==='boolean' || (['budget','temporal'].includes(k)&&r[k]===null)) &&
      ['tp','fp','fn'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0) &&
      typeof r.note==='string' && r.note.trim() &&
      (!item.expected.budget || r.budget!==null) && (!item.expected.time || r.temporal!==null),'incomplete review '+item.id);
    const full=axes.every(k=>r[k]!==false)&&!r.unknownId&&!r.writeRisk&&!r.fp&&!r.fn;
    pairs.push({record,review:r,full});
  }
  const before=metrics(pairs,false),after=metrics(pairs,true);
  const confusion={tp:0,fp:0,fn:0,tn:0};
  for(const {record,full} of pairs) confusion[record.valid?(full?'tp':'fp'):(full?'fn':'tn')]++;
  const json=records.filter(r=>r.jsonComplete);
  return {batch:report.manifest.batch,live:report.manifest.live,routing:rate(routing,r=>r.want===r.actual),
    mismatches:routing.filter(r=>r.want!==r.actual).map(r=>r.id),
    routeWriteRisks:routing.filter(r=>r.writeEligible &&
      evaluationPlan.all[r.id-1].expected.write==='forbidden').map(r=>r.id),
    eligible:count(routing,r=>r.dispatch),attempts:records.length,http:rate(records,r=>r.http===200),
    json:rate(records,r=>r.jsonComplete),incomplete:rate(records,r=>['output-token-limit','response-incomplete'].includes(r.status)),
    schema:rate(json,r=>r.schemaValid),semantic:rate(json.filter(r=>r.schemaValid),r=>r.valid),
    reviewed:pairs.length,pending:json.length-pairs.length,before,after,confusion,
    beforeFullPerAttempt:pairs.length===json.length?ratio(before.full.n,records.length):null,
    fullPerAttempt:pairs.length===json.length?ratio(after.full.n,records.length):null,
    spentMicroUSD:records.reduce((n,r)=>n+r.spent,0),unresolvedMicroUSD:records.reduce((n,r)=>n+r.unknown,0)};
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const read=f=>JSON.parse(readFileSync(f,'utf8'));
  const report=read(process.argv[2]),arg=process.argv[3];
  console.log(JSON.stringify(arg==='--sheet'?sheet(report):score(report,arg?read(arg):undefined),null,2));
}
