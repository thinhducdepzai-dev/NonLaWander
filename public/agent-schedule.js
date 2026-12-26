import { openingHours, walkMinutes } from './planner.js';
import { isExploreCatalog, preferredExploreIds } from './explore-retrieval.js';
import { areas, experiences, searchLibraryPlaces, vibes } from './data.js';
import { calendarBudget, calendarCommand, calendarCosts, calendarOf, dateOf, dayOf, dayStart, momentLabel, placeCategory,
  timeOf, wallMinute } from './calendar.js';
import { costImpact, legImpact, placeCandidate } from './calendar-options.js';
import { matchesTopic, topicEvidenceFor, topicKey } from './library-topics.js';
import { wardPreference, wards } from './wards.js';

const fold = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const groupMatch = {
  cafe: (place) => placeCategory(place) === 'cafe' || matchesTopic(place.name, 'cà phê') ||
    place.topicEvidence?.some(({ kind, label }) => kind === 'topic' && matchesTopic(label, 'cà phê')),
  food: (place) => placeCategory(place) === 'food' || place.vibes.includes('food'),
  activity: (place) => ['sight', 'fun'].includes(placeCategory(place)) || place.vibes.includes('culture'),
};

export function eggCoffeeClass(text) {
  return /\b(?:lop|workshop|hoc)\b.*\bpha(?: che)? ca phe trung\b/u.test(topicKey(text));
}

export function agentCriteria(text, catalog, custom = false) {
  const words = topicKey(text);
  const named = catalog.filter(({ name }) => matchesTopic(words, name));
  const addresses = named.filter(({ address }) => address && matchesTopic(words, address));
  const exact = addresses.length ? addresses : named;
  const groups = [];
  if (/\bca phe\b/u.test(words)) groups.push('cafe');
  if (/\b(an gi|di an|bua chinh|an nhe|quan an|an (?:trua|toi|sang|ngon)|bua (?:trua|toi|sang))\b/u.test(words)) groups.push('food');
  if (/\b(hoat dong|tham quan|van hoa|giai tri)\b/u.test(words)) groups.push('activity');
  if (isExploreCatalog(catalog)) {
    // Day and clock are checked separately by agentDate and agentWindow.
    const query = fold(text).replace(dateHint, ' ').replace(weekdayHint, ' ')
      .replace(/\b(?:buoi|vao) (?:sang|chieu|toi)\b/gu, ' ')
      .replace(new RegExp(`\\b(?:luc |tu |den )?${clock}\\b`, 'gu'), ' ')
      .replace(/^(?:xep|lap lich|len lich)\b/u, '').trim();
    const matches = topicKey(query) && !eggCoffeeClass(text) ? searchLibraryPlaces(query, '', catalog) : [];
    const placeIds = new Set(matches.map(place => place.id));
    return { exactIds: exact.filter(p => placeIds.has(p.id)).map(p => p.id), groups, vibeIds: [],
      placeIds, strict: true, hasCriteria: Boolean(query), exploreMatches: matches, query };
  }
  const specific = [...words.matchAll(/\b(lau|nuong|bun cha|ca phe trung)\b/gu)].map(([term]) => term);
  const ideas = experiences.filter(({ name }) => matchesTopic(words, name) &&
    !(specific.includes('ca phe trung') && topicKey(name) === 'uong ca phe'));
  const vibeIds = vibes.filter(({ label }) => matchesTopic(words, label)).map(({ id }) => id);
  const specificVibe = /\b(?:yen tinh de doc sach|ngam pho buoi toi)\b/u.test(words);
  const sourced = catalog.filter((place) => topicEvidenceFor(place, words).length);
  const placeIds = new Set(sourced.map(({ id }) => id));
  for (const query of [...ideas.map(({ name }) => name), ...specific, ...(custom ? [text] : [])]) {
    for (const { id } of searchLibraryPlaces(query, '', catalog)) placeIds.add(id);
  }
  const strict = Boolean(ideas.length || specific.length || specificVibe || sourced.length ||
    custom && !vibeIds.length && !groups.length);
  const exactIds = exact.map(({ id }) => id);
  return { exactIds, groups, vibeIds, placeIds, strict,
    hasCriteria: Boolean(exactIds.length || strict || groups.length || vibeIds.length) };
}

function mainDishEvidence(place) {
  return (place.topicEvidence ?? []).filter(({ kind, label }) =>
    kind === 'topic' && /\b(?:lau|nuong|pho|bun|com)\b/u.test(topicKey(label)));
}

function mealKind(place) {
  if (topicKey(place.category) === 'an nhe') return 'snack';
  const knownMeal = experiences.some(({ id, placeIds }) => ['pho', 'bun-cha'].includes(id) && placeIds.includes(place.id));
  if (knownMeal || topicKey(place.category) === 'bua chinh' || mainDishEvidence(place).length) return 'main';
  return null;
}

export function agentSearch({ text, custom }, catalog, trip, selectedId) {
  const filter = agentCriteria(text, catalog, custom);
  const requestedWards = wards.filter(({ name }) => matchesTopic(text, name)).map(({ id }) => id);
  const geography = wardPreference(requestedWards.length ? requestedWards : trip.wardIds);
  const requestedAreas = areas.filter(({ label }) => matchesTopic(text, label)).map(({ id }) => id);
  const matches = (place) => filter.placeIds.has(place.id) || (!filter.strict &&
    (filter.groups.some((group) => groupMatch[group](place)) || filter.vibeIds.some((id) => place.vibes.includes(id))));
  const words = topicKey(text);
  const cafe = filter.groups.includes('cafe');
  const photo = cafe && matchesTopic(words, 'chụp ảnh');
  const meal = /\b(?:an gi|di an|bua chinh|an nhe)\b/u.test(words);
  const kind = meal && (matchesTopic(words, 'ăn nhẹ') ? 'snack' : matchesTopic(words, 'bữa chính') ? 'main' : null);
  let candidates = filter.exploreMatches ?? catalog.filter((place) => filter.exactIds.includes(place.id) || matches(place));
  if (!filter.exploreMatches && (cafe || meal)) {
    const specific = filter.exactIds.length || (cafe && filter.strict && !photo) || /\b(?:ca phe trung|lau|nuong|bun cha|pho)\b/u.test(words);
    candidates = (specific ? candidates : catalog).filter((place) =>
      cafe ? groupMatch.cafe(place) : mealKind(place) && (!kind || mealKind(place) === kind));
  }
  const photoEvidence = (place) => topicEvidenceFor(place, text, 'vibe').filter(({ label }) => matchesTopic(label, 'chụp ảnh'));
  const verified = photo ? candidates.filter((place) => photoEvidence(place).length) : [];
  if (!filter.exploreMatches && verified.length) candidates = verified;
  const needsMeal = meal && !kind && !filter.exactIds.length && !/\b(?:lau|nuong|pho|bun cha)\b/u.test(words) &&
    new Set(candidates.map(mealKind)).size > 1;
  const score = (place) => geography.score(place) + 2 * Number(requestedAreas.includes(place.area)) +
    2 * Number(filter.placeIds.has(place.id));
  const preferred = filter.exploreMatches ? preferredExploreIds(filter.query, candidates, catalog) : new Set();
  candidates.sort((a, b) => Number(preferred.has(b.id)) - Number(preferred.has(a.id)) ||
    Number(filter.exactIds.includes(b.id)) - Number(filter.exactIds.includes(a.id)) || score(b) - score(a));
  const workshop = eggCoffeeClass(text);
  const classFacts = (place) => place.topicEvidence?.filter((fact) => fact.kind === 'topic' &&
    eggCoffeeClass(fact.label) && place.sources?.some(({ url }) => url === fact.sourceUrl)) ?? [];
  if (!filter.exploreMatches && workshop) candidates = catalog.filter((place) => classFacts(place).length &&
    (!filter.exactIds.length || filter.exactIds.includes(place.id)));
  const shortlisted = candidates.slice(0, 8);
  const selected = selectedId && candidates.find(({ id }) => id === selectedId);
  if (selected && !shortlisted.includes(selected)) shortlisted.push(selected);
  const rows = shortlisted.map((place) => {
    const facts = workshop ? classFacts(place) : topicEvidenceFor(place, text);
    const supporting = meal ? mainDishEvidence(place) : null;
    return placeCandidate(place, geography, facts.length ? facts : supporting ?? []);
  });
  return { rows, preferred, workshop, exactIds: filter.exactIds, needsMeal, cafe, photo, photoUnknown: photo && !verified.length, meal };
}

export function splitAgentStages(message) {
  return message.split(/\s*(?:→|->)\s*|\s+(?:rồi|sau đó|tiếp theo)\s+|,\s*(?=(?:từ|tu|lúc|luc)\s+\d{1,2}(?:h|:))/iu)
    .map((part) => part.trim().replace(/,$/u, '')).filter(Boolean);
}

const clock = '(\\d{1,2})(?::([0-5]\\d)|h([0-5]\\d)?| +gio)';
const toMinute = (h, m) => Number(h) <= 23 || h === '24' && Number(m ?? 0) === 0 ? Number(h) * 60 + Number(m ?? 0) : NaN;
const pickupClock = new RegExp(`^\\s*${clock}\\s+(?:(?:toi|minh) )?phai (?:qua )?don ban\\b`, 'u');
const dinnerClock = new RegExp(`\\bgiu (?:bua toi|gio an toi)(?: luc)?\\s+${clock}\\b`, 'u');

export function pickupRequest(message) {
  const normalized = fold(message);
  const pickup = pickupClock.exec(normalized);
  const dinner = dinnerClock.exec(normalized);
  if (!pickup || !dinner) return null;
  const minutes = ([, hour, colon, h]) => toMinute(hour, colon ?? h);
  const start = minutes(pickup);
  const dinnerStart = minutes(dinner);
  return Number.isFinite(start) && Number.isFinite(dinnerStart) ? { start, dinnerStart } : null;
}
const dateHint = /\b(?:(\d{4}-\d{2}-\d{2})|(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?)\b/u;
const weekdayHint = /\b(chu nhat|thu (?:hai|ba|tu|nam|sau|bay|[2-7]))\b/u;
const weekdays = ['chu nhat', 'hai', 'ba', 'tu', 'nam', 'sau', 'bay'];

export function hasAgentDate(text) {
  const normalized = fold(text);
  return dateHint.test(normalized) || weekdayHint.test(normalized);
}

export function agentDate(text, calendar) {
  const normalized = fold(text);
  const [, iso, day, month, explicitYear] = dateHint.exec(normalized) ?? [];
  const namedDay = weekdayHint.exec(normalized)?.[1].replace('thu ', '');
  const weekday = /^[2-7]$/u.test(namedDay) ? Number(namedDay) - 1 : weekdays.indexOf(namedDay);
  const first = dayStart(calendar.start);
  const last = dayStart(calendar.end - 1);
  const weekdayOf = (minute) => ((dayOf(minute) + 4) % 7 + 7) % 7;
  const fits = (minute) => minute >= first && minute <= last && (weekday < 0 || weekdayOf(minute) === weekday);
  const readDate = (year) => wallMinute(iso ?? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`, '00:00');
  if (iso || explicitYear) {
    const minute = readDate(explicitYear);
    return fits(minute) ? minute : null;
  }
  if (!day) {
    if (weekday < 0) return first === last ? first : null;
    const match = first + ((weekday - weekdayOf(first) + 7) % 7) * 1440;
    return match <= last && match + 7 * 1440 > last ? match : null;
  }
  const year = Number(dateOf(first).slice(0, 4));
  const finalYear = Number(dateOf(last).slice(0, 4));
  const matches = [];
  for (let index = year; index <= finalYear && matches.length < 2; index++) {
    const minute = readDate(index);
    if (fits(minute)) matches.push(minute);
  }
  return matches.length === 1 ? matches[0] : null;
}

export function agentWindow(text, day, calendar) {
  const normalized = fold(text);
  const hours = Math.min(day + 1440, calendar.end);
  const span = new RegExp(`\\b(\\d{1,2})(?::([0-5]\\d)|h([0-5]\\d)?)?\\s*(?:[-–—]|den)\\s*${clock}\\b`, 'u').exec(normalized);
  if (span) {
    const from = toMinute(span[1], span[2] ?? span[3]);
    const to = toMinute(span[4], span[5] ?? span[6]);
    if (/\bbat dau (?:trong(?: khoang)?|tu) *$/u.test(normalized.slice(0, span.index))) {
      return { start: day + from, end: hours, latestStart: day + to, exact: false, range: true };
    }
    return { start: day + from, end: day + to, exact: false, range: true };
  }
  const time = new RegExp(`\\b${clock}\\b`, 'u').exec(normalized);
  if (time) {
    const start = day + toMinute(time[1], time[2] ?? time[3]);
    const prefix = normalized.slice(0, time.index);
    if (/\btruoc *$/u.test(prefix)) return { start: Math.max(day, calendar.start), end: Math.min(hours, start), exact: false, range: true };
    return { start, end: hours, exact: !/\b(?:tu|sau|khoang|tam) *$/u.test(prefix),
      flexible: /\b(?:khoang|tam) *$/u.test(prefix) };
  }
  const period = /\b(?:buoi|vao) (sang|chieu|toi)\b/u.exec(normalized)?.[1];
  const range = { sang: [6, 12], chieu: [12, 18], toi: [18, 24] }[period] ?? [0, 24];
  return { start: Math.max(day + range[0] * 60, calendar.start), end: Math.min(day + range[1] * 60, hours) };
}

const mealStage = /\b(?:bua (?:sang|trua|toi|chinh)|an (?:sang|trua|toi|gi|lau|nuong|nhe)|di an|quan an|lau|nuong|pho|bun cha)\b/u;
const tripBudgetScope = /\b(?:ca chuyen|toan chuyen|tong)\b/u;
const dinnerBudgetScope = /\b(?:bua toi|an toi)\b/u;

export function budgetScopeAnswer(message) {
  const text = topicKey(message);
  return tripBudgetScope.test(text) ? 'trip' : dinnerBudgetScope.test(text) ? 'meal' : null;
}

export function readAgentBudgets(stages, prior, reply, activeStage) {
  const budgets = structuredClone(prior ?? { meals: {} });
  const mealStages = stages.flatMap((stage, index) => mealStage.test(topicKey(stage)) ? [index] : []);
  const dinner = stages.findLastIndex((stage) => dinnerBudgetScope.test(topicKey(stage)));
  const defaultMeal = dinner >= 0 ? dinner : mealStages.at(-1);
  const texts = reply === undefined ? stages.map((text, stage) => ({ text, stage })) : [{ text: reply, stage: activeStage }];
  const money = /\b(?:(quanh|khoang|tam|toi da|duoi)\s+)?(\d+)\s*k?\s*(?:[-–—]\s*(\d+)\s*)?(k|nghin|ngan|dong|d)(?=\s|[/,.;!?)·]|$)/gu;
  const amount = (n, unit) => Number(n) * (['dong', 'd'].includes(unit) ? 1 : 1000);
  for (const { text, stage } of texts) {
    const clauses = fold(text).split(/[,;·]|\s+va\s+(?=(?:tong|ngan sach|bua (?:sang|trua|toi))\b)/u);
    for (const [index, clause] of clauses.entries()) {
      for (const [, qualifier, first, last, unit] of clause.matchAll(money)) {
        const low = amount(first, unit);
        const high = last ? amount(last, unit) : low;
        if (!Number.isSafeInteger(low) || !Number.isSafeInteger(high) || low > high) continue;
        const soft = !last && ['quanh', 'khoang', 'tam'].includes(qualifier);
        const limit = soft ? { min: Math.ceil(low * 85 / 100), max: Math.floor(low * 115 / 100), cap: null }
          : { min: last ? low : 0, max: high, cap: high };
        const scope = budgetScopeAnswer(clause);
        const meal = scope === 'meal' ? defaultMeal ?? stage : mealStages.includes(stage) ? stage : undefined;
        const detachedBudget = (reply !== undefined || index > 0) && /^\s*(?:ngan sach|muc chi)\b/u.test(clause) &&
          !mealStage.test(clause);
        if (scope === 'trip') budgets.trip = limit;
        else if (meal !== undefined && !detachedBudget) budgets.meals[meal] = limit;
        else if (stages.length > 1 && defaultMeal !== undefined) budgets.pending = { stage: defaultMeal, limit };
        else budgets.trip = limit;
      }
    }
  }
  return budgets;
}

export function mealBudgetLabel(limit) {
  if (!limit) return '';
  const number = (amount) => amount.toLocaleString('vi-VN');
  const range = `${number(limit.min)}–${number(limit.max)} ₫/người`;
  if (limit.cap === null) return `Mức ưu tiên cho bữa này: ${range}.`;
  if (limit.min) return `Ngân sách bữa này: ${range}.`;
  return `Ngân sách bữa này tối đa ${number(limit.cap)} ₫/người.`;
}

export function agentBudget(request, trip, stage) {
  const limits = request.budgets ?? readAgentBudgets(splitAgentStages(request.budgetText ?? request.stages.join(' ')));
  const configured = calendarBudget(trip.draft);
  const cap = limits.trip?.cap ?? null;
  const budget = configured === null ? cap : cap === null ? configured : Math.min(configured, cap);
  return { budget, tripLimit: limits.trip, mealLimit: limits.meals[stage] };
}

export function draftContext(trip) {
  const calendar = calendarOf(trip.draft);
  return JSON.stringify([calendar, calendarBudget(trip.draft), trip.draft.participants ?? 1, trip.draft.form.transport,
    trip.wardIds, trip.planning?.answers, trip.savedExperienceIds]);
}

export function agentVisitImpact(visit, trip, place) {
  const { event, opening, afterLegs } = visit;
  return JSON.stringify([event.title, event.placeId, event.start, event.end, opening, place.address, place.cost ?? null,
    trip.draft.participants ?? 1, afterLegs.map(({ from, to, minutes, explicit, unknown }) =>
      [from.placeId, from.end, to.placeId, to.start, minutes, explicit?.id, unknown?.id])]);
}

export function agentEvidence(candidate) {
  return candidate.topicEvidence?.map(({ kind, label, sourceUrl, basis, quote }) =>
    JSON.stringify([kind, label, sourceUrl, basis, quote])).sort() ?? [];
}

function startsFor(calendar, window) {
  if (window.exact) return [window.start];
  if (window.flexible || window.range) return Array.from({ length: 11 }, (_, i) => window.start + i);
  const gaps = [window.start, ...calendar.events.filter(({ end }) => end >= window.start && end < window.end)
    .map(({ end }) => end).slice(0, 8)];
  return [...new Set(gaps.flatMap((start) => [start, start + 5, start + 10]))].sort((a, b) => a - b);
}

function unknownLeg(calendar, visit, legs) {
  const relevant = legs.filter(({ from, to }) => from.id === visit.id || to.id === visit.id);
  const tight = relevant.find(({ from, to, minutes, explicit, unknown }) =>
    !explicit && (minutes === null || unknown) && to.start - from.end <= 30);
  if (tight) return { scheduleReason: 'schedule-unknown-travel',
    reason: `Chưa xác định thời gian đi từ “${tight.from.title}” đến “${tight.to.title}”.` };
  const anchor = calendar.events.find((event) => event.fixed && !event.placeId &&
    ((event.start >= visit.end && event.start - visit.end <= 30) || (visit.start >= event.end && visit.start - event.end <= 30)));
  return anchor ? { scheduleReason: 'schedule-unknown-travel',
    reason: `Chưa tính được chặng đi với “${anchor.title}”.`, anchorId: anchor.id } : null;
}

export function agentTry({ calendar, catalog, criteria, window, candidates, pick, budget, mealCap = null, mealBudget = false, allowUnknownPrice,
  repair = true }) {
  const inspect = (id, start, maxEnd = window.end, revised = false) => {
    const place = catalog[id];
    if (!place) return { scheduleReason: 'schedule-place-missing', reason: 'Địa điểm này không còn trong Library.' };
    if (!revised && start > (window.latestStart ?? Infinity)) {
      return { scheduleReason: 'schedule-range', reason: 'Giờ bắt đầu nằm ngoài khoảng đã nêu.' };
    }
    if (mealCap !== null && place.cost > mealCap) {
      return { scheduleReason: 'schedule-budget',
        reason: `${place.name} có giá ${place.cost.toLocaleString('vi-VN')} ₫/người, vượt ngân sách bữa này ${mealCap.toLocaleString('vi-VN')} ₫/người.` };
    }
    if (start + place.duration > maxEnd) {
      return { scheduleReason: 'schedule-duration', reason: `${place.name} cần khoảng ${place.duration} phút và không vừa khung đã nêu.` };
    }
    const event = { category: placeCategory(place), title: place.name, placeId: id, start, end: start + place.duration };
    const result = calendarCommand(calendar, { type: 'create', event }, budget, catalog);
    if (result.error) return { scheduleReason: 'schedule-command', reason: result.error };
    const issue = result.issues?.[0];
    if (issue) return { scheduleReason: `schedule-${issue.code}`, reason: issue.message };
    if (budget !== null && result.costs.total > budget) {
      return { scheduleReason: 'schedule-budget', reason: 'Chi phí đã biết của lịch vượt ngân sách.' };
    }
    if (place.explore && result.opening) {
      return { scheduleReason: 'schedule-opening', reason: result.opening };
    }
    const missingLeg = unknownLeg(calendar, result.event, result.afterLegs);
    if (missingLeg) return missingLeg;
    if ((budget !== null || mealBudget || mealCap !== null) && place.cost == null && !allowUnknownPrice) {
      return { scheduleReason: 'schedule-unknown-price',
        reason: `${place.name} chưa có giá. Bạn chấp nhận giá chưa rõ hay muốn chọn nơi có giá?`, price: { id, start } };
    }
    return { id, start, result, candidate: candidates.find((row) => row.id === id) };
  };
  const ids = pick ? [pick.id] : criteria.exactIds.length ? criteria.exactIds : candidates.map(({ id }) => id);
  const starts = startsFor(calendar, window);
  const tries = ids.flatMap((id) => {
    const place = catalog[id];
    let attempts = starts;
    // For an unconstrained visit the next usable gap may start at opening
    // time or after the walk. Every proposed start still passes inspect().
    if (place?.explore && !window.exact && !window.range && !window.flexible && !Number.isFinite(pick?.start)) {
      const date = dateOf(window.start);
      const extra = openingHours(place,date).slice(0,8).map(h => wallMinute(date,h.start));
      const prior = calendar.events.filter(e => e.end >= window.start && e.end < window.end && catalog[e.placeId])
        .sort((a,b)=>a.end-b.end).slice(0,8);
      for (const event of prior) {
        const walk = walkMinutes(catalog[event.placeId],place);
        if (walk != null) extra.push(event.end + walk);
      }
      attempts = [...new Set([...starts, ...extra.filter(t => t >= window.start && t < window.end)])].sort((a,b)=>a-b);
    }
    let first;
    for (const start of Number.isFinite(pick?.start) ? [pick.start] : attempts) {
      const outcome = inspect(id, start, pick?.revised ? Math.min(calendar.end, dayStart(start) + 1440) : window.end, pick?.revised);
      if (outcome.result) return [outcome];
      first ??= outcome;
    }
    return [first];
  }).filter(Boolean);
  const valid = tries.filter(({ result }) => result);
  if (valid.length) return { valid };
  const first = tries[0];
  if (!first || !ids.length) return { reason: 'Library chưa có địa điểm phù hợp với phần này.' };
  if (!repair || first.price || first.anchorId) return first;
  const alternatives = [];
  if (Number.isFinite(window.start)) {
    const original = ids[0];
    for (const { id } of candidates.filter(({ id }) => id !== original)) {
      const option = inspect(id, window.start);
      if (option.result) { alternatives.push(option); break; }
    }
    if (catalog[original]) {
      const limit = Math.min(calendar.end, dayStart(window.start) + 1440);
      const later = startsFor(calendar, { start: window.start + 5, end: limit }).flatMap((start) => [start, start + 15, start + 30]);
      for (const start of [...new Set(later)].sort((a, b) => a - b)) {
        const option = inspect(original, start, limit, true);
        if (option.result) { alternatives.push(option); break; }
      }
    }
  }
  return { ...first, alternatives };
}

export function describeAgentRoute(initial, current, additions, catalog, trip, budget) {
  const people = trip.draft.participants ?? 1;
  const lines = additions.map(({ event, opening }) => {
    const end = dayOf(event.start) === dayOf(event.end) ? timeOf(event.end) : momentLabel(event.end);
    const place = catalog[event.placeId];
    const duplicate = place?.address && Object.values(catalog).some(other =>
      other.id !== place.id && topicKey(other.name) === topicKey(place.name));
    const title = duplicate ? `${event.title} · ${place.address}` : event.title;
    return `${title} · ${momentLabel(event.start)} đến ${end}${opening ? ` (${opening})` : ''}`;
  });
  const costs = calendarCosts(current.events, undefined, catalog);
  const summary = costs.missingCostCount && costs.total === 0
    ? `Chưa thể tính tổng chi phí · ${costs.missingCostCount} lượt chưa có giá.`
    : costImpact(calendarCosts(initial.events, undefined, catalog), costs, people, people, budget);
  return [...lines, summary,
  ...new Set(legImpact([], additions.flatMap(({ afterLegs }) => afterLegs)))].filter(Boolean).join('\n');
}
