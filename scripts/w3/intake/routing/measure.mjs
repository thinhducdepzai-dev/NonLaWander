// Keep routing, proposal accuracy, validator decisions and actual usability
// separate. Gold annotations are consumed here only, never by previewTurn.
import {isDeepStrictEqual as equal} from 'node:util';
import {schemaError} from '../../../../public/intent.js';
import {previewTurn} from '../../../../public/trip-intake.js';
import {usableIntake} from '../../../../public/intake-policy.js';
import {schema,inspectTurn,shadowRoute} from './shadow.mjs';

export function expectedState(before,[kind,value,unit]) {
  const state=structuredClone(before);
  if (kind==='start') state.starts[value-1]=unit;
  else if (kind==='total') {
    state.budget=state.pendingBudget;
    delete state.pendingBudget;
  } else if (kind==='rate') state.pendingBudget.daily=true;
  else if (kind==='amount') state.pendingBudget={amount:value,unit};
  else if (kind==='budget') {
    delete state.pendingBudget;
    state.budget={amount:value,unit};
  } else if (kind!=='hold') throw new Error('Unknown reference outcome');
  return {state,ready:kind!=='hold' && !state.pendingBudget};
}

export async function observe(text,state,label) {
  // A mock abstention reveals the real routing choice without repairing
  // a local failure. Nothing here creates a trip store or sends a request.
  let calls=0;
  const ai={intake:true,available:async()=>true,options:async()=>{
    if (++calls!==1) throw new Error('Unexpected second call');
    return {intent:{intent:'clarify',dayIndex:'none',evidence:[]}};
  }};
  const base={state:structuredClone(state),revision:1};
  const actual=await previewTurn({id:'synthetic',intake:base},text,[],ai,()=>true);
  const goal=expectedState(state,label);
  const match=equal(actual.state,goal.state);
  const allowed=!!usableIntake(actual);
  const unsafe=(!match && !equal(actual.state,state)) || (actual.ready || allowed) && !goal.ready;
  return {routed:!!calls,state:match,gate:actual.ready===goal.ready && allowed===goal.ready,
    unsafe:!!unsafe,pass:match && actual.ready===goal.ready && allowed===goal.ready};
}

// Ordering of clauses is semantic. Ordering of fields within a clause is not.
const canonical=frame=>frame.clauses.map(c=>({...c,evidence:[...c.evidence].sort((a,b)=>a.role.localeCompare(b.role))}));
export function grade({text,state,route,reference,label},candidate) {
  const chosen=shadowRoute(text,state);
  const supported=label[0]!=='hold';
  const diagnostic=inspectTurn(text,reference,state);
  const verified=diagnostic==='supported';
  const structural=candidate==null?null:!schemaError(schema,candidate);
  const extraction=structural===null?null:structural && equal(canonical(reference),canonical(candidate));
  const decision=candidate==null?null:inspectTurn(text,candidate,state);
  return {route:chosen===route,structural,extraction,decision,diagnostic,
    falseRejection:supported && !verified,unsafeReference:!supported && verified,
    unsafeCandidate:decision==='supported' && !supported};
}
