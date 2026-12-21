import { draftContext } from './agent-schedule.js';
import { placeDecision } from './library-topics.js';
import { placeById } from './data.js';

export const executionMode = trip => trip?.agentMode === 'auto' ? 'auto' : 'ask';

// Capture at dispatch, not when the model returns. Undo ID also detects edits
// followed by a return to a visually identical calendar.
export function executionSnapshot(trip, id) {
  return { id, tripId: trip.id, mode: executionMode(trip), epoch: trip.agentModeRevision ?? 0,
    version: draftContext(trip), undo: trip.draft.calendarUndoId ?? null };
}

export function stillCurrent(trip, snapshot) {
  return Boolean(trip && snapshot?.id && JSON.stringify(executionSnapshot(trip, snapshot.id)) === JSON.stringify(snapshot));
}

export function sourceSnapshot(calendar, command) {
  const ids = new Set([...calendar.events.map(event => event.placeId), command?.event?.placeId, command?.placeId]);
  return [...ids].filter(Boolean).map(id => [id, placeDecision(placeById[id])]);
}

// The UI supplies the user action separately from all model output. Recheck
// inside the storage lock after any asynchronous catalog reads.
export function canExecute(trip, permission, operation) {
  const snapshot = permission?.snapshot;
  if (!stillCurrent(trip, snapshot) || !permission.active?.()) return false;
  const proposal = trip.conversation?.proposal;
  if (permission.confirmed) {
    return proposal?.snapshot?.id === snapshot.id && !proposal.blocked &&
      JSON.stringify(proposal.snapshot) === JSON.stringify(snapshot) &&
      JSON.stringify(proposal.operation) === JSON.stringify(operation);
  }
  if (snapshot.mode !== 'auto' || permission.direct !== true) return false;
  if (operation.plan) return operation.plan.steps.length === 1;
  return operation.undoId != null || ['move','edit','remove','create','attach','add-session'].includes(operation.command?.type);
}

export function executionIssue(result) {
  if (result.error) return result.error;
  if (result.issues?.length) return result.issues.map(issue => issue.message).join(' ');
  if (result.event?.placeId && !result.event.sessionId && !result.event.workshop && result.opening) return result.opening;
  if (result.budget != null && result.costs?.missingCostCount) return 'Chưa đủ giá để kiểm tra ngân sách chuyến.';
  if (result.afterLegs?.some(leg => !leg.explicit && (leg.unknown || leg.minutes == null))) return 'Chưa xác định thời gian di chuyển.';
  return '';
}
