// Compact references only. Calendar, agent and receipts own executable data.
import { topicKey, matchesTopic } from './library-topics.js';
import { ordinalReferences, visitPosition } from './chat-routing.js';

const fields = new Set(['dish','activity','vibe','area','date','time','duration','transport',
  'people','budget','rejected','keep']);
const list = value => Array.isArray(value) ? value : [];
const memoryOf = (tripId, chat) => chat?.memory?.version === 1 && chat.memory.tripId === tripId
  ? chat.memory : { version: 1, tripId, revision: 0 };
const scoped = (tripId, chat) => chat?.agent?.tripId === tripId ? chat.agent : null;

// A request owns its constraints. A stage patch cannot invalidate a sibling stage.
export function reviseCriteria(agent, changes) {
  const next = structuredClone(agent);
  for (const { field, value, stage = null, strength = 'required', unit } of changes) {
    if (!fields.has(field) || !['required','preferred'].includes(strength) ||
        stage !== null && (!Number.isInteger(stage) || !next.stages?.[stage])) throw new TypeError('Invalid constraint');
    if (field === 'budget' && !['group','person'].includes(unit)) throw new TypeError('Budget unit required');
    const others = list(next.constraints).filter(c => c.stage !== stage || c.field !== field || c.unit !== unit);
    if (value != null) {
      if (!(typeof value === 'string' && value.length <= 160 || Number.isFinite(value))) throw new TypeError('Invalid value');
      others.push({ field, value, stage, strength, unit });
    }
    next.constraints = others;
    if (stage !== null && strength === 'required' && field !== 'keep' &&
        (field !== 'rejected' || next.picks?.[stage]?.id === value)) {
      if (next.picks) next.picks[stage] = null;
      if (next.criteriaByStage) delete next.criteriaByStage[stage];
      delete next.focusId;
      delete next.evidenceRef;
      delete next.preview;
      delete next.adviceOptions;
      if (next.awaiting?.stage === stage) next.awaiting = null;
    }
  }
  return next;
}

export function remember(trip, chat, change) {
  if (!chat) return chat;
  const old = memoryOf(trip.id, trip.conversation);
  const agent = scoped(trip.id, chat);
  const prev = scoped(trip.id, trip.conversation);
  const same = agent && prev && agent.requestId && agent.requestId === prev.requestId;
  const memory = { version: 1, tripId: trip.id, revision: Number.isSafeInteger(old.revision) ? old.revision + 1 : 1 };
  if (change?.type === 'create' || change?.type === 'apply' && change.addedCount === 1) {
    memory.lastAddedId = change.visitId;
  } else if (old.lastAddedId && !['undo','apply'].includes(change?.type) &&
      !(change?.type === 'remove' && old.lastAddedId === change.visitId)) {
    memory.lastAddedId = old.lastAddedId;
  }
  if (old.lastChange) memory.lastChange = old.lastChange;
  if (change) memory.lastChange = change;
  if (same && old.order && (agent.running || agent.focusId || agent.pendingInquiry || agent.adviceOptions || agent.awaiting?.options)) {
    memory.order = old.order;
  }
  const choices = agent?.awaiting?.options ?? agent?.adviceOptions ?? agent?.referenceOptions ?? agent?.classPlaces;
  if (choices?.length && !agent.running && !agent.pendingInquiry &&
      (!memory.order || !agent.focusId && (choices.length !== old.order.ids.length ||
        choices.some((o,i) => o.id !== old.order.ids[i])))) {
    memory.order = { group: agent.turnId, stage: agent.awaiting?.stage ?? Math.max(0, list(agent.stages).length - 1),
      ids: choices.map(o => o.id).slice(0, 8) };
  }
  if (agent && !agent.running && agent.focusId) {
    const index = memory.order?.ids.indexOf(agent.focusId) ?? -1;
    if (index >= 0) memory.selected = memory.order.group + '/' + index;
  }
  // A previous group is a read-only reference, never an executable proposal.
  if (old.order && (!same || !memory.order)) memory.previous = old.order;
  else if (old.previous) memory.previous = old.previous;
  if (agent && !agent.running && agent.message) {
    const mentioned = list(choices).filter(o => matchesTopic(agent.message, o.name));
    if (new Set(mentioned.map(o => o.id)).size === 2) {
      memory.comparison = { ids: [...new Set(mentioned.map(o => o.id))],
        attribute: topicKey(agent.message).match(/\b(gia|khoang cach|thoi gian|vibe)\b/u)?.[1] };
    } else if (same && old.comparison) memory.comparison = old.comparison;
  } else if (same && old.comparison) memory.comparison = old.comparison;
  return { ...chat, memory };
}

export function conversationState(trip) {
  const raw = trip.conversation ?? {};
  const foreign = (raw.memory?.tripId && raw.memory.tripId !== trip.id) || (raw.agent?.tripId && raw.agent.tripId !== trip.id);
  const chat = foreign ? {} : raw;
  const memory = memoryOf(trip.id, chat);
  const agent = scoped(trip.id, chat);
  const events = list(trip.draft?.calendar?.events);
  const edit = chat.visitEdit;
  const changed = events.find(e => e.id === memory.lastChange?.visitId);
  const placeId = agent ? agent.focusId ?? (agent.autoSave && !agent.running && !agent.awaiting ? changed?.placeId : undefined) ?? (agent.adviceOptions?.length === 1 ? agent.adviceOptions[0].id :
    agent.classPlaces?.length === 1 ? agent.classPlaces[0].id : undefined) : changed?.placeId;
  const visits = events.filter(e => e.placeId && e.placeId === placeId);
  const visitId = agent?.referenceOptions ? undefined : changed && changed.placeId === placeId && (!agent || agent.autoSave) ? changed.id :
    visits.length === 1 ? visits[0].id : undefined;
  const pending = edit?.op ?? agent?.pendingInquiry ?? agent?.awaiting?.type ?? (chat.proposal ? 'proposal' : chat.clarification ? 'question' : null);
  const constraints = [...list(agent?.constraints)];
  const add = (field, value, stage = null, strength = 'required') => {
    if (value != null && !constraints.some(c => c.field === field && c.stage === stage && (c.value === value || !['dish','vibe','activity'].includes(field))))
      constraints.push({ field, value, stage, strength });
  };
  if (!constraints.some(c=>c.field==='people')) add('people', trip.draft?.participants);
  const cap = Number(trip.draft?.form?.budget);
  if (cap > 0 && Number.isSafeInteger(cap)) constraints.push({ field: 'budget', value: cap, unit: 'person', stage: null, strength: 'required' });
  add('transport', agent?.transport ?? trip.draft?.form?.transport);
  for (const id of list(trip.wardIds)) constraints.push({ field: 'area', value: id, stage: null, strength: 'preferred' });
  for (const [i, stage] of list(agent?.stages).entries()) {
    add('goal', stage, i);
    for (const term of list(agent.criteriaByStage?.[i])) add(term.field, term.value, i, term.strength);
    add('date', agent.dates?.[i], i);
    add('time', agent.timeOverride?.stage === i ? agent.timeOverride.text : agent.times?.[i] ?? agent.picks?.[i]?.start, i);
    const pick = agent.picks?.[i];
    if (pick) {
      add('keep', pick.id, i);
      add('duration', Number.isFinite(pick.end - pick.start) ? pick.end - pick.start : null, i);
      for (const c of list(pick.citations)) if (matchesTopic(stage, c.label))
        add(c.kind === 'vibe' ? 'vibe' : 'topic', c.label, i);
    }
  }
  const receipt = Object.entries(trip.agentReceipts ?? {}).find(([, r]) => r?.undoId && r.undoId === trip.draft?.calendarUndoId);
  const scopedEditIds = edit?.ids?.map(key => edit.targetId ? { placeId: key } : { visitId: key });
  return { ...memory, editOptions: scopedEditIds, requestId: agent?.requestId, turnId: agent?.turnId, goal: agent?.budgetText,
    status: agent?.running ? 'processing' : pending ? 'waiting' : 'idle', pending,
    clarification: pending && !agent?.running ? chat.messages?.at(-1)?.text : undefined,
    draftRevision: trip.draft?.calendarUndoId, confirmedOptions: list(agent?.picks).map(p => p?.id ?? null),
    placeId, visitId, anchorId: edit?.anchor?.id ?? agent?.anchor?.id, evidence: agent?.evidenceRef,
    targetVisitId: edit?.targetId, constraints, budgets: agent?.budgets,
    receiptId: receipt?.[0], undoId: trip.draft?.calendarUndoId };
}

const safe = value => typeof value === 'string' &&
  !/(?:sk-[\w-]{8,}|bearer\s|cookie|oauth|secret|token\s*[:=]|api[_ -]?key|authorization|password|(?:access|refresh)[_-]?token)/iu.test(value);
const id = value => safe(value) && /^[a-z0-9:_/-]{1,120}$/iu.test(value) ? value : undefined;
const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
export const contextLimit = 8192;

// A read-only projection for a future parser. Never serialize an agent, tool payload or source verbatim.
export function buildConversationContext(trip, userMessage) {
  if (!safe(userMessage) || bytes(userMessage) > 3000) throw new TypeError('Unsafe or oversized message');
  const state = conversationState(trip);
  const ids = [...new Set([state.placeId, ...state.confirmedOptions, ...list(state.editOptions).map(o => o.placeId), ...list(state.order?.ids), ...list(state.comparison?.ids)].map(id).filter(Boolean))];
  const result = { userMessage, tripContext: { tripId: id(trip.id) },
    conversationContext: { revision: state.revision, status: state.status, requestId: id(state.requestId),
      focus: id(state.placeId), selected: id(state.selected), order: list(state.order?.ids).map(id).slice(0,8),
      fact: id(state.evidence?.kind), evidenceStatus: id(state.evidence?.status),
      comparison: list(state.comparison?.ids).slice(0,2).map(id), attribute: id(state.comparison?.attribute),
      anchor: id(state.anchorId) },
    referencedPlaces: ids.slice(0,8), referencedVisits: [], activeConstraints: [],
    pendingAction: id(state.pending) ?? null, recentTurns: [] };
  const append = (arr, value) => {
    arr.push(value);
    if (bytes(result) > contextLimit) arr.pop();
  };
  // Number before truncating. A gap in this projection must never renumber a visit.
  const visits = list(trip.draft?.calendar?.events);
  const text = topicKey(userMessage);
  const mentions = ordinalReferences(text);
  const ordered = mentions.length ? visits.filter(e => e.placeId)
    .toSorted((a,b) => a.start - b.start) : [];
  const requested = mentions.map(word => ordered[visitPosition(word,ordered.length)-1]).filter(Boolean);
  if (/\b(?:hai|2) (?:diem|luot ghe) cuoi\b/.test(text)) requested.push(...ordered.slice(-2));
  const selected = [...new Set([...requested, ordered.at(-1), ...ordered])].filter(Boolean)
    .slice(0,6).sort((a,b)=>a.start-b.start);
  if (requested.length) result.referencedPlaces = [...new Set([...requested.map(e=>id(e.placeId)).filter(Boolean), ...ids])].slice(0,8);
  for (const e of [...selected, ...visits.filter(e => !selected.includes(e))]) {
    if (result.referencedVisits.length >= 6) break;
    if (!id(e.id) || !id(e.placeId) || !Number.isSafeInteger(e.start)) continue;
    if (selected.includes(e) || ids.includes(e.placeId) || e.id === state.targetVisitId || state.editOptions?.some(o => o.visitId === e.id))
      append(result.referencedVisits, { visitId:e.id, placeId:e.placeId, start:e.start,
        ...(ordered.length > 6 && { ordinal:ordered.indexOf(e)+1 }) });
  }
  for (const {placeId} of result.referencedVisits) {
    if (mentions.length && placeId && !result.referencedPlaces.includes(placeId) && result.referencedPlaces.length < 8)
      append(result.referencedPlaces, placeId);
  }
  for (const c of state.constraints.slice(0,24)) {
    if (Number.isFinite(c.value) || safe(c.value) && c.value.length <= 240)
      append(result.activeConstraints, { field: id(c.field), value: c.value, stage: Number.isInteger(c.stage) ? c.stage : null,
        strength: id(c.strength), unit: id(c.unit), ...(id(c.scope) && {scope:c.scope}) });
  }
  for (const [scope, b] of [['trip',state.budgets?.trip], ...Object.entries(state.budgets?.meals ?? {}).slice(0,8)]) {
    if (Number.isFinite(b?.max)) append(result.activeConstraints, { field: 'budget', unit: 'person', scope: id(scope),
      min: Number.isFinite(b.min) ? b.min : 0, max: b.max, hard: b.cap != null });
  }
  if (state.goal && safe(state.goal) && state.goal.length <= 240 &&
      !result.activeConstraints.some(c => c.value === state.goal)) {
    append(result.activeConstraints, { field: 'goal', value: state.goal, stage: null });
  }
  if (state.requestId && !trip.conversation?.agent?.running) {
    const recent = list(trip.conversation.messages).slice(-16).filter(m =>
      m.author === 'you' && m.requestId === state.requestId && !m.attachmentName).slice(-3);
    for (const { text } of recent.length ? recent : [{ text: trip.conversation.agent.message }]) {
      if (safe(text) && text !== userMessage && text.length <= 300) append(result.recentTurns, text);
    }
  }
  if (bytes(result) > contextLimit) throw new RangeError('Context too large');
  return result;
}
