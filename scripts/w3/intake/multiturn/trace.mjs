// Secondary diagnosis on the pure preview path, without browser or catalog.
// Does not reset context to the ideal state or alter the browser score.
import {isDeepStrictEqual as equal} from 'node:util';
import {previewTurn} from '../../../../public/trip-intake.js';
import {cases,verify,initial,expected,grade} from './score.mjs';
import {scripted} from './mock.mjs';

const report={...verify()};
for(const arm of ['local','mock']){
  const errors=[];
  for(const [id,kind,...turns] of cases){
    let before={state:initial(kind),revision:1};
    for(const [i,text] of turns.entries()){
      let calls=0;
      const ai={intake:arm==='mock',available:async()=>true,options:async({userMessage})=>{
        calls++;
        return {intent:scripted(userMessage)};
      }};
      const after=await previewTurn({id,intake:before},text,[],ai,()=>true);
      after.revision=i+2;
      const row=grade(id,i+1,before,after,after.ready,true,true,calls,true);
      const wanted=expected(id,i+1);
      if(!row.pass){
        const fields=['starts','people','budget','pendingBudget','goals','start','end'];
        const diff=(a,b)=>fields.filter(f=>!equal(a[f],b[f]));
        errors.push({key:row.key,label:wanted.label,calls,priorOK:row.priorOK,opened:row.opened,
          wrongChange:row.wrongChange,changed:diff(before.state,after.state),
          mismatch:diff(wanted.state,after.state),ready:after.ready,expectedReady:wanted.ready});
      }
      before=after;
    }
  }
  report[arm]=errors;
}
console.log(JSON.stringify(report,null,2));
