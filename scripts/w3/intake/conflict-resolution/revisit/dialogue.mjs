// Isolated fork of the locked action journal. No migration of production state.
import {usableIntake} from '../../../../../public/intake-policy.js';

const empty=()=>({phase:'idle',holds:[]});
const decision={condition:'condition',pause:'deferral',cancel:'cancellation',reject:'rejected'};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

function find(holds,query){
  const candidates=holds.filter(h=>h.reason==='condition' && h.scope &&
    Object.entries(query).every(([key,value])=>h.scope[key]===value));
  const phase=candidates.length===0?'unmatched':candidates.length===1?'confirm':'select';
  return {phase,reason:'withdrawal',holds,candidates};
}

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
      // Text only narrows a list. The original holds stay in the journal
      // until a current ticket explicitly selects an entire matching turn.
      if (result.reason==='withdrawal' && result.query){
        return find(remaining,result.query);
      }
      if (result.reason==='action'){
        const pending={...turn,reason:'action'};
        return {phase:'action',turn,actions:result.actions,holds:[...remaining,pending]};
      }
      const dismissed=result.retention==='turn' && ['question','report','cancellation'].includes(result.reason);
      if (!dismissed){
        const hold={...turn,reason:result.reason};
        if (result.scope) hold.scope=result.scope;
        if (result.revisit) hold.revisit=result.revisit;
        remaining.push(hold);
      }
      return {phase:dismissed && !remaining.length?'dismissed':'blocked',reason:result.reason,holds:remaining};
    }
    if (remaining.length) return {phase:'blocked',reason:remaining[0].reason,holds:remaining};
    return {phase:'clarify',turn,point:result,holds:[]};
  }
  // Existing session choices have narrower meanings in this phase.
  // The last hold is the question itself. An answer never clears a prior hold.
  if (phase==='action'){
    if (type==='pause') return {phase:'blocked',reason:'unresolved',holds};
    if (!previous.actions.includes(type)) return;
    const remaining=holds.slice(0,-1);
    if (type==='condition') return find(remaining,{});
    if (type==='cancel') return {phase:remaining.length?'blocked':'dismissed',reason:'cancellation',holds:remaining};
    return;
  }
  if (type==='cancel' && previous.candidates){
    return {phase:holds.length?'blocked':'dismissed',reason:'cancellation',holds};
  }
  // The session already binds the ticket to the trip snapshot. Commit both
  // named records in a single event, or neither. No lookup by display order.
  if (type==='withdraw' && event.target?.operation==='revisit'){
    const {source,action,target,revision}=event.target;
    if (phase!=='blocked' || revision!==event.revision-1) return;
    const original=holds.find(h=>same(h,source));
    if (!original?.revisit?.includes(action)) return;
    const remove=[original];
    if (action==='condition'){
      const item=holds.find(h=>same(h,target));
      if (!item?.scope || item.reason!=='condition' || item.revision>=original.revision) return;
      remove.push(item);
    } else if (action!=='cancel' || target!==undefined) return;
    const left=holds.filter(h=>!remove.includes(h));
    return left.length?{phase:'blocked',reason:left[0].reason,holds:left}:
      {phase:'dismissed',reason:'resolved',holds:[]};
  }
  if (type==='withdraw' && phase!=='processing'){
    if (previous.candidates && !previous.candidates.some(h=>same(h,event.target))) return;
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
