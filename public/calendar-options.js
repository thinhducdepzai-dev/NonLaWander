import { calendarBudget, calendarCosts, calendarLegs, momentLabel, sessionHasEnd, sessionTiming } from './calendar.js';
import { experiences, vibes } from './data.js';
import { wardById, wardPreference } from './wards.js';
import { topicKey } from './library-topics.js';

const money = new Intl.NumberFormat('vi-VN');
const vnd = (amount) => money.format(amount) + ' ₫';
export const sessionCandidateId = (id) => 'session:' + id;
const topicBasisRank = { offer: 0, description: 0, review: 1, roundup: 2 };

function evidence(place) {
  return [...new Set([
    ...experiences.filter(({ placeIds }) => placeIds.includes(place.id)).map(({ name }) => name),
    ...(place.explore?.features
      ? place.explore.features.filter(f=>f.kind!=='suggestion').map(f=>f.kind==='review'?'Nhận xét · '+f.label:f.label)
      : vibes.filter(({ id }) => place.vibes?.includes(id)).map(({ label }) => label)),
    place.category,
  ].filter(Boolean))].slice(0, 8);
}

export function placeCandidate(place, geography = wardPreference(), matchedTopics = []) {
  const facts = new Map();
  for (const fact of matchedTopics.toSorted((a, b) => topicBasisRank[a.basis] - topicBasisRank[b.basis])) {
    const key = topicKey(fact.label);
    if (!facts.has(key)) facts.set(key, fact);
  }
  const topicEvidence = [...facts.values()].slice(0, 3);
  return { id: place.id, name: place.name, duration: place.duration, price: place.cost ?? null,
    evidence: [...new Set([...topicEvidence.map(({ label }) => label), ...evidence(place)])].slice(0, 8),
    ward: geography.describe(place), ...(topicEvidence.length && { topicEvidence }) };
}

export function sessionCandidate(session, calendar, geography = wardPreference()) {
  const { start, end } = sessionTiming(session);
  if (!sessionHasEnd(session) || start < calendar.start || end > calendar.end) return null;
  return { id: sessionCandidateId(session.id), name: session.name, price: session.price ?? null,
    start, end, evidence: [`Suất ${momentLabel(start)}–${momentLabel(end)}`], ward: geography.describe({ id: session.placeId }) };
}

export function optionContext(trip, calendar, { people = trip.draft.participants ?? 1, budget = calendarBudget(trip.draft),
  wardIds = trip.wardIds, transport = 'walk', catalog } = {}) {
  return { start: calendar.start, end: calendar.end, people, budget, transport, wardIds,
    wards: (wardIds ?? []).map((id) => wardById[id]?.name).filter(Boolean),
    knownCost: calendarCosts(calendar.events, undefined, catalog).total,
    busy: calendar.events.slice(0, 32).map(({ start, end }) => [start, end]) };
}

export function costImpact(before, after, oldPeople, people, budget) {
  const group = (total, count) => vnd(BigInt(total) * BigInt(count));
  const missing = after.missingCostCount ? ` · ${after.missingCostCount} lượt chưa có giá` : '';
  const cap = budget === null ? '' : ` · Ngân sách nhóm ${group(budget, people)}`;
  return `Chi phí đã biết ${vnd(before.total)}/người (${group(before.total, oldPeople)} nhóm) → ${vnd(after.total)}/người (${group(after.total, people)} nhóm, ${people} người)${missing}${cap}.`;
}

export function legImpact(before, after) {
  const summarize = (legs) => legs.map(({ from, to, minutes, explicit, unknown }) =>
    `${from.title} → ${to.title} · ${explicit ? `${explicit.end - explicit.start} phút đã dành`
      : unknown || minutes === null ? 'chưa xác định' : `khoảng ${minutes} phút đi bộ`}`);
  const old = summarize(before);
  const next = summarize(after);
  return [...old.filter((line) => !next.includes(line)).map((line) => `Bỏ chặng ${line}`),
    ...next.filter((line) => !old.includes(line))];
}

export function planningImpact(calendar, result, oldPeople, people, budget) {
  const known = new Map(calendar.events.map((event) => [event.id, event]));
  const changes = result.calendar.events.filter((event) => !known.has(event.id) || known.get(event.id).placeId !== event.placeId);
  return {
    changes,
    times: changes.map((event) => `${event.title} · ${momentLabel(event.start)} → ${momentLabel(event.end)}`),
    cost: costImpact(calendarCosts(calendar.events), calendarCosts(result.calendar.events), oldPeople, people, budget),
    legs: legImpact(calendarLegs(calendar.events), calendarLegs(result.calendar.events)),
  };
}
