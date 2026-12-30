import {usableIntake} from '../../../../../public/intake-policy.js';

const empty=()=>({phase:'idle',holds:[]});
const decision={condition:'condition',pause:'deferral',cancel:'cancellation',reject:'rejected'};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// A hold names the entire original request. A newer request never acknowledges it.
function step(previous,event){
  const {phase,holds,turn}=previous;
  const {type}=event;
  if (type==='start'){
    const current={revision:event.revision,text:event.text};
    return {phase:'processing',turn:current,holds:[...holds,{...current,reason:'processing'}]};
  }
  if (type==='checked' && phase==='processing'){
    const {result}=event;
    const remaining=holds.slice(0,-1);
    if (result.reason){
      const dismissed=result.retention==='turn' && ['question','report'].includes(result.reason);
      if (!dismissed) remaining.push({...turn,reason:result.reason});
      return {phase:dismissed && !remaining.length?'dismissed':'blocked',reason:result.reason,holds:remaining};
    }
    if (remaining.length) return {phase:'blocked',reason:remaining[0].reason,holds:remaining};
    return {phase:'clarify',turn,point:result,holds:[]};
  }
  if (type==='withdraw' && phase!=='processing'){
    const remaining=holds.filter(item=>!same(item,event.target));
    if (remaining.length===holds.length) return;
    return remaining.length?{phase:'blocked',reason:remaining[0].reason,holds:remaining}:
      {phase:'dismissed',reason:'withdrawn',holds:[]};
  }
  if (type==='keep' && phase==='dismissed' && !holds.length) return {phase:'kept',holds:[]};
  if (type==='preference' && phase==='clarify') return {phase:'review',point:previous.point,holds:[]};
  if (type==='cancel' && phase==='processing'){
    // Cancellation revokes dispatch. The unverified words still require explicit withdrawal.
    return {phase:'blocked',reason:'interrupted',holds};
  }
  if (type==='cancel' && phase==='review') return {phase:'dismissed',reason:'cancellation',holds:[]};
  if (phase==='clarify' && Object.hasOwn(decision,type)){
    const reason=decision[type];
    if (type==='pause' || type==='condition') return {phase:'blocked',reason,holds:[{...turn,reason}]};
    return {phase:'dismissed',reason,holds:[]};
  }
}

// The journal, not a replay of incoming messages, is the source of truth.
export function replay(intake){
  const log=intake.dialogue;
  if (!log) return empty();
  let current=empty();
  let revision=log.base;
  for (const event of log.events){
    if (event.revision!==++revision) return;
    current=step(current,event);
    if (!current) return;
  }
  if (revision===intake.revision) return current;
}

export function advance(intake,action){
  const revision=intake.revision+1;
  if (!Number.isSafeInteger(revision)) return;
  const previous=replay(intake);
  if (!previous) return;
  const event={...structuredClone(action),revision};
  const next=step(previous,event);
  if (!next) return;
  const log=intake.dialogue??{base:intake.revision,ready:intake.ready===true,events:[]};
  // Only the original verified frame can be restored, never a reviewed point.
  const ready=next.phase==='kept' && !intake.suspendedDeparture && !intake.budgetWait &&
    Boolean(usableIntake({...intake,ready:log.ready}));
  return {...intake,revision,ready,dialogue:{...log,events:[...log.events,event]}};
}
