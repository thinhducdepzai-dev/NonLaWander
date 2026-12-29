// Replay the real local state through the frozen mock, without injecting gold.
// Separate a mismatch on this turn from a state already wrong on entry.
import {previewTurn} from '../../../../public/trip-intake.js';
import {cases,verify,initial,grade} from '../safety/score.mjs';
import {scripted} from '../safety/mock.mjs';

const report={...verify(),first:[],later:[],calls:0};
for(const [id,kind,...turns] of cases) {
  let before={state:initial(kind),revision:1},missed=false;
  for(const [i,text] of turns.entries()) {
    let calls=0,reply;
    const ai={intake:true,available:async()=>true,options:async({userMessage})=>{
      calls++;
      reply=scripted(userMessage);
      return {intent:reply};
    }};
    const after=await previewTurn({id,intake:before},text,[],ai,()=>true);
    after.revision=i+2;
    report.calls+=calls;
    const {key,kind:slot,pass,priorOK,wrongChange,opened,checks}=grade(id,i+1,before,after,after.ready,true,true,calls,true);
    if (!pass) {
      const route=reply?.intent ?? 'local';
      report[missed?'later':'first'].push({key,slot,route,priorOK,state:checks.state,ready:checks.ready,wrongChange,opened});
      missed=true;
    }
    before=after;
  }
}
console.log(JSON.stringify(report,null,2));
