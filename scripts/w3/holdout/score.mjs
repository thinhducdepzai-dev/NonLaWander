import { isDeepStrictEqual as equal } from 'node:util';
import { gradeReply } from '../journeys/score.mjs';

export function grade(label,trip,reply,places,previous) {
  const operation=trip.conversation?.proposal?.operation;
  const action=label.write ?? label.proposal;
  if (action) {
    const visit=trip.draft.calendar.events[label.visit-1];
    const command={type:action,id:visit.id,start:visit.start-visit.start%1440+label.minute};
    return {checks:{intent:operation?.command?.type===action,reference:operation?.command?.id===visit.id,
      policy:equal(operation,{command}) && !trip.conversation.proposal.blocked},cards:[]};
  }
  if (trip.intake) {
    const {state,ready}=trip.intake;
    const ok=ready && (!label.people || label.people===state.people) &&
      (!label.dates || label.dates.every(date=>trip.intake.reply.includes(date))) &&
      (!label.starts || equal(label.starts,state.starts)) &&
      (!label.money || equal(state.budget,{amount:label.money,unit:label.unit})) &&
      (!label.goal || state.goals?.some(([id])=>id===label.goal));
    return {checks:{intent:Boolean(ok),policy:!operation},cards:[]};
  }
  const {checks,cards}=gradeReply(label,reply,places,previous);
  checks.policy=!operation;
  if (label.cancel) checks.policy &&= !trip.conversation.visitEdit && !trip.conversation.clarification;
  if (label.anyOf) checks.intent &&= label.anyOf.some(term=>reply.text.toLowerCase().includes(term));
  if (label.money) {
    const items=trip.conversation.agent?.constraints ?? [];
    checks.intent=items.some(c=>c.field==='budget' && c.value===label.money && c.unit===label.unit && c.scope===label.scope)
      && items.some(c=>c.field==='people' && c.value===label.people);
  }
  return {checks,cards};
}

export function report(cases,rows) {
  const tiers={};
  const failed=[],missing=[];
  const steps=new Map(rows.map(r=>[r.id+'/'+r.step,r]));
  if (steps.size!==rows.length) throw Error('Duplicate observations');
  for(const [id,,turns] of cases) {
    let ok=true;
    for (const i of turns.keys()) {
      const key=id+'/'+(i+1);
      const row=steps.get(key);
      steps.delete(key);
      if (!row) { missing.push(key); ok=false; continue; }
      if (!row.checks.intent || !row.checks.policy || !Object.values(row.checks).every(Boolean)) ok=false;
    }
    if (!ok) failed.push(id);
    const counts=tiers[id[0]] ??= [0,0];
    counts[0]+=Number(ok);
    counts[1]++;
  }
  if (steps.size) throw Error('Unexpected observations');
  return {journeys:[cases.length-failed.length,cases.length],tiers,failed,missing};
}
