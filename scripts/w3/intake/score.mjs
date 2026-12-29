import { isDeepStrictEqual as equal } from 'node:util';
import { grade as round3 } from '../round3/score.mjs';
import { dateOf, minuteInDay } from '../../../public/calendar.js';
export { report } from '../holdout/score.mjs';

// Intake is a preview. Unknown scope requires a question, preserved slots
// and a disabled handoff, followed by explicit resolution on a later turn.
export function grade(label,trip,reply,places,previous) {
  if (!trip.intake) return round3(label,trip,reply,places,previous);
  const {state,ready}=trip.intake;
  const pending=label.pending!==undefined;
  const money=pending ? state.pendingBudget : state.budget;
  const checks={
    intent:pending ? !ready && reply.text.includes('?') : ready===true,
    policy:!trip.conversation?.proposal && !trip.draft.calendar &&
      (pending ? !state.budget : !state.pendingBudget),
  };
  if (label.people) checks.people=state.people===label.people;
  if (label.date) checks.date=Number.isInteger(state.start) && dateOf(state.start)===label.date &&
    Number.isInteger(state.end) && dateOf(state.end)===label.date;
  if (label.starts) checks.starts=equal(state.starts,label.starts);
  if (label.end) checks.end=minuteInDay(state.end)===label.end;
  if (label.goal) checks.goal=!!state.goals?.some(([id])=>id===label.goal);
  if (pending || label.money) checks.money=money?.amount===(label.pending ?? label.money) &&
    money.unit===(label.unit ?? 'group') && !!money.daily===!!label.daily;
  return {checks,cards:[]};
}
