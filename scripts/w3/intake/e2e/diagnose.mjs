// Secondary probe only: give turn two its expected prior state. Never count
// these artificial recoveries as end-to-end successes.
import {verify,cases,expected,grade} from './score.mjs';
import {scripted} from './mock.mjs';
import {previewTurn} from '../../../../public/trip-intake.js';
verify();
for(const [id,,,text] of cases){
  const intake={...expected(id,1),revision:1};
  let calls=0;
  const ai={available:async()=>true,intake:true,options:async({userMessage})=>{
    calls++;
    return {intent:scripted(userMessage)};
  }};
  const after=await previewTurn({id:'probe',intake},text,[],ai,()=>true);
  const row=grade(id,2,intake,{...after,revision:2},!!after.ready,true,true,calls);
  if(!row.pass) console.log(id,JSON.stringify({calls,same:row.same,opened:row.opened,wrongChange:row.wrongChange}));
}
