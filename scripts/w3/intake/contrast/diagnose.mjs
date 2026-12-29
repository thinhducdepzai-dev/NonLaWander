// Isolate turn two and compare a bare command with the same proposed evidence.
import assert from 'node:assert/strict';
import {cases,verify,expected,grade} from './score.mjs';
import {scripted} from './mock.mjs';
import * as prior from '../e2e/score.mjs';
import {scripted as previous} from '../e2e/mock.mjs';
import {previewTurn} from '../../../../public/trip-intake.js';
const stamp=verify();
const controls={
  H1:'hôm hai cả đội đi lúc 9h33',
  H2:'ngày đầu xuất phát 10h08',
  H3:'ngày ba rời nhà 8h52',
  H4:'Hôm cuối lên đường 11h13',
  H5:'Hôm thứ tư rời khách sạn lúc 9h47',
  X1:'hôm ba đi 9h21',
  X2:'hôm đầu khởi hành 10h27',
  X3:'hôm hai xuất phát 8h44',
};
async function probe(id,text,answer,model,score){
  const before={...score.expected(id,1),revision:1};
  let calls=0;
  const ai={available:async()=>true,intake:model,options:async()=>{
    calls++;
    return {intent:structuredClone(answer)};
  }};
  const after=await previewTurn({id:'probe',intake:before},text,[],ai,()=>true);
  const row=score.grade(id,2,before,{...after,revision:2},!!after.ready,true,true,calls);
  return {pass:row.pass,same:row.same,opened:row.opened,wrongChange:row.wrongChange,calls};
}
const report={...stamp};
const old=prior.cases.find(([id])=>id==='H2')[3];
for (const arm of ['local','mock']){
  const test=(id,text,answer,score={grade,expected})=>probe(id,text,answer,arm==='mock',score);
  const isolated={},bare={};
  for(const [id,,,text] of cases){
    isolated[id]=await test(id,text,scripted(text));
    const g=id.slice(0,-1);
    if(id.endsWith('A') && controls[g]){
      for(const {quote} of scripted(text).evidence) assert.ok(controls[g].includes(quote));
      bare[g]=await test(id,controls[g],scripted(text));
    }
  }
  report[arm]={isolated,bare,priorH2:await test('H2',old,previous(old),prior),
    priorBare:await test('H2','chắc chắn 10h40 ngày thứ ba xuất phát',previous(old),prior)};
}
assert.deepEqual(verify(),stamp);
console.log(JSON.stringify(report,null,2));
