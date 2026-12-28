import { usableIntake } from './intake-policy.js';
import { areas, eventSessions, experienceById, experiencePlaces, experiences, isDiscoverablePlace, libraryReadFailed, placeById, libraryPlaces as places, transports, vibes } from './data.js';
import { calendarBudget, calendarCommand, calendarCosts, dayCount, dayMinutes, dayStart, minuteInDay, momentLabel, openingNote, placeCategory, sessionTiming, timeOf } from './calendar.js';
import { sessionsInRange } from './library-events.js';
import { candidateLimit } from './ai-options.js';
import { optionContext, placeCandidate, sessionCandidate, sessionCandidateId } from './calendar-options.js';
import { normalizeWardIds, wardPreference } from './wards.js';
import { topicEvidenceFor, topicKey } from './library-topics.js';

// IDs share the Explore vocabulary. Never use a saved chat label as a catalog fact.
const vibeOptions = new Map(vibes.map(vibe => [vibe.id, vibe]));
for (const place of places) for (const { id, label } of place.explore?.features ?? []) {
  if (!vibeOptions.has(id) && !place.unavailable) vibeOptions.set(id, { id, label });
}

export function intakeVibes(trip) {
  const goals = trip.intake?.state?.goals;
  if (!Array.isArray(goals) || !intakeLimits(trip)) return [];
  return [...new Set(goals.filter(Array.isArray).map(([id]) => id).filter(id => vibeOptions.has(id)))];
}

function matchesVibe(place, id) {
  return place.explore ? place.explore.features.some(f => f.id === id && f.kind !== 'suggestion')
    : place.vibes.includes(id);
}

export const planningQuestions = [
  { key: 'people', title: 'Chuyến đi có bao nhiêu người?', label: 'Số người tham gia', type: 'number', required: true },
  { key: 'vibe', title: 'Bạn thích chuyến đi có vibe nào?', type: 'multiple', options: [...vibeOptions.values()], custom: 'Vibe khác' },
  { key: 'idea', title: 'Bạn muốn thử món ăn hay hoạt động nào?', type: 'multiple',
    options: [...experiences.map(({ id, name }) => ({ id, label: name })), { id: 'event-session', label: 'Xem sự kiện' }],
    custom: 'Món, hoạt động hoặc tên sự kiện' },
  { key: 'area', title: 'Bạn muốn ưu tiên phường nào?', type: 'wards', options: areas },
  { key: 'budget', title: 'Ngân sách mỗi người là bao nhiêu?', label: 'Ngân sách (₫/người)', type: 'number' },
  { key: 'transport', title: 'Bạn muốn di chuyển bằng gì?', type: 'single', options: transports, custom: 'Phương tiện khác' },
  { key: 'places', title: 'Có nơi nào bạn nhất định muốn ghé?', type: 'multiple', options: places.map(({ id, name }) => ({ id, label: name })), custom: 'Địa điểm khác' },
];

const fold = (value) => String(value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim();

function importedChoice(question, legacy) {
  const text = fold(legacy);
  const ids = question.options.filter(({ label }) => text.includes(fold(label))).map(({ id }) => id);
  return { ids: question.type === 'single' ? ids.slice(0, 1) : ids, custom: ids.length ? '' : legacy };
}

export function planningForm(trip) {
  const { draft, conversation, planning } = trip;
  const legacy = conversation?.answers ?? {};
  const original = draft.form;
  const answers = {
    people: String(draft.participants ?? trip.confirmed?.participants ?? legacy.people ?? 1),
    budget: String(calendarBudget(draft) ?? legacy.budget ?? ''),
    vibe: { ids: original.vibes, custom: original.notes?.vibes ?? '' },
    idea: { ids: trip.savedExperienceIds ?? [], custom: '' },
    area: { ids: original.areas, custom: original.notes?.areas ?? '' },
    transport: { ids: [original.transport], custom: original.notes?.transport ?? '' },
    places: { ids: original.mustVisit, custom: original.notes?.mustVisit ?? '' },
  };
  for (const question of planningQuestions) {
    if (question.options && typeof legacy[question.key] === 'string' && legacy[question.key]) {
      answers[question.key] = importedChoice(question, legacy[question.key]);
    }
  }
  const imported = intakeVibes(trip);
  if (imported.length) answers.vibe.ids = [...new Set([...answers.vibe.ids, ...imported])];
  const oldStep = conversation?.tab === 'guided' ? planningQuestions.findIndex(({ key }) => !Object.hasOwn(legacy, key)) : 0;
  return {
    ...planning,
    step: Math.min(planningQuestions.length - 1, Math.max(0, planning?.step ?? oldStep)),
    answers: { ...answers, ...planning?.answers,
      area: trip.wardIds === undefined ? { ...answers.area, ...planning?.answers?.area }
        : { ids: [], custom: '', wardIds: normalizeWardIds(trip.wardIds) } },
  };
}

// Only the setup revision explicitly used to create this calendar may supply limits.
export function intakeLimits(trip) {
  const { intake, calendarSetup, draft } = trip;
  const calendar = draft.calendar;
  const frame = usableIntake(intake);
  if (!calendar || !frame || !Number.isSafeInteger(intake.revision) ||
      calendarSetup?.intakeRevision !== intake.revision) return;
  const { start, end, starts, budget } = frame;
  if (start !== calendar.start || end !== calendar.end || !Array.isArray(starts) ||
      starts.length !== dayCount(calendar) || starts.length > 31 ||
      starts.some((t, i) => !Number.isInteger(t) || t < (i ? 0 : minuteInDay(start)) || t >= minuteInDay(end))) return;
  if (budget !== undefined && (!Number.isSafeInteger(budget?.amount) || budget.amount < 0 ||
      !['group', 'person'].includes(budget.unit))) return;
  return { revision: intake.revision, start, end, starts, ...(budget && { budget }) };
}

export function describeLimits({ starts, end, budget }) {
  const hours = starts.map((t, i) => `ngày ${i + 1} từ ${timeOf(t)}`).join(', ');
  const money = budget ? ` Trần toàn chuyến ${budget.amount.toLocaleString('vi-VN')} ₫ ${budget.unit === 'group' ? 'cả nhóm' : 'mỗi người'}.` : '';
  return `Chỉ xếp lượt mới hoặc gắn nơi trong giờ đã chọn, ${hours}, kết thúc trước hoặc lúc ${timeOf(end)} mỗi ngày.${money}`;
}

export function planningBudget(answers) {
  const personal = answers.budget === '' ? null : Number(answers.budget);
  const cap = answers.limits?.budget;
  if (!cap) return personal;
  // Calendar costs are integer VND per person. Keep the original group amount off the draft.
  const limit = cap.unit === 'group' ? Math.floor(cap.amount / Number(answers.people)) : cap.amount;
  return personal === null ? limit : Math.min(personal, limit);
}

export function planningPriceNotice() {
  return places.length && places.every(place => place.cost == null)
    ? 'Explore chưa có giá trọn lượt cho địa điểm nào. Khi có trần tiền, bạn chỉ có thể thêm các nơi này bằng tay.'
    : '';
}

export function limitsIssue(trip, answers) {
  if (!answers.limits) return '';
  if (JSON.stringify(answers.limits) !== JSON.stringify(intakeLimits(trip))) {
    return 'Giới hạn chuyến đã thay đổi. Hãy quay lại bước số người để kiểm tra.';
  }
  if (planningBudget(answers) !== null && calendarCosts(trip.draft.calendar.events).missingCostCount) {
    return 'Lịch có lượt chưa có giá trọn lượt. Chưa thể kiểm tra ngân sách toàn chuyến.';
  }
  return '';
}

function withinHours({ start, end }, limits) {
  if (!limits) return true;
  const day = dayStart(start);
  const index = (day - dayStart(limits.start)) / dayMinutes;
  return start >= day + limits.starts[index] && end <= day + minuteInDay(limits.end);
}

export function updatePlanning(trip, { key, value, step, useIntake }) {
  const progress = planningForm(trip);
  const question = planningQuestions[progress.step];
  if (question.key !== key) return null;
  const answers = { ...progress.answers, [key]: value };
  if (key === 'people' && useIntake !== undefined) {
    if (useIntake) {
      answers.limits = intakeLimits(trip);
      if (!answers.limits) return null;
    } else delete answers.limits;
  }
  return { ...progress, answers, step: Math.max(0, Math.min(planningQuestions.length - 1, step ?? progress.step)), result: null };
}

export function planningIssue(question, value) {
  if (question.type !== 'number' || (!question.required && value === '')) return '';
  if (/^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) >= (question.required ? 1 : 0)) return '';
  return question.required ? 'Nhập số người là số nguyên từ 1 trở lên.' : 'Nhập ngân sách bằng số đồng nguyên từ 0 trở lên.';
}

function choice(answers, key) {
  const value = answers[key];
  const options = planningQuestions.find((question) => question.key === key).options;
  const ids = options.filter(({ id }) => value.ids.includes(id)).map(({ id }) => id);
  const custom = value.custom?.trim();
  return { ids: ids.length || !custom ? ids : options.filter(({ label }) => fold(label) === fold(custom)).map(({ id }) => id), custom };
}

export function planningTopicEvidence(place, answers) {
  const idea = choice(answers, 'idea');
  return [...new Set([
    ...[...idea.ids.map((id) => experienceById[id]?.name), idea.custom].flatMap((label) => topicEvidenceFor(place, label, 'topic')),
    ...topicEvidenceFor(place, choice(answers, 'vibe').custom, 'vibe'),
  ])];
}

function plansFor(answers, calendar, notes, geography) {
  const selectedVibes = choice(answers, 'vibe');
  const selectedAreas = choice(answers, 'area');
  const desiredPlaces = choice(answers, 'places');
  const desiredIdeas = choice(answers, 'idea');
  const vibeMatches = places.filter((place) => topicEvidenceFor(place, selectedVibes.custom, 'vibe').length);
  const vibeIds = new Set(vibeMatches.map(({ id }) => id));
  const preference = (place) => selectedVibes.ids.filter(id => matchesVibe(place, id)).length / (selectedVibes.ids.length || 1);
  const areaMatches = (place) => selectedAreas.ids.includes(place.area);
  const rank = (place) => geography.score(place) + 2 * Number(areaMatches(place)) + preference(place);
  const priorities = desiredPlaces.ids.filter(isDiscoverablePlace).map((id) => ({ label: placeById[id].name, candidates: [placeById[id]] }));
  const exactPlace = places.find(({ name }) => fold(name) === fold(desiredPlaces.custom));
  if (desiredPlaces.custom && !exactPlace) notes.push(`Library chưa có “${desiredPlaces.custom}”.`);
  if (exactPlace && !desiredPlaces.ids.includes(exactPlace.id)) priorities.push({ label: exactPlace.name, candidates: [exactPlace] });
  const exactIdea = experiences.find(({ name }) => topicKey(name) === topicKey(desiredIdeas.custom));
  const customIdeas = !exactIdea && desiredIdeas.custom
    ? places.filter((place) => topicEvidenceFor(place, desiredIdeas.custom, 'topic').length) : [];
  if (exactIdea && !desiredIdeas.ids.includes(exactIdea.id)) desiredIdeas.ids.push(exactIdea.id);
  if (customIdeas.length) priorities.push({ label: desiredIdeas.custom, candidates: customIdeas });
  else if (desiredIdeas.custom && !exactIdea) notes.push(`Library chưa có dữ liệu cho “${desiredIdeas.custom}”.`);
  for (const id of desiredIdeas.ids) {
    if (id === 'event-session') continue;
    const idea = experienceById[id];
    priorities.push({ label: idea.name, candidates: experiencePlaces(idea) });
  }
  if (selectedAreas.custom && !areas.some(({ label }) => fold(label) === fold(selectedAreas.custom))) {
    notes.push(`Library chưa nhận diện khu vực “${selectedAreas.custom}”.`);
  }
  if (selectedVibes.custom && !vibeIds.size && !vibes.some(({ label }) => fold(label) === fold(selectedVibes.custom))) {
    notes.push(`Đã lưu vibe “${selectedVibes.custom}”. Wander chỉ xếp theo các vibe có trong Library.`);
  }

  const ranked = (vibeIds.size ? vibeMatches : places).toSorted((left, right) => rank(right) - rank(left));
  if (priorities.length) return priorities.map((item) => ({
    ...item, candidates: item.candidates.toSorted((a, b) => Number(vibeIds.has(b.id)) - Number(vibeIds.has(a.id)) || rank(b) - rank(a)),
  }));
  return [...new Set(calendar.events.filter((event) => !event.placeId && !event.location).map(({ category }) => category)), 'general']
    .filter((category) => category === 'general' || ranked.some((place) => placeCategory(place) === category))
    .map((category) => ({
      label: { food: 'Ăn uống', cafe: 'Cà phê', sight: 'Tham quan', general: 'Điểm phù hợp với chuyến' }[category] ?? 'Địa điểm cho sự kiện',
      candidates: ranked.filter((place) => category === 'general' || placeCategory(place) === category),
      attachOnly: category !== 'general',
    }));
}

function attachAtExistingTime(calendar, candidates, budget, limits) {
  for (const event of calendar.events) {
    if (event.placeId || event.location || !withinHours(event, limits)) continue;
    for (const place of candidates) {
      if (placeCategory(place) !== event.category) continue;
      if (event.category === 'food' && /\ban (?:trua|toi|sang)\b/.test(fold(event.title)) && place.category !== 'Ăn uống') continue;
      if (place.explore && (event.end - event.start < place.duration || openingNote({ ...event, placeId: place.id }))) continue;
      const result = calendarCommand(calendar, { type: 'attach', id: event.id, placeId: place.id }, budget);
      if (result.issues?.length === 0) return result;
    }
  }
  return null;
}

function fitNewVisit(calendar, candidates, budget, geography, limits) {
  const total = calendarCosts(calendar.events).total;
  const gaps = [];
  let cursor = calendar.start;
  for (const event of calendar.events) {
    if (cursor < event.start) gaps.push({ start: cursor, end: event.start });
    cursor = Math.max(cursor, event.end);
  }
  if (cursor < calendar.end) gaps.push({ start: cursor, end: calendar.end });
  let fallback;
  for (const place of candidates) {
    if (fallback && geography.score(place) < geography.score(placeById[fallback.event.placeId])) return fallback;
    if (budget !== null && total + (place.cost ?? 0) > budget) continue;
    for (const gap of gaps) {
      // Demo opening hours repeat weekly. Include the next full week after a partial first day.
      const last = limits ? gap.end : Math.min(gap.end, dayStart(gap.start) + 8 * dayMinutes);
      for (let start = Math.ceil(gap.start / 15) * 15; start + place.duration <= last; start += 15) {
        const end = start + place.duration;
        if (!withinHours({ start, end }, limits)) continue;
        const event = { title: place.name, category: placeCategory(place), placeId: place.id, start, end };
        const warning = openingNote(event);
        if (warning && (fallback || place.explore)) continue;
        const result = calendarCommand(calendar, { type: 'create', event }, budget);
        if (result.issues?.length !== 0) continue;
        if (!warning) return result;
        fallback = result;
      }
    }
  }
  return fallback;
}

function requestedSessions(calendar, idea, geography) {
  const custom = fold(idea.custom);
  const named = new Set(eventSessions.filter(({ name }) => custom.includes(fold(name))).map(({ name }) => name));
  const wantsSession = idea.ids.includes('event-session') || named.size || /\b(su kien|suat dien|buoi dien|hoa nhac)\b/.test(custom);
  if (!wantsSession) return null;
  const date = custom.match(/\b(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?)\b/);
  const time = custom.match(/\b(\d{1,2})(?:[:h](\d{2})|h\b)/);
  return sessionsInRange(calendar).filter((session) => {
    if (named.size ? !named.has(session.name) : /\bhoa nhac\b/.test(custom) && !fold(session.name).includes('hoa nhac')) return false;
    const [year, month, day] = session.date.split('-').map(Number);
    if (date && (month !== Number(date[2] ?? date[5]) || day !== Number(date[3] ?? date[4]) ||
        ((date[1] ?? date[6]) && year !== Number(date[1] ?? date[6])))) return false;
    return !time || session.starts === `${time[1].padStart(2, '0')}:${time[2] ?? '00'}`;
  }).toSorted((a, b) => geography.score({ id: b.placeId }) - geography.score({ id: a.placeId }));
}

function planPreferences(answers, calendar, notes, geography, sessions) {
  const idea = choice(answers, 'idea');
  if (sessions && !idea.ids.some((id) => id !== 'event-session') && !answers.places.ids.length && !answers.places.custom) return [];
  return plansFor({ ...answers, idea: { ...idea, custom: sessions ? '' : idea.custom } }, calendar, notes, geography);
}

function eligiblePlace(place, budget, limits) {
  if (place.explore && !place.hours?.length) return false;
  return budget === null || place.cost != null || (!place.explore && !limits);
}

export function planningOptionRequest(trip, calendar, answers) {
  if (limitsIssue(trip, answers)) return;
  const geography = wardPreference(answers.area.wardIds);
  const idea = choice(answers, 'idea');
  const sessions = requestedSessions(calendar, idea, geography);
  const preferences = choice(answers, 'vibe');
  const transport = choice(answers, 'transport');
  if (transport.ids.some((id) => id !== 'walk') || (transport.custom && fold(transport.custom) !== 'di bo')) return;
  const context = optionContext(trip, calendar, { people: Number(answers.people),
    budget: planningBudget(answers), wardIds: answers.area.wardIds,
    transport: 'walk' });
  const plans = planPreferences(answers, calendar, [], geography, sessions);
  const planned = new Set(calendar.events.map(({ placeId }) => placeId));
  const ranked = plans.flatMap(({ candidates, attachOnly }) => {
    const eligible = candidates.filter(place => {
      if (!eligiblePlace(place, context.budget, answers.limits) || planned.has(place.id) ||
          place.duration > calendar.end - calendar.start ||
          (context.budget !== null && context.knownCost + (place.cost ?? 0) > context.budget)) return false;
      if (!answers.limits) return true;
      // Do not spend ranking slots on branches that cannot fit even on their own.
      return attachAtExistingTime(calendar, [place], context.budget, answers.limits) ||
        (!attachOnly && fitNewVisit(calendar, [place], context.budget, geography, answers.limits));
    });
    const sourced = eligible.filter((place) => topicEvidenceFor(place, preferences.custom, 'vibe').length);
    if (sourced.length) return sourced;
    const compatible = eligible.filter((place) => preferences.ids.some((id) => matchesVibe(place, id)));
    return compatible.length ? compatible : eligible;
  });
  const places = [...new Map(ranked.map((place) => [place.id, place])).values()]
    .map((place) => placeCandidate(place, geography, planningTopicEvidence(place, answers)));
  const sessionOptions = (sessions ?? []).filter(session =>
    sessionAllowed(session, answers.limits, context.budget) &&
    calendarCommand(calendar, { type: 'add-session', sessionId: session.id }, context.budget).issues?.length === 0)
    .map((session) => sessionCandidate(session, calendar, geography));
  const candidates = [...sessionOptions, ...places].slice(0, candidateLimit);
  const request = [['idea', 'Món hoặc hoạt động'], ['vibe', 'Vibe'], ['places', 'Điểm muốn ghé']].flatMap(([key, title]) => {
    const { ids, custom } = choice(answers, key);
    const labels = planningQuestions.find((question) => question.key === key).options
      .filter(({ id }) => ids.includes(id)).map(({ label }) => label);
    return labels.length || custom ? [`${title}: ${[...labels, custom].filter(Boolean).join(', ')}`] : [];
  }).join('. ').slice(0, 600);
  return { task: 'planning', request: request || 'Lập lịch đi bộ phù hợp với chuyến.', context, candidates };
}

function sessionAllowed(session, limits, budget) {
  return withinHours(sessionTiming(session), limits) && (!limits || budget === null || session.price != null);
}

export function planCalendarDraft(calendar, answers, candidateIds) {
  const budget = planningBudget(answers);
  const { limits } = answers;
  const notes = limits ? [describeLimits(limits)] : [];
  if (libraryReadFailed) notes.push('Chưa đọc được Library dùng chung. Hãy tải lại trang để thử lại.');
  else if (!places.length) notes.push('Library chưa có địa điểm được duyệt.');
  const added = [];
  const attached = [];
  const transport = choice(answers, 'transport');
  if (transport.ids.some((id) => id !== 'walk') || transport.custom && fold(transport.custom) !== 'di bo') {
    notes.push('Chưa xếp địa điểm tự động cho phương tiện này. Wander hiện chỉ tính được đường đi bộ.');
    return { calendar, added, attached, notes };
  }
  const geography = wardPreference(answers.area.wardIds);
  let next = calendar;
  const sessions = requestedSessions(calendar, choice(answers, 'idea'), geography);
  if (sessions) {
    const candidates = candidateIds ? sessions.filter(({ id }) => candidateIds.includes(sessionCandidateId(id)))
      .toSorted((a, b) => candidateIds.indexOf(sessionCandidateId(a.id)) - candidateIds.indexOf(sessionCandidateId(b.id))) : sessions;
    const batches = candidateIds ? candidates.map((session) => [session]) : [candidates];
    for (const batch of batches) {
      if (batch.some(({ id }) => next.events.some(({ sessionId }) => sessionId === id))) continue;
      const attempts = batch.filter(session => sessionAllowed(session, limits, budget))
        .map(({ id }) => calendarCommand(next, { type: 'add-session', sessionId: id }, budget));
      const accepted = attempts.find((result) => result.issues?.length === 0);
      if (accepted) {
        next = accepted.calendar;
        const { event } = accepted;
        added.push(`${event.title} · ${momentLabel(event.start)}`);
        const wardNote = geography.note([{ id: event.placeId, name: event.title }],
          candidateIds ? '' : 'Chưa có suất phù hợp hơn trong phường ưu tiên.');
        if (wardNote) notes.push(wardNote);
      } else {
        const conflict = attempts[0]?.error ?? attempts[0]?.issues?.[0]?.message;
        notes.push(conflict ? `Chưa xếp được suất. ${conflict}` : 'Chưa có suất trong Library khớp yêu cầu trong thời gian chuyến.');
      }
    }
  }
  const required = choice(answers, 'places');
  const priorities = planPreferences(answers, next, notes, geography, sessions).flatMap((priority) => {
    if (!candidateIds) return [priority];
    const candidates = priority.candidates.filter(({ id, name }) => candidateIds.includes(id) ||
      required.ids.includes(id) || fold(name) === fold(required.custom))
      .toSorted((a, b) => candidateIds.indexOf(a.id) - candidateIds.indexOf(b.id));
    if (priority.attachOnly || !candidates.length) return [{ ...priority, candidates }];
    return candidates.map((place) => ({ ...priority, label: place.name, candidates: [place] }));
  });
  for (const { label, candidates, attachOnly } of priorities) {
    if (!candidateIds && label === 'Điểm phù hợp với chuyến' && (attached.length || next.events.some(({ placeId }) => placeId))) continue;
    if (candidates.some(({ id }) => next.events.some(({ placeId }) => placeId === id)) && !attachOnly) continue;
    const eligible = candidates.filter(place => eligiblePlace(place, budget, limits) &&
      !next.events.some(({ placeId }) => placeId === place.id));
    const attachment = attachAtExistingTime(next, eligible, budget, limits);
    const result = attachment ?? (!attachOnly && fitNewVisit(next, eligible, budget, geography, limits));
    if (!result) {
      notes.push(eligible.length ? `Chưa xếp được ${label} trong khung giờ và ngân sách còn lại.` : `Chưa tìm được địa điểm mới cho ${label} trong Library.`);
      continue;
    }
    next = result.calendar;
    const { event } = result;
    const wardNote = geography.note([placeById[event.placeId]],
      candidateIds ? '' : 'Library chưa có điểm phù hợp hơn trong phường đã chọn cho yêu cầu hoặc khung giờ này.');
    if (wardNote) notes.push(wardNote);
    const when = momentLabel(event.start);
    if (attachment) attached.push(`${placeById[event.placeId].name} vào “${event.title}” · ${when}`);
    else added.push(`${event.title} · ${when}`);
    if (result.opening) notes.push(`${placeById[event.placeId].name}: ${result.opening}`);
  }
  const missing = choice(answers, 'vibe').ids.filter(id =>
    !next.events.some(e => e.placeId && isDiscoverablePlace(e.placeId) && matchesVibe(placeById[e.placeId], id)));
  if (missing.length) notes.push('Chưa có căn cứ cho sở thích ' + missing.map(id => vibeOptions.get(id).label).join(', ') + ' trong lịch.');
  return { calendar: next, added, attached, notes };
}
