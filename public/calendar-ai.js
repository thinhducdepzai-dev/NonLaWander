import { mayAutoApply, executionMode, executionSnapshot, stillCurrent, sourceSnapshot, executionIssue } from './agent-execution.js';
import { editQuestion, exploreQuestions, gapPreview, gapRequest, walkingGoal, missingTimeQuestion, timeReply, renderQuestion, walkingQuestion } from './chat-clarification.js';
import { intentContext, validIntent, safeContext } from './intent.js';
import { exploreIntent, fallbackDomain, ordinalMatches, ordinalReferences, previewPlan, resolveVisitOrdinal, routeChat } from './chat-routing.js';
import { conversationState } from './conversation-memory.js';
import { workshopSlot } from './workshop-slot.js';
import { ambiguousOccurrence, browseSlots, cardTrialMinute, featureInquiry, localVisitTurn, namedCard, resolveFrameVisit, visitPrice } from './semantic-slots.js';
import { capture, inspect, matchesMovePreview, repeatScope } from './semantic-frame.js';
import { branchClarification, readOptions, readQuestion } from './chat-references.js';
import { sourceAt } from './chat-evidence.js';
import { exploreInquiry, compareVisits, describePair, comparisonEditQuestion, removalChoices, removalPreview } from './chat-comparison.js';
import { keepFirstReplacement, ordinalEdit, visitEdit } from "./chat-visit-edit.js";
import { featureTokens, isExploreCatalog, exploreRequest, lakeViewAlternatives } from './explore-retrieval.js';
import { exploreSearchLinks, searchLibraryPlaces, refreshAgentLibrary, areas, eventSessionById, eventSessions, experienceById, experiencePlaces, experiences, isDiscoverablePlace, libraryReadFailed, libraryPlaces as places, loadLibrary, placeById, vibes } from './data.js';
import { availableStart, calendarCosts, calendarEventCost, calendarOf, dayCount, dayMinutes, dayStart, minuteInDay, momentLabel, placeCategory, sessionTimeLabel, sessionTiming, timeOf, wallMinute } from './calendar.js';
import { eventLibraryHref, sessionKind, sessionsInRange, sessionTicketLabel } from './library-events.js';
import { libraryImage } from './library-images.js';
import { wardPreference, wards } from './wards.js';
import { setupChatComposer } from './chat-composer.js';
import { chatDocumentReply } from './chat-documents.js';
import { activeChatModel } from './chat-models.js';
import { appendTopicCitations, candidateLimit, optionCitations, optionReason } from './ai-options.js';
import { costImpact, legImpact, optionContext, placeCandidate, sessionCandidate } from './calendar-options.js';
import { topicEvidenceFor, topicKey } from './library-topics.js';
import { appliesAdvice, beginTripAgent, isTripAgentMessage, runTripAgent } from './trip-agent.js';
import { tripStoragePrefix } from './trips.js';

const fold = (value) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const $ = (id) => document.getElementById(id);
const editVerb = /^(?:(?:hay|vui long|nho|chi)\s+)*(?:(dung(?: co)?|cho|khong(?: duoc| can)?)\s+)?(doi (?:ngay gio|gio|ngay)|bo su kien|xoa|dich|doi|thay|gan|them|tao)\b/;
const clockPattern = /\b([01]?\d|2[0-3])(?:\s*[:h]\s*([0-5]\d)\b|\s*h\b)/;
const sessionDatePattern = /\b(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})\s*(?:[./-]|thang\s+)\s*(\d{1,2})(?:\s*(?:[./-]|nam\s+)\s*(\d+))?)(?![\d/-])/g;
const sessionClockPattern = /\b(?:(\d+)(?:\s*:\s*(\d+)|\s*(?:h|gio)(?:\s*(\d+)\b(?!\s*(?:[./-]\s*\d|thang\b)))?)|luc\s+(\d+)\b(?!\s*(?:[./:-]\s*\d|(?:thang|h|gio)\b)))\b/g;

export function parseCalendarMessage(message) {
  const text = fold(message);
  const people = text.match(/\b(\d+)\s*nguoi\b/);
  const amount = text.match(/\b(\d+)\s*(nghin|ngan|k|dong)\s*(?:moi\s+nguoi|\/\s*nguoi)/);
  const period = /\bchieu\b/.test(text) ? 'chieu'
    : /sáng/i.test(message) || /\b(?:buoi|vao) sang\b|^sang\b/.test(text) ? 'sang'
      : /tối/i.test(message) || /\b(?:buoi|vao) toi\b|^toi (?:thu|chu nhat)\b/.test(text) ? 'toi' : undefined;
  const weekday = text.match(/\b(thu\s+(?:hai|ba|tu|nam|sau|bay)|chu nhat)\b/);
  const numeric = (value) => Number.isSafeInteger(value) && value >= 0 ? value : undefined;
  const participants = people && numeric(Number(people[1]));
  const budget = amount && numeric(Number(amount[1]) * (amount[2] === 'dong' ? 1 : 1000));
  return { participants: participants || undefined, budget: budget ?? undefined, period, weekday: weekday?.[1] };
}

const weekdays = ['chu nhat', 'thu hai', 'thu ba', 'thu tu', 'thu nam', 'thu sau', 'thu bay'];
function requestedStart(text, parsed, calendar, duration, contextStart = calendar.start) {
  const clock = text.match(clockPattern);
  const days = Array.from({ length: Math.min(dayCount(calendar), 7) }, (_, index) => dayStart(calendar.start) + index * dayMinutes);
  const day = parsed.weekday ? days.find((minute) => weekdays[new Date(minute * 60000).getUTCDay()] === parsed.weekday) : dayStart(contextStart);
  if (day === undefined) return null;
  if (clock) return day + Number(clock[1]) * 60 + Number(clock[2] ?? 0);
  const start = day + ({ sang: 9, chieu: 14, toi: 18 })[parsed.period] * 60;
  const fallback = parsed.weekday ? Math.max(calendar.start, day + 9 * 60) : contextStart;
  const open = availableStart(calendar, duration, Number.isNaN(start) ? fallback : start);
  return (parsed.weekday || parsed.period) && (open < day || open >= day + dayMinutes || Number.isFinite(start) && open < start) ? null : open;
}

function editInstructions(text) {
  const clauses = [];
  const separators = /\s*[,;.!]\s*|\s+(?:nhung|roi|sau do|dong thoi|va|hoac)\s+|\s+(?=(?:dung|cho|khong)\s)/g;
  let start = 0;
  for (const separator of text.matchAll(separators)) {
    const next = separator.index + separator[0].length;
    if (!editVerb.test(text.slice(next))) continue;
    clauses.push(text.slice(start, separator.index));
    start = next;
  }
  clauses.push(text.slice(start));
  return clauses.flatMap((clause) => {
    const match = editVerb.exec(clause);
    if (!match) return [];
    const [, negation, verb] = match;
    const action = /^(xoa|bo su kien)$/.test(verb) ? 'remove'
      : /^(dich|doi (gio|ngay))/.test(verb) || (verb === 'doi' && clockPattern.test(clause)) ? 'move'
        : /^(them|tao)$/.test(verb) ? 'create' : 'attach';
    return [{ clause, action, negated: Boolean(negation), verb }];
  });
}

function sessionReply(text, calendar, action, isCommand, preferences) {
  const named = new Set(eventSessions.filter(({ name }) => text.includes(fold(name))).map(({ name }) => name));
  const refersToSession = named.size || /\b(su kien nao|cac su kien|buoi dien|suat dien|hoa nhac|suat nao)\b/.test(text);
  if (!refersToSession || (action && action !== 'create')) return null;
  const inTrip = sessionsInRange(calendar);
  const dates = [...text.matchAll(sessionDatePattern)];
  const clocks = [...text.matchAll(sessionClockPattern)];
  const days = [...text.matchAll(/\b(?:thu\s+(hai|ba|tu|nam|sau|bay|[2-7])|chu nhat)\b/g)]
    .map(([, day]) => !day ? 0 : /^[2-7]$/.test(day) ? Number(day) - 1 : weekdays.indexOf(`thu ${day}`));
  if (dates.length > 1 || clocks.length > 1 || new Set(days).size > 1) {
    return { reply: 'Bạn có thể cho mình một ngày, thứ và giờ cụ thể để tìm đúng suất không?' };
  }
  if (!dates.length && /\bngay\s+\d/.test(text)) {
    return { reply: 'Bạn có thể ghi đủ ngày và tháng của suất không? Ví dụ ngày 18/12.' };
  }
  const matchesName = (session) => named.size ? named.has(session.name)
    : !/\bhoa nhac\b/.test(text) || fold(session.name).includes('hoa nhac');
  const date = dates[0];
  const year = date?.[1] ?? date?.[6];
  const month = (date?.[2] ?? date?.[5])?.padStart(2, '0');
  const day = (date?.[3] ?? date?.[4])?.padStart(2, '0');
  const clock = clocks[0];
  const hourText = clock?.[1] ?? clock?.[4];
  const minuteText = clock?.[2] ?? clock?.[3] ?? '0';
  const hours = Number(hourText);
  const minutes = Number(minuteText);
  if ((date && !Number.isFinite(wallMinute(`${year ?? '2000'}-${month}-${day}`, '00:00'))) ||
      (clock && (hourText.length > 2 || minuteText.length > 2 || hours > 23 || minutes > 59))) {
    return { reply: 'Bạn có thể kiểm tra lại ngày và giờ bắt đầu của suất không?' };
  }
  const matches = (session) => {
    const start = sessionTiming(session).start;
    const [sessionYear, sessionMonth, sessionDay] = session.date.split('-');
    return matchesName(session) && (!date || (sessionMonth === month && sessionDay === day && (!year || sessionYear === year))) &&
      (!clock || minuteInDay(start) === hours * 60 + minutes) &&
      (!days.length || new Date(start * 60000).getUTCDay() === days[0]);
  };
  const geography = wardPreference(preferences.wardIds);
  const alternatives = inTrip.filter(matches)
    .toSorted((a, b) => geography.score({ id: b.placeId }) - geography.score({ id: a.placeId }));
  const links = alternatives.map(({ id }) => id);
  const hasTimeFilter = Boolean(date || days.length || clock);
  if (named.size > 1) {
    const choose = 'Bạn muốn thêm suất nào? Hãy cho mình tên chương trình và giờ bắt đầu.';
    if (hasTimeFilter) {
      const timeFilter = [date && `ngày ${[day, month, year].filter(Boolean).join('/')}`, days.length && 'thứ đã nêu',
        clock && `giờ ${timeOf(hours * 60 + minutes)}`].filter(Boolean).join(', ');
      const summary = [...named].map((name) => {
        const starts = new Set(alternatives.filter((session) => session.name === name).map((session) => session.starts));
        return starts.size ? `${name} có suất lúc ${[...starts].join(', ')}.`
          : `${name} không có suất khớp ${timeFilter} trong chuyến.`;
      });
      if (isCommand && links.length) summary.push(choose);
      return { reply: summary.join(' '), sessions: links };
    }

    const hasInTrip = new Set(alternatives.map(({ name }) => name));
    const outside = eventSessions.filter((session) => matches(session) && !hasInTrip.has(session.name));
    const sessions = [...alternatives, ...outside].toSorted((a, b) => sessionTiming(a).start - sessionTiming(b).start).map(({ id }) => id);
    const intro = isCommand ? choose : 'Đây là các suất đã biết của những chương trình bạn muốn so sánh.';
    const note = ' Một số chương trình chưa có suất trong chuyến, nên mình liệt kê thêm suất ngoài chuyến để bạn tham khảo.';
    return { reply: intro + (outside.length ? note : ''), sessions };
  }
  if (!links.length && hasTimeFilter) {
    const outside = isCommand && named.size && clock ? eventSessions.filter(matches) : [];
    if (outside.length === 1) return { direct: true, command: { type: 'add-session', sessionId: outside[0].id },
      label: `Thêm “${outside[0].name}”.` };
    const suggestions = inTrip.filter(matchesName).map(({ id }) => id);
    return { noModel: true, reply: suggestions.length ? 'Không có suất khớp ngày, thứ và giờ bạn nêu trong chuyến. Bạn có thể xem các suất khác dưới đây.'
      : 'Không có suất khớp ngày, thứ và giờ bạn nêu trong chuyến.', sessions: suggestions };
  }
  if (!isCommand) return links.length ? { reply: 'Các suất sự kiện trong thời gian chuyến.', sessions: links }
    : { reply: 'Chưa có suất trong Library khớp yêu cầu trong thời gian chuyến.' };
  if (alternatives.length > 1) return { reply: 'Có nhiều suất phù hợp. Bạn muốn thêm suất lúc mấy giờ?', sessions: links };
  const exact = alternatives[0];
  if (!exact) return { reply: 'Chưa xác định được suất. Bạn có thể cho mình tên và giờ bắt đầu, hoặc chọn suất trong Library.' };
  return { direct: true, command: { type: 'add-session', sessionId: exact.id },
    label: `Thêm “${exact.name}”.` };
}

export function calendarDemoReply(message, calendar, contextId, preferences = {}, limit = 3) {
  const original = fold(message).trim();
  let text = original;
  const isQuestion = /[?？]/.test(message) || /^(?:neu|gia su|lieu|cho hoi|minh co the|co the|ban co the)\b/.test(text) ||
    /\b(co kip|kip khong|duoc khong|co the khong|hop khong|thi sao|nen khong|co tot khong)\b|\bkhong[.!]?\s*$/.test(text);
  const hypothetical = /^(?:thu|muon xem)\b/.test(text);
  // Scope each verb to its instruction so “đừng xóa” cannot select remove.
  const hasInstruction = hypothetical || (!isQuestion && editVerb.test(text));
  const instructions = hasInstruction ? editInstructions(text.replace(/^(?:thu|muon xem)\s+/, '')) : [];
  const affirmative = instructions.filter(({ negated }) => !negated);
  const [instruction] = affirmative;
  const contradicts = instruction && instructions.some(({ action, negated, verb }) =>
    negated && (action === instruction.action || (verb === 'doi' && instruction.action === 'move')));
  if (affirmative.length > 1 || contradicts) {
    return { reply: 'Bạn có thể xác nhận lại thao tác muốn thực hiện không? Mình sẽ giữ nguyên lịch nháp trong lúc chờ.' };
  }
  if (instructions.length && !instruction) return { reply: 'Mình sẽ giữ nguyên lịch nháp.' };
  const isCommand = Boolean(instruction && !hypothetical);
  if (instruction) text = instruction.clause;
  const parsed = parseCalendarMessage(text === original ? message : text);
  const clocks = text.match(new RegExp(clockPattern.source, 'g')) ?? [];
  const clockSpecified = clocks.length > 0;
  const eventAnswer = sessionReply(text, calendar, instruction?.action, isCommand, preferences);
  if (eventAnswer) return eventAnswer;
  if (isCommand && clocks.length > 1) return { reply: 'Bạn muốn dùng mốc giờ nào trước? Bản demo xử lý từng thay đổi một.' };
  const menuText = fold(message.replace(/(?<!\p{L})phố(?!\p{L})/giu, ' '));
  const menu = experiences.find(({ name }) => menuText.includes(fold(name)));
  const matchedPlaces = places.filter(({ name }) => text.includes(fold(name)));
  const match = matchedPlaces.length === 1 ? matchedPlaces[0] : null;
  if (isCommand && matchedPlaces.length > 1) return { reply: 'Bạn muốn thao tác với địa điểm nào? Hãy chọn một nơi và cho mình biết ngày, giờ.' };
  const named = calendar.events.filter(({ title }) => text.includes(fold(title)));
  const context = calendar.events.find(({ id }) => id === contextId);
  const target = named.length === 1 ? named[0] : !named.length || named.includes(context) ? context : null;
  if (isQuestion && !hypothetical && clockSpecified && /\b(them|chen|gep|ghep|kip)\b/.test(text)) {
    if (!match) return { reply: 'Bạn đang cân nhắc quán nào và vào ngày nào? Thời lượng ghé và chặng đi phụ thuộc vào quán cụ thể.' };
    if (!parsed.weekday && dayCount(calendar) > 1) return { reply: `Bạn muốn ghé ${match.name} vào ngày nào?` };
    const start = requestedStart(text, parsed, calendar, match.duration);
    if (start === null) return { reply: 'Ngày đó nằm ngoài chuyến. Bạn đang cân nhắc ngày nào trong chuyến?' };
    return { consultation: { type: 'create', event: { title: match.name, category: placeCategory(match), placeId: match.id, start, end: start + match.duration } },
      label: `${match.name} mất khoảng ${match.duration} phút.` };
  }
  if (isCommand && instruction.action === 'create' && !match) {
    return { reply: 'Bạn muốn thêm địa điểm nào? Hãy ghi tên quán trong Library cùng ngày và giờ để mình kiểm tra.' };
  }
  const action = instruction?.action;
  const namedEdit = action && action !== 'create';
  // Thao tác chỉ chạy ngay khi lời nhắn chỉ đích danh một sự kiện hoặc có ngữ cảnh từ menu.
  if (/\b(?:ca|het|tat ca) (?:buoi|lich|su kien)\b/.test(text) && namedEdit) {
    return { reply: 'Bạn muốn bắt đầu từ sự kiện nào? Bản demo có thể xem trước thay đổi cho từng sự kiện.' };
  }
  if (namedEdit && !target && named.length > 1) return { reply: 'Có nhiều sự kiện cùng tên. Mở Hỏi ý kiến AI từ menu của lượt bạn muốn sửa.' };
  if (namedEdit && target) {
    if (action === 'remove') return { command: { type: 'remove', id: target.id }, direct: isCommand, label: `Xóa “${target.title}”.` };
    if (action === 'attach' && match) return { command: { type: 'attach', id: target.id, placeId: match.id }, direct: isCommand,
      label: `Gắn ${match.name} vào “${target.title}”.` };
    if (action === 'move' && clockSpecified) {
      const start = requestedStart(text, parsed, calendar, target.end - target.start, target.start);
      if (start !== null) return { command: { type: 'move', id: target.id, start }, direct: isCommand,
        label: `Đổi giờ “${target.title}”.` };
    }
  }
  if (namedEdit && !target) return { reply: 'Bạn muốn sửa sự kiện nào? Hãy nêu tên hoặc mở Hỏi ý kiến AI từ menu của sự kiện.' };
  // Keep the legacy read-only chat fallback on the same scoped shortlist.
  if (isExploreCatalog(places) && !instruction && !hypothetical && !target &&
      !(match && clockSpecified && /\b(tao|them|giu|muon|xep)\b/.test(text))) {
    const domain=fallbackDomain(message);
    if (domain==='schedule') return {clarify:'schedule',reply:'Bạn muốn xem hay chỉnh lượt ghé nào trong lịch nháp?'};
    if (domain==='inquiry') return {clarify:'inquiry',reply:'Bạn muốn hỏi thông tin của địa điểm nào?'};
    if (domain!=='search' && !matchedPlaces.length && !featureTokens(message,places).some(t=>t.id))
      return {clarify:'intent',reply:'Bạn muốn tìm địa điểm, xem thông tin hay điều chỉnh lịch nháp?'};
    const matches = searchLibraryPlaces(message, '', places).slice(0, limit);
    return matches.length
      ? {reply:'Bạn có thể tham khảo các địa điểm này trong Explore.',choices:matches.map(place=>place.id)}
      : {reply:'Explore chưa có đủ căn cứ cho yêu cầu này. Bạn muốn thử tiêu chí nào khác?'};
  }
  const preferredIdea = fold(preferences.idea ?? '');
  const preferredMenu = !target && !match && experiences.find(({ name }) => preferredIdea.includes(fold(name)));
  const experience = menu || preferredMenu;
  const topicMatches = new Map(places.map((place) => [place.id, topicEvidenceFor(place, text)]).filter(([, facts]) => facts.length));
  const selectedAreas = areas.filter(({ label }) => fold(preferences.area ?? '').includes(fold(label)));
  const selectedVibes = vibes.filter(({ label, id }) => text.includes(fold(label)) ||
    (id === 'slow' && /\b(yen tinh|doc sach|thu thai)\b/.test(text)) || fold(preferences.vibe ?? '').includes(fold(label)));
  const asksForFood = /\b(an gi|quan an|mon gi)\b/.test(text);
  const asksForAfternoon = /\bgoi y mot buoi chieu\b/.test(text);
  const experienceCandidates = experience ? experiencePlaces(experience) : [];
  const sharesTopic = menu && [...topicMatches.values()].some((facts) =>
    facts.some(({ kind, label }) => kind === 'topic' && topicKey(label) === topicKey(menu.name)));
  const candidates = match ? [match] : topicMatches.size && !target
    ? [...new Set([...places.filter(({ id }) => topicMatches.has(id)), ...(sharesTopic ? experienceCandidates : [])])]
    : experience ? experienceCandidates : places.filter((place) =>
    target ? placeCategory(place) === target.category
      : asksForFood ? placeCategory(place) === 'food' && (!/ho guom/.test(text) || place.area === 'lake')
        : asksForAfternoon || selectedAreas.length || selectedVibes.length || placeCategory(place) === 'cafe');
  const geography = wardPreference(preferences.wardIds);
  const score = (place) => geography.score(place) + 2 * Number(selectedAreas.some(({ id }) => place.area === id)) +
    Number(selectedVibes.some(({ id }) => place.vibes.includes(id)));
  const related = candidates.toSorted((a, b) =>
    Number(topicMatches.has(b.id)) - Number(topicMatches.has(a.id)) || score(b) - score(a));
  if (action === 'attach' && hypothetical && target && !match) {
    const replacement = related.find(({ id }) => id !== target.placeId);
    if (replacement) return { command: { type: 'attach', id: target.id, placeId: replacement.id },
      label: `Thử ${replacement.name} cho “${target.title}”.` };
    return { reply: 'Chưa có địa điểm khác phù hợp trong Library. Bạn muốn thử nhóm địa điểm nào?' };
  }
  if (namedEdit && target) return { reply: 'Bạn muốn đổi giờ hay đổi địa điểm? Hãy nêu giờ hoặc tên nơi bạn muốn thử.' };
  const wantsTime = /\b(tao|them|giu|muon|xep)\b/.test(text);
  if (!places.length && (!experience || !menu || !wantsTime || isQuestion)) {
    return { reply: libraryReadFailed ? 'Chưa đọc được Library dùng chung. Hãy tải lại trang để thử lại.'
      : 'Library chưa có địa điểm được duyệt.' };
  }
  if (experience && !related.length) {
    if (!menu || !wantsTime || isQuestion) return { reply: `Library chưa có địa điểm cho ${experience.name}. Bạn có thể giữ một khung giờ để chọn địa điểm sau.` };
    const start = requestedStart(text, parsed, calendar, 60);
    if (start === null) return { reply: 'Khung bạn nêu chưa nằm trong chuyến. Bạn muốn thử ngày hoặc giờ nào?' };
    return { reply: `Library chưa có địa điểm cho ${menu.name}. Mình có thể giữ khung để bạn tự chọn quán sau.`,
      command: { type: 'create', event: { title: menu.name, category: menu.kind === 'Món ăn' ? 'food' : 'other', start, end: start + 60 } },
      label: `Giữ khung “${menu.name}”.` };
  }
  if (wantsTime && match && !isQuestion && !hypothetical) {
    if (isCommand && !clockSpecified) return { reply: `Bạn muốn ghé ${match.name} vào giờ nào?` };
    if (isCommand && !parsed.weekday && dayCount(calendar) > 1) return { reply: `Bạn muốn ghé ${match.name} vào ngày nào?` };
    if (isCommand && parsed.weekday && dayCount(calendar) > 7) {
      const first = requestedStart(text, parsed, calendar, match.duration);
      if (first !== null && first + 7 * dayMinutes < calendar.end) return { reply: 'Chuyến có ngày này ở nhiều tuần. Hãy chọn giờ cụ thể trên lịch hoặc giới hạn vào một tuần.' };
    }
    const start = requestedStart(text, parsed, calendar, match.duration);
    if (start !== null) {
      if (calendar.events.some((event) => event.start === start && event.placeId === match.id)) {
        return { reply: `${match.name} đã có trong nháp lúc ${momentLabel(start)}.` };
      }
      return { command: { type: 'create', event: { title: match.name, category: placeCategory(match), placeId: match.id, start, end: start + match.duration } },
        direct: isCommand && clockSpecified, label: `Thêm ${match.name}.` };
    }
    return { reply: 'Ngày đó nằm ngoài chuyến. Bạn muốn chọn ngày nào trong lịch?' };
  }
  const asksForSuggestion = /\b(goi y|cho minh|co .* nao|quan nao|nen di|kham pha)\b/.test(text);
  if (related.length && (asksForSuggestion || asksForFood || match || experience || topicMatches.size)) {
    const compatible = related.filter((place) => selectedVibes.some(({ id }) => place.vibes.includes(id)));
    const results = (limit > 3 && compatible.length && !match && !topicMatches.size ? compatible : related).slice(0, limit);
    const grounded = results.filter(({ id }) => topicMatches.has(id))
      .map((place) => placeCandidate(place, geography, topicMatches.get(place.id)));
    const intro = grounded.length ? optionReason(grounded)
      : asksForFood && /ho guom/.test(text) ? 'Quanh Hồ Gươm, Library có các lựa chọn ăn nhẹ này.'
      : asksForFood ? 'Bạn có thể thử các món này trong Library.'
      : asksForAfternoon ? 'Bạn có thể bắt đầu với một điểm dạo phố, tham quan hoặc nghỉ chân.'
        : 'Bạn có thể cân nhắc các địa điểm trong Library dưới đây.';
    const wardNote = geography.note(results, 'Các phường ưu tiên có ít điểm phù hợp với yêu cầu trong dữ liệu demo.');
    const citations = optionCitations(grounded);
    return { reply: [intro, wardNote].filter(Boolean).join(' '), choices: results.map(({ id }) => id),
      ...(citations.length && { citations }) };
  }
  return { reply: 'Wander chưa xử lý được yêu cầu này. Mình có thể gợi ý địa điểm trong Library hoặc kiểm tra ngày giờ trong lịch chuyến.' };
}

export function chatOptionRequest(message, response, trip, calendar, wardIds = trip.wardIds) {
  if (response.command || response.consultation || response.noModel ||
      (!/[?？]/.test(message) && editVerb.test(fold(message).trim()))) return;
  const geography = wardPreference(wardIds);
  const places = (response.choices ?? []).filter(isDiscoverablePlace).map((id) => placeCandidate(placeById[id], geography, topicEvidenceFor(placeById[id], message)));
  const sessions = (response.sessions ?? []).filter((id) => eventSessions.some((session) => session.id === id)).map((id) => {
    const session = eventSessionById[id];
    return sessionCandidate(session, calendar, geography);
  }).filter(Boolean);
  const candidates = [...places, ...sessions].slice(0, candidateLimit);
  if (candidates.length) return { task: 'chat', request: message, context: optionContext(trip, calendar, { wardIds }), candidates };
}

function recommendationLocations(choices = [], sessions = []) {
  return [...choices.map((id) => placeById[id]).filter(Boolean),
    ...sessions.map((id) => eventSessionById[id]).filter(Boolean).map(({ placeId, name }) => ({ id: placeId, name }))];
}

// Never turn arbitrary chat or model text into a hyperlink. Revalidate
// each locally produced URL against the same branch when reopening a trip.
function renderEvidenceLinks(body,ids) {
  const branches=loadLibrary().filter(p=>!p.unavailable && ids.includes(p.id));
  const parts=body.textContent.split(/(https?:\/\/[^\s]+)/gu);
  body.replaceChildren(...parts.map((part,i)=>{
    if (i%2===0 || !branches.some(p=>sourceAt(p,part) ||
        p.explore && exploreSearchLinks(p).some(link=>link.url===part))) return part;
    const link=document.createElement('a');
    link.href=part;
    link.textContent=part;
    link.rel='noopener noreferrer';
    link.target='_blank';
    return link;
  }));
}

export function chatRecommendationText(entry, wardIds, calendar) {
  const { text, groundedRecommendation, choices = [], sessions = [] } = entry;
  if (entry.author !== 'demo' || groundedRecommendation || !text || !(choices.length || sessions.length)) return text;
  const prefix = /^(OpenAI|AI giả lập) · /u.exec(text)?.[0];
  const ruleSuffix = 'Các phường ưu tiên có ít điểm phù hợp với yêu cầu trong dữ liệu demo.';
  if (!prefix && !text.endsWith(ruleSuffix)) return text;
  const geography = wardPreference(wardIds);
  const wardNote = geography.note(recommendationLocations(choices, sessions));
  if (!prefix) return [text.split('. ')[0] + '.', wardNote].filter(Boolean).join(' ');
  const candidates = [...choices.map((id) => placeById[id]).filter(Boolean).map((place) => placeCandidate(place, geography)),
    ...sessions.map((id) => eventSessionById[id]).filter(Boolean).map((session) => sessionCandidate(session, calendar, geography)).filter(Boolean)];
  return [prefix.trimEnd(), optionReason(candidates), wardNote].filter(Boolean).join(' ');
}

export function chatNeedsRefresh(trip, latest) {
  if (!latest || latest.id !== trip.id) return false;
  return trip.agentModeRevision !== latest.agentModeRevision ||
    latest.conversation?.agent?.turnId !== trip.conversation?.agent?.turnId ||
    latest.conversation?.messages?.length !== trip.conversation?.messages?.length ||
    latest.draft.calendarUndoId !== trip.draft.calendarUndoId ||
    Object.keys(latest.agentReceipts ?? {}).length !== Object.keys(trip.agentReceipts ?? {}).length;
}

const progressLabels = {
  context: 'Đang đọc ngữ cảnh', intent: 'Đang phân tích yêu cầu bằng AI',
  validate: 'Đang kiểm tra yêu cầu', clarify: 'Cần bạn làm rõ',
  analyze: 'Đang phân tích yêu cầu', read: 'Đang đọc lịch', option: 'Đang đọc phương án',
  find: 'Đang tìm trong Explore', model: 'Đang chờ phản hồi yêu cầu AI', check: 'Đang kiểm tra phương án',
  restored: 'Đã hoàn tác', choice: 'Cần bạn chọn', saving: 'Đang lưu nháp', saved: 'Đã lưu vào nháp',
  fallback: 'Dùng luật cục bộ', limit: 'Đã hết lượt', done: 'Đã trả lời',
};

function reasonForPreview(message) {
  const change = /^nếu ((?:dời|chuyển|lùi|đẩy) .+?) thì sao[?？.]?$/iu.exec(message.trim());
  return change && 'Xem trước ' + change[1];
}

function messageProgress(turn, outcome) {
  return { author: 'you', text: turn.text, routing: turn.routing, analysis: turn.analysis, requestId: turn.requestId, progressId: turn.progressId, steps: turn.steps.at(-1) === outcome ? [...turn.steps] : [...turn.steps, outcome] };
}

export function setupCalendarChat({ getTrip, readTrip, getCalendar, save, preview, apply, applyAgent, allowAutoSave, setMode, releaseTurn,
  refresh, choosePlace, undo, ai, getModels, retryAi, isActive }) {
  const input = $('calendar-message');
  const history = $('calendar-chat-history');
  const form = $('calendar-message-form');
  const send = form.querySelector('[type="submit"]');
  const requests = new Map();
  const expanded = new Set();
  const saveError = 'Chưa lưu được hội thoại. Nội dung đang soạn vẫn còn. Hãy thử gửi lại.';
  const composer = setupChatComposer({ getTrip, getModels, getAvailability: () => ai.availability,
    retryAi: () => { if (isActive()) retryAi(); },
    selectModel: (id) => save((chat) => ({ ...chat, modelId: id })),
    selectReasoningEffort: (effort) => save((chat) => ({ ...chat, reasoningEffort: effort })) });
  const mode = $('calendar-agent-mode');
  const stale = 'Lịch hoặc quyền sửa vừa thay đổi. Hãy kiểm tra lại trước khi gửi.';
  let typing, questionKey, switching = false;
  input.addEventListener('input', () => {
    if (!input.value) typing = null;
    else if (getTrip() && typing?.tripId !== getTrip().id) typing = {
      snapshot:executionSnapshot(getTrip(), 'typing'), tripId:getTrip().id,
      proposalId:getTrip().conversation?.proposal?.snapshot?.id
    };
  });
  mode.addEventListener('change', async () => {
    const id = getTrip().id;
    const choice = mode.value;
    switching = mode.disabled = true;
    requests.delete(id);
    try {
      const saved = await setMode(id, choice);
      if (id !== getTrip()?.id) return;
      typing = null;
      if (saved) refresh(saved);
      else composer.showError(saveError);
    } finally {
      switching = false;
      render();
    }
  });

  async function answerQuestion(form, answer) {
    const {tripId} = form.snapshot;
    if (tripId !== getTrip()?.id || !isActive() || requests.has(tripId)) return;
    const latest = readTrip(tripId);
    if (!stillCurrent(latest, form.snapshot) || JSON.stringify(latest.conversation?.clarification) !== JSON.stringify(form)) {
      refresh(latest);
      return composer.showError(stale);
    }
    if (answer.selection) {
      if (composer.isReading() || composer.attachment() || input.value) return composer.showError('Hãy gửi hoặc xóa tin đang soạn trước khi chọn.');
      return sendMessage(answer.selection, null, true);
    }
    if (!answer.form) {
      const choices = searchLibraryPlaces(answer.query, '', loadLibrary());
      const preferred = new Set(answer.preference ? searchLibraryPlaces(answer.preference, '', choices).map(p => p.id) : []);
      choices.sort((a,b) => Number(preferred.has(b.id)) - Number(preferred.has(a.id)));
      const ids = choices.slice(0, 5).map(p=>p.id);
      const text = ids.length ? 'Gợi ý cho buổi chiều. Hãy kiểm tra giờ trước khi xếp lịch.' :
        'Chưa tìm thấy nơi đủ căn cứ. Bạn muốn thử hoạt động nào khác?';
      if (!await save(chat => JSON.stringify(chat?.clarification) === JSON.stringify(form) && ({
        ...chat, clarification:null, messages:[...chat.messages,
          {author:'you',text:[answer.query,answer.preference].filter(Boolean).join(' · ')},
          {author:'demo',text,choices:ids,groundedRecommendation:true}],
      }))) composer.showError(stale);
    } else if (!await save(chat => JSON.stringify(chat?.clarification) === JSON.stringify(form) && { ...chat, clarification:answer.form }))
      composer.showError(stale);
    history.scrollTop = history.scrollHeight;
  }

  let rendered;
  function state() {
    return { messages: [], ...getTrip().conversation };
  }

  function refreshAgentReceipt() {
    const trip = getTrip();
    if (!trip || !isActive() || requests.has(trip.id)) return;
    const latest = readTrip(trip.id);
    if (!chatNeedsRefresh(trip, latest)) return;
    refresh(latest);
  }

  window.addEventListener('storage', (event) => {
    const id = getTrip()?.id;
    if (event.key !== tripStoragePrefix + id) return;
    const turn = requests.get(id);
    const latest = readTrip(id);
    if (turn && (turn.snapshot.epoch !== (latest?.agentModeRevision ?? 0) ||
        turn.claimed && latest?.conversation?.agent?.turnId !== turn.agentTurnId)) {
      requests.delete(id);
      refresh(latest);
      return;
    }
    refreshAgentReceipt();
  });

  window.addEventListener('hashchange', () => {
    for (const [id, turn] of requests) {
      if (location.hash === '#trip/' + id) continue;
      requests.delete(id);
      if (turn.agentTurnId) releaseTurn(id, turn.agentTurnId);
    }
  });

  function render() {
    const trip = getTrip();
    if (!trip) return;
    const chat = state();
    composer.render();
    mode.value = executionMode(trip);
    mode.disabled = switching || !allowAutoSave;
    const question = chat.clarification;
    const key = JSON.stringify([trip.id, question]);
    if (key !== questionKey) {
      renderQuestion($('chat-question'), question, result => answerQuestion(question, result));
      questionKey = key;
    }
    const pending = requests.has(trip.id);
    send.disabled = pending || switching;
    $('calendar-apply-proposal').disabled = pending || switching || !allowAutoSave;
    input.readOnly = pending;
    const live = requests.get(trip.id);
    const messages = live && !chat.messages.some(entry => entry.progressId === live.progressId)
      ? [...chat.messages, live] : chat.messages;
    const context = getCalendar().events.find(({ id }) => id === chat.contextId);
    $('calendar-chat-trip').textContent = trip.name;
    $('calendar-chat-welcome').hidden = !!chat.messages.length;
    $('calendar-chat-prompts').hidden = !!chat.messages.length;
    $('calendar-chat-context').hidden = !context;
    $('calendar-chat-context-name').textContent = context ? `Đang hỏi về “${context.title}”` : '';
    const signature = JSON.stringify([trip.id, messages, trip.draft.calendarUndoId, trip.wardIds, chat.agent?.turnId, pending]);
    if (signature !== rendered) {
      const nearEnd = history.scrollHeight - history.clientHeight - history.scrollTop < 80;
      const switchedTrip = rendered === undefined || !rendered.startsWith(`["${trip.id}",`);
      const agentPlaces = chat.messages.some((entry) => entry.agentPlaces?.length || entry.agentCards?.length)
        ? new Map(loadLibrary().map((place) => [place.id, place])) : null;
      rendered = signature;
      $('calendar-messages').replaceChildren(...messages.map((entry) => {
        const { author, attachmentName, choices, documentPlaces, sessions, undoId } = entry;
        const text = chatRecommendationText(entry, trip.wardIds, getCalendar());
        const row = document.createElement('li');
        row.className = author === 'you' ? 'calendar-message-user' : 'calendar-message-demo';
        const speaker = document.createElement('span');
        speaker.className = 'sr-only';
        speaker.textContent = author === 'you' ? 'Bạn: ' : 'Trợ lý: ';
        const body = document.createElement('p');
        if (entry.agentTurn) body.className = 'calendar-agent-reply';
        body.textContent = author === 'you' ? text : text.replace(/\bLibrary\b/g, 'Explore');
        if (author==='demo' && Array.isArray(entry.evidencePlaces)) renderEvidenceLinks(body,entry.evidencePlaces);
        row.append(speaker);
        if (attachmentName) {
          const attachment = document.createElement('p');
          attachment.className = 'chat-sent-document';
          attachment.textContent = attachmentName;
          attachment.title = attachmentName;
          row.append(attachment);
        }
        appendTopicCitations(body, entry.citations);
        if (body.hasChildNodes()) row.append(body);
        if (entry.progressId && entry.steps?.length) {
          const details = document.createElement('details');
          details.className = 'chat-progress';
          details.open = expanded.has(entry.progressId);
          const summary = document.createElement('summary');
          summary.textContent = progressLabels[entry.steps.at(-1)];
          const list = document.createElement('ol');
          for (const step of entry.steps) {
            const item = document.createElement('li');
            item.textContent = progressLabels[step];
            list.append(item);
          }
          details.append(summary, list);
          details.addEventListener('toggle', () => {
            if (!details.isConnected) return;
            if (details.open) expanded.add(entry.progressId);
            else expanded.delete(entry.progressId);
          });
          row.append(details);
        }
        if (entry.agentTurn === chat.agent?.turnId && chat.agent?.awaiting && !chat.agent.running) {
          for (const { label, text } of entry.prompts ?? []) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'text-button';
            button.dataset.agentAnswer = text;
            button.dataset.agentTurn = entry.agentTurn;
            button.textContent = label;
            button.disabled = pending;
            row.append(button);
          }
          for (const card of entry.agentCards ?? []) {
            const place = agentPlaces?.get(card.id);
            if (place) row.append(agentCard(place, card, trip.id, entry.agentTurn, pending));
          }
        }
        for (const id of entry.agentPlaces ?? []) {
          const place = agentPlaces?.get(id);
          if (!place) continue;
          const link = document.createElement('a');
          link.className = 'text-button chat-session-link';
          link.href = `#library/${encodeURIComponent(id)}?fromTrip=${encodeURIComponent(trip.id)}`;
          link.textContent = place.address ? `${place.name} · ${place.address}` : place.name;
          if (place.image) {
            link.classList.add('chat-place-with-image');
            link.prepend(libraryImage(place.image));
          }
          row.append(link);
        }
        for (const id of choices ?? []) {
          const item = places.find((place) => place.id === id);
          if (!item) continue;
          const button = document.createElement('button');
          button.className = 'text-button';
          button.type = 'button';
          button.dataset.chatPlace = id;
          button.textContent = item.name;
          if (item.image) {
            button.classList.add('chat-place-with-image');
            button.prepend(libraryImage(item.image));
          }
          row.append(button);
        }
        for (const id of sessions ?? []) {
          const session = eventSessionById[id];
          if (!session) continue;
          const link = document.createElement('a');
          link.className = 'text-button chat-session-link chat-event-link';
          link.href = eventLibraryHref({ sessionId: id, tripId: trip.id });
          const title = document.createElement('span');
          title.textContent = session.name;
          const time = document.createElement('span');
          time.textContent = sessionTimeLabel(session, true);
          const facts = document.createElement('small');
          facts.textContent = [placeById[session.placeId]?.name, sessionTicketLabel(session), sessionKind(session)].filter(Boolean).join(' · ');
          link.append(title, time, facts);
          row.append(link);
        }
        for (const id of documentPlaces ?? []) {
          const place = places.find((entry) => entry.id === id);
          if (!place) continue;
          const link = document.createElement('a');
          link.className = 'text-button chat-session-link';
          link.href = `#library/${place.id}`;
          link.textContent = place.name;
          row.append(link);
        }
        if (undoId && undoId === trip.draft.calendarUndoId) {
          const button = document.createElement('button');
          button.className = 'text-button';
          button.type = 'button';
          button.dataset.chatUndo = undoId;
          button.textContent = 'Hoàn tác';
          row.append(button);
        }
        return row;
      }));
      if (nearEnd || switchedTrip) history.scrollTop = history.scrollHeight;
    }
    const openingPreview = $('calendar-proposal').hidden && chat.proposal;
    $('calendar-proposal').hidden = !chat.proposal;
    $('calendar-apply-proposal').disabled ||= !chat.proposal?.snapshot;
    $('calendar-proposal-text').textContent = [chat.proposal?.label, chat.proposal?.impact].filter(Boolean).join(' ');
    $('calendar-proposal-error').textContent = chat.proposal?.feedback ?? '';
    $('calendar-apply-proposal').textContent = chat.proposal?.operation?.undoId ? 'Xác nhận hoàn tác' : 'Áp dụng vào nháp';
    if (openingPreview) history.scrollTop = history.scrollHeight;
  }

  function resultIssue(result) {
    return result.error ?? result.issues?.map(({ message }) => message).join(' ') ?? '';
  }

  function proposalImpact(result) {
    if (!result.costs) return '';
    const event = result.event ?? result.previousEvent;
    const timing = event && `${momentLabel(event.start)} → ${momentLabel(event.end)}.`;
    const people = result.participants;
    const budget = result.budget;
    const impact = !result.costs.total && result.costs.missingCostCount
      ? 'Chưa đủ giá để tính tổng chi phí.' : costImpact(result.beforeCosts, result.costs, people, people, budget);
    return [timing, impact,
      ...legImpact(result.beforeLegs, result.afterLegs), result.opening].filter(Boolean).join(' ');
  }

  const vnd = new Intl.NumberFormat('vi-VN');
  function agentCard(place, card, tripId, turnId, pending) {
    const item = document.createElement('div');
    item.className = 'calendar-agent-choice';
    const name = document.createElement('strong');
    name.textContent = place.name;
    const detail = document.createElement('small');
    const cost = place.cost == null ? 'Chưa có giá' : place.cost === 0 ? 'Miễn phí' : `${vnd.format(place.cost)} ₫/người`;
    detail.textContent = [place.address, `${momentLabel(card.start)} đến ${timeOf(card.end)}`, cost].filter(Boolean).join(' · ');
    const link = document.createElement('a');
    link.className = 'back-link';
    link.href = `#library/${encodeURIComponent(place.id)}?fromTrip=${encodeURIComponent(tripId)}`;
    link.textContent = 'Chi tiết địa điểm';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'text-button';
    button.dataset.agentAnswer = card.text;
    button.dataset.agentTurn = turnId;
    button.dataset.agentName = place.name;
    button.textContent = `Chọn ${place.name}`;
    button.disabled = pending;
    if (place.image) item.append(libraryImage(place.image));
    item.append(name, detail, link);
    const citations = card.citations?.filter(({ sourceUrl, kind, label, basis }) => place.topicEvidence?.some((fact) =>
      fact.sourceUrl === sourceUrl && fact.kind === kind && fact.label === label && fact.basis === basis));
    if (citations?.length) {
      appendTopicCitations(item, citations.map((citation) => ({ ...citation, name: undefined })));
    } else if (place.sources?.length) {
      const source = document.createElement('a');
      source.className = 'back-link';
      source.href = place.sources[0].url;
      source.textContent = place.sources[0].title || `Nguồn · ${place.name}`;
      item.append(source);
    }
    item.append(button);
    return item;
  }

  async function sendAgentMessage(message, trip, chat, requestOptions, selection, turn, progress) {
    const current = readTrip(trip.id);
    if (!current) return;
    if (turn.analysis && (current.conversation?.memory?.revision ?? 0) !== turn.intentRevision) return refresh(current);
    if ((appliesAdvice(message) || turn.routing.adviceIndex !== undefined || turn.routing.trialMinute !== undefined) &&
        chat.agent?.turnId !== current.conversation?.agent?.turnId) {
      refresh(current);
      return;
    }
    if (selection && (selection.turnId !== current.conversation?.agent?.turnId || current.conversation.agent.running)) {
      refresh(current);
      return;
    }
    const conversation = { ...chat, ...current.conversation };
    const agent = beginTripAgent(trip.id, message, !turn.readIntent && (turn.routing?.browse || turn.routing?.reason === 'preview_plan') ? null : conversation.agent, calendarOf(current.draft), {
      allowAutoSave: allowAutoSave && !turn.routing?.readOnly, memory: conversationState(current), readIntent:turn.readIntent, trialMinute:turn.routing.trialMinute });
    if (turn.routing?.browse && !agent.inquiry) agent.browse = true;
    if (turn.routing?.readOnly && agent.autoSave && !agent.inquiry) agent.autoSave = false;
    if (turn.analysis) {
      agent.requestId = turn.requestId;
      agent.level = turn.analysis.level;
      agent.usage = turn.analysis.usage;
      agent.autoSave = false;
    }
    if (conversation.agent?.awaiting && conversation.agent.requestId === agent.requestId &&
        !agent.inquiry && !appliesAdvice(message)) {
      agent.toolsUsed = conversation.agent.toolsUsed;
      // Preserve the orchestrator's multi-step classification after a choice.
      if (conversation.agent.level === 'multi') agent.level = 'multi';
    }
    turn.agentTurnId = agent.turnId;
    turn.requestId = agent.requestId;
    let storageFailed = false;
    let completed = false;
    const activeTripId = () => requests.get(trip.id) === turn && isActive() && getTrip()?.id;
    const persist = async (update) => {
      if (activeTripId() !== trip.id) return false;
      let accepted = false;
      const saved = await save((latest) => {
        if (activeTripId() !== trip.id) return null;
        const value = update({ messages: [], ...latest });
        accepted = Boolean(value);
        return value;
      });
      if (accepted && !saved) storageFailed = true;
      if (!accepted && activeTripId() === trip.id) refresh(readTrip(trip.id));
      return saved;
    };
    try {
      if (!await persist((latest) => (!turn.analysis || (latest.memory?.revision ?? 0) === turn.intentRevision) &&
        latest.agent?.turnId === conversation.agent?.turnId &&
        { ...latest, agent, proposal: null, visitEdit: null, clarification: null })) return;
      turn.claimed = true;
      const result = await runTripAgent({ state: agent, activeTripId, getTrip: readTrip,
        refreshCatalog: () => refreshAgentLibrary([], undefined, { forSearch: true }),
        model: requestOptions, onProgress: progress,
        onTool: (toolsUsed) => persist((latest) => latest.agent?.turnId === agent.turnId && latest.agent.toolsUsed < toolsUsed &&
          { ...latest, agent: { ...latest.agent, toolsUsed } }),
      });
      if (storageFailed || result.discarded || activeTripId() !== trip.id) return;
      if (!stillCurrent(readTrip(trip.id), turn.snapshot)) {
        await persist(latest => latest.agent?.turnId === agent.turnId && { ...latest, agent:null,
          messages:[...latest.messages,messageProgress(turn,'done'),{author:'demo',text:stale}] });
        refresh(readTrip(trip.id));
        return composer.showError(stale);
      }
      const needsChoice = agent.inquiry ? !agent.inquiry.target : result.state?.awaiting || result.state?.chooseAdvice;
      if (result.state?.adviceOptions?.some(o=>o.preview) && !agent.inquiry) result.state.adviceSnapshot = turn.snapshot;
      const outcome = needsChoice || result.plan ? 'choice' : 'done';
      const reply = { author: 'demo', text: result.reply, groundedRecommendation: true,
        ...(agent.inquiry && result.state?.focusId && !result.citations?.length && result.reply.includes('https://') &&
          {evidencePlaces:[result.state.focusId]}),
        citations: result.citations, agentPlaces: result.choices, agentCards: result.cards, prompts: result.prompts, agentTurn: agent.turnId };
      const record = (latest, entry) => ({ ...latest, agent: result.state && { ...result.state, toolsUsed: latest.agent.toolsUsed },
        proposal: null, messages: [
        ...(latest.messages ?? []), messageProgress(turn, entry.undoId ? 'saved' : outcome), entry,
      ] });
      if (result.plan && !turn.routing?.readOnly) {
        // The approved identity came from the read-only list. Only the local
        // calendar trial can supply its time and impact for storage replay.
        if (agent.browsePick) {
          const picks = result.plan.selections;
          if (picks.length !== 1 || picks[0].id !== agent.browsePick.id ||
              !await persist(latest => latest.agent?.turnId === agent.turnId &&
                latest.agent.browsePick?.id === picks[0].id &&
                { ...latest, agent:{...result.state, toolsUsed:latest.agent.toolsUsed, running:true} })) return;
        }
        const direct = mayAutoApply(turn, Boolean(selection));
        if (!direct || result.plan.steps.length !== 1) {
          const proposal = { snapshot:turn.snapshot, operation:{plan:result.plan},
            label:'Thêm ' + result.plan.steps.length + ' lượt vào nháp.', impact:result.reply };
          if (await persist(latest => latest.agent?.turnId === agent.turnId && {
            ...record(latest,{...reply,text:'Đã kiểm tra phương án. Hãy xem trước khi áp dụng.'}), proposal,
            agent:{...latest.agent,running:false},
          })) composer.clear();
          return;
        }
        const permission = { snapshot:turn.snapshot, direct, active:()=>activeTripId() === trip.id };
        progress('saving');
        const saved = await applyAgent(trip.id, result.plan, { activeTripId, permission, withConversation: (latest, receipt) =>
          record(latest, { ...reply, text: `Đã lưu ${receipt.added.length} lượt ghé vào nháp.\n${reply.text}`, undoId: receipt.undoId }) });
        if (activeTripId() !== trip.id) return;
        if (saved.storageFailed) { storageFailed = true; return; }
        if (!saved.trip) {
          const reason = saved.reason ?? (saved.retry ? 'Lịch nháp hoặc dữ kiện Library vừa thay đổi.' :
            'Lựa chọn này đã thay đổi ở một lượt chat khác.');
          const stage = saved.stage === undefined ? '' : `Mục ${saved.stage + 1} · ${result.state.stages[saved.stage]}. `;
          if (saved.stage !== undefined) result.state.picks[saved.stage] = null;
          result.state.awaiting = { type: 'retry', stage: saved.stage };
          const next = saved.stage === undefined ? 'Hãy kiểm tra lại phương án trước khi lưu.' : 'Bấm Kiểm tra lại để chọn lại mục này.';
          if (!await persist((latest) => latest.agent?.turnId === agent.turnId &&
            record(latest, { ...reply, text: `${stage}${reason} ${next}`, citations: [], agentPlaces: [],
              prompts: [{ label: 'Kiểm tra lại', text: 'Kiểm tra lại' }] }))) return;
        }
      } else if (!await persist((latest) => latest.agent?.turnId === agent.turnId && record(latest, reply))) return;
      history.scrollTop = history.scrollHeight;
      composer.clear();
      completed = true;
    } finally {
      if (activeTripId() === trip.id) {
        refreshAgentReceipt();
        render();
        if (storageFailed) composer.showError(saveError);
        if (completed) {
          const target = selection && $('calendar-messages').lastElementChild?.querySelector('p');
          if (target) target.tabIndex = -1;
          (target || input).focus({ preventScroll: true });
        }
      }
    }
  }

  async function sendMessage(message, selection, fromStep = false) {
    const trip = getTrip();
    if (switching || requests.has(trip.id)) return;
    const latest = readTrip(trip.id);
    const started = typing?.tripId === trip.id ? typing : null;
    const origin = started?.snapshot ?? executionSnapshot(trip, 'send');
    typing = null;
    if (!stillCurrent(latest, origin) ||
        (started && started.proposalId !== latest.conversation?.proposal?.snapshot?.id)) {
      refresh(latest);
      return composer.showError(stale);
    }
    const attachment = composer.attachment();
    if (composer.isReading()) return composer.showError('Đang đọc tài liệu. Hãy gửi khi tên tệp xuất hiện.');
    if (!message && !attachment) return;
    const turn = { author: 'you', text: selection?.name ? `Chọn ${selection.name}` : message,
      progressId: crypto.randomUUID(), steps: ['analyze'] };
    Object.defineProperties(turn, {
      snapshot:{value:executionSnapshot(trip,turn.progressId)}, fromStep:{value:fromStep},
    });
    requests.set(trip.id, turn);
    const progress = (step) => {
      if (requests.get(trip.id) !== turn || getTrip()?.id !== trip.id || !isActive()) return;
      if (turn.agentTurnId && readTrip(trip.id)?.conversation?.agent?.turnId !== turn.agentTurnId) return;
      if (turn.steps.at(-1) !== step) turn.steps.push(step);
      render();
    };
    render();
    try {
      await processMessage(message, selection, trip, attachment, turn, progress);
    } catch {
      if (requests.get(trip.id) === turn && isActive() && getTrip()?.id === trip.id) composer.showError('Chưa hoàn tất yêu cầu. Hãy thử gửi lại.');
    } finally {
      if (requests.get(trip.id) === turn) {
        requests.delete(trip.id);
        if (turn.claimed && readTrip(trip.id)?.conversation?.agent?.running) {
          const released = await releaseTurn(trip.id, turn.agentTurnId);
          if (released) refresh(released);
        }
      }
      if (isActive() && getTrip()?.id === trip.id) render();
    }
  }

  async function processMessage(message, selection, trip, attachment, turn, progress) {
    const chat = state();
    const calendar = getCalendar();
    const memory = conversationState(trip);
    const visits = calendar?.events.filter(e => e.placeId) ?? [];
    const decision = routeChat(message, memory, { visits, proposal:!!chat.proposal, available: activeChatModel(getModels(), chat.modelId).provider !== 'demo' });
    const { input: parsed, ...routing } = decision;
    turn.routing = routing;
    const localReply = async (text, cancel = false, extra = {}, agentPlaces) => {
      if (!isActive() || requests.get(trip.id) !== turn || getTrip()?.id !== trip.id) return;
      const saved = await save(current => {
        if (requests.get(trip.id) !== turn || !stillCurrent(readTrip(trip.id),turn.snapshot)) return null;
        if (turn.intentRevision !== undefined && (current?.memory?.revision ?? 0) !== turn.intentRevision) return null;
        // Tool progress advances the revision without changing the pending request.
        const sameRun = chat.agent?.running && current?.agent?.running &&
          chat.agent.turnId && current.agent.turnId === chat.agent.turnId &&
          current.messages?.length === chat.messages.length;
        if (cancel && !sameRun && current?.memory?.revision !== chat.memory?.revision) return null;
        return { ...current, ...(cancel && { agent: null, proposal: null, visitEdit: null, clarification:null }), ...extra,
          messages: [...(current?.messages ?? []), messageProgress(turn, extra.proposal ? 'choice' : routing.requiresClarification ? 'clarify' : 'done'),
            { author: 'demo', text, agentPlaces, ...(agentPlaces && text.includes('https://') && {evidencePlaces:agentPlaces}) }] };
      });
      if (saved) composer.clear();
      else composer.showError('Hội thoại vừa thay đổi. Hãy kiểm tra lại.');
    };
    if (!attachment && !selection) {
      let { reason } = routing;
      if (reason === 'confirm_proposal') {
        if (!chat.proposal || turn.fromStep || !routing.writeEligible || routing.readOnly || routing.requiresClarification)
          return localReply('Hãy kiểm tra lại đề xuất trước khi xác nhận.');
        turn.confirmationRevision = chat.memory?.revision ?? 0;
        return applyProposal(turn,progress);
      }
      if (reason === 'review_proposal' || (chat.proposal && appliesAdvice(message))) {
        Object.assign(routing,{route:'clarify',reason:'review_proposal',readOnly:true,writeEligible:false,requiresClarification:true});
        return localReply('Bạn muốn áp dụng hay hủy đề xuất đang xem? Lịch nháp vẫn giữ nguyên.');
      }
      if (reason==='invalid_clock')
        return localReply('Giờ chưa rõ. Bạn muốn dời lượt nào và sang giờ nào?',true);
      if (reason==='visit_position')
        return localReply('Bạn muốn chỉnh lượt ghé thứ mấy tính từ đầu lịch nháp?',true);
      if (reason === 'repeat_visits') {
        Object.assign(routing,{readOnly:true,writeEligible:false});
        const groups = Map.groupBy(visits.toSorted((a,b)=>a.start-b.start),v=>v.placeId);
        const repeats = [...groups.values()].filter(group=>group.length>1);
        if (!repeats.length) return localReply('Chưa thấy hai lượt cùng địa điểm trong lịch nháp.');
        const details = repeats.map(group=>group[0].title + ' · ' + group.map(v=>momentLabel(v.start)).join(', '));
        const repeatGroup = {snapshot:turn.snapshot,ids:repeats.length===1 ? repeats[0].map(v=>v.id) : []};
        return localReply(['Mỗi lần ghé được giữ riêng. Mình giữ nguyên lịch.',...details].join('\n'),true,{repeatGroup});
      }
      if (reason === 'visit_time') {
        Object.assign(routing,{readOnly:true,writeEligible:false});
        const positions = ordinalMatches(parsed.search);
        const explicit = /\b(?:luot|trong lich|tren lich|tu dau lich)\b/.test(parsed.search);
        const word = routing.position ? String(routing.position) : positions.length===1 && positions[0][1];
        const target = !routing.ambiguous && word && (explicit || !memory.order?.ids?.length) &&
          resolveFrameVisit(positions[0]?.[0] ?? '',word,visits.toSorted((a,b)=>a.start-b.start),null,repeatScope(trip));
        routing.requiresClarification=!target;
        const reply=target ? target.title + ' · ' + momentLabel(target.start) + ' → ' + timeOf(target.end) :
          'Bạn muốn xem giờ của lượt thứ mấy trong lịch nháp?';
        return localReply((routing.withdrawEdit ? 'Mình giữ nguyên nháp. ' : '')+reply,!!routing.withdrawEdit);
      }
      const price=calendar && visitPrice(parsed,calendar);
      if (price || reason === 'confirm_policy' || reason === 'total_cost' ||
          (reason === 'edit' && !visits.length && /\b(?:diem|luot ghe|quan)\b/.test(parsed.search))) {
        Object.assign(routing,{route:'local',readOnly:true,writeEligible:false,requiresClarification:false});
        progress('read');
        if (reason === 'confirm_policy')
          return localReply('Chỉ bạn có thể chốt lịch. Hãy kiểm tra nháp rồi dùng nút chốt lịch.');
        if (price) {
          routing.reason='visit_price';
          if (price.ambiguous) return localReply('Bạn muốn kiểm tra giá vào ngày nào của chuyến?');
          if (!price.event) return localReply('Chưa xác định được lượt ăn uống trong lịch nháp. Bạn muốn hỏi điểm nào?');
        }
        if (reason === 'edit') return localReply('Lịch nháp chưa có lượt ghé nào để chỉnh. Bạn muốn tìm địa điểm nào?',true);
        if (!visits.length) return localReply('Nháp chưa có lượt ghé để tính chi phí.');
        const refreshed = await refreshAgentLibrary(visits.map(e=>e.placeId),undefined,{forSearch:true});
        if (refreshed.reason) return localReply(refreshed.reason);
        const catalog = Object.fromEntries(refreshed.library.filter(p=>!p.unavailable).map(p=>[p.id,p]));
        if (price) {
          const cost=calendarEventCost(price.event,undefined,catalog);
          return localReply(price.event.title+' · '+(cost==null ? 'Chưa xác minh giá trọn lượt.' : vnd.format(cost)+' ₫/người.'));
        }
        const {total,missingCostCount} = calendarCosts(calendar.events,undefined,catalog);
        if (routing.missingOnly) return localReply('Nháp có ' + missingCostCount + ' lượt chưa có giá trọn lượt.' +
          (missingCostCount ? ' Chưa thể xác nhận tổng chi phí.' : ''));
        const known = total || !missingCostCount ? 'Chi phí đã biết ' + vnd.format(total) + ' ₫/người.' : '';
        return localReply([known,missingCostCount && 'Còn ' + missingCostCount + ' lượt chưa có giá trọn lượt. Chưa thể xác nhận tổng chi phí.'].filter(Boolean).join(' '));
      }
      const currentAgent=chat.agent?.tripId===trip.id ? chat.agent : null;
      const showComparison = (comparison, notice='') => {
        // The pair can be referenced in later questions, never applied as a plan.
        const agent = comparison.ids && {tripId:trip.id, requestId:turn.requestId ?? crypto.randomUUID(),
          turnId:turn.progressId, level:'simple', stages:[], picks:[], autoSave:false,
          referenceOptions:comparison.referenceOptions,
          initialOptions:currentAgent?.initialOptions ?? currentAgent?.adviceOptions?.map(({id,name})=>({id,name}))};
        return localReply(notice + comparison.reply,true,{agent},comparison.ids);
      };
      // Resolve branch questions before discovery or a fallback edit. A
      // displayed order belongs to this request, never to another trip.
      const options=readOptions(parsed.search,currentAgent,memory.order?.ids);
      const clarification=branchClarification(parsed.search,currentAgent,places);
      const lookup=isExploreCatalog(places) && reason!=='cancel' &&
        (reason!=='negative' || !chat.proposal && !chat.visitEdit && readQuestion(message).excluded) &&
        (clarification ? currentAgent.pendingInquiry : exploreInquiry(parsed,calendar,places,options,currentAgent));
      if (lookup) {
        const compare=lookup==='pair';
        Object.assign(routing,{route:'local',reason:compare?'comparison':'inquiry',readOnly:true,writeEligible:false});
        if (!compare) {
          turn.readIntent=lookup;
          return sendAgentMessage(message,trip,chat,undefined,null,turn,progress);
        }
        progress('read');
        const fresh=await refreshAgentLibrary([],undefined,{forSearch:true});
        if (fresh.reason) return localReply(fresh.reason);
        const comparison=compareVisits(parsed,calendar,fresh.library,null,null,options,true);
        routing.requiresClarification=!comparison.ids;
        return showComparison(comparison);
      }
      if (reason === 'cancel') return localReply('Đã dừng yêu cầu. Lịch nháp được giữ nguyên.', true);
      if (reason === 'negative') return localReply('Mình sẽ giữ nguyên lịch nháp.', !/[?？]/u.test(message));
      if (routing.adviceIndex !== undefined) {
        const index = routing.adviceIndex;
        const option = chat.agent?.adviceOptions?.[index];
        if (!option?.preview || option.id !== memory.order?.ids?.[index] || chat.agent.turnId !== memory.order?.group)
          return localReply('Bạn muốn chọn phương án nào trong danh sách vừa xem?');
        if (!stillCurrent(trip,chat.agent.adviceSnapshot)) return localReply(stale,true);
        return sendAgentMessage('Lấy phương án ' + (index+1) + ' luôn',trip,chat,undefined,null,turn,progress);
      }
      if (chat.visitEdit && routing.reason === 'selection' && !stillCurrent(trip,chat.clarification?.snapshot))
        return localReply(stale, true);
      const continuation = timeReply(chat.clarification, message);
      if (continuation) {
        const current = readTrip(trip.id);
        if (!stillCurrent(current,chat.clarification.snapshot) ||
            current.conversation?.memory?.revision !== chat.memory?.revision) return localReply(stale,true);
        const edit = visitEdit(continuation,calendar,loadLibrary(),null,[],{visitId:memory.visitId,lastAddedId:memory.lastAddedId});
        const expected = chat.clarification.steps[chat.clarification.index].visitId;
        if (expected && edit?.command?.id!==expected) return localReply(stale,true);
        if (edit?.command?.type === 'move') {
          Object.assign(routing,{route:'local',reason:'edit',writeEligible:false,requiresClarification:false});
          return proposeOrRun({command:edit.command},edit.label,turn,progress,localReply,false);
        }
        return localReply(edit?.reply ?? 'Bạn muốn dời lượt ghé nào?',true,edit?.pending ? {
          visitEdit:edit.pending, clarification:editQuestion(turn.snapshot,edit.pending,calendar)
        } : {});
      }
      // A clock without the matching turn cannot complete a previous edit,
      // including after another tab changed mode and cleared the question.
      if (!chat.clarification && parsed.times.length===1 &&
          /^\d+h(?:\d\d)?(?: nhe)?$/.test(topicKey(parsed.parsed)))
        return localReply('Chưa có yêu cầu chỉnh giờ đang chờ. Bạn muốn dời lượt nào?',true);
      const trialMinute=chat.agent?.browse ? cardTrialMinute(parsed) : undefined;
      if (trialMinute!==undefined) {
        Object.assign(routing,{route:'local',reason:'consult',readOnly:true,writeEligible:false,requiresClarification:false,trialMinute});
        return sendAgentMessage(message,trip,chat,undefined,null,turn,progress);
      }
      if (parsed.times.length===1 && parsed.times[0].kind==='start' &&
          /^(?:them|dua|xep)\b/.test(parsed.search) && dayCount(calendar)===1) {
        const at = dayStart(calendar.start)+parsed.times[0].minutes;
        const busy = calendar.events.find(e=>e.fixed && e.start<=at && e.end>at);
        if (busy) {
          Object.assign(routing,{route:'local',readOnly:true,writeEligible:false});
          return localReply('Khung giờ này trùng với hẹn cố định “' + busy.title + '”. Mình giữ nguyên lịch.',true);
        }
      }
      const removal = removalPreview(parsed,chat.visitEdit,calendar);
      if (removal) {
        if (!stillCurrent(trip,chat.clarification?.snapshot)) return localReply(stale,true);
        Object.assign(routing,{route:'local',reason:'consult',readOnly:true,writeEligible:false,requiresClarification:false});
        progress('check');
        const result = preview({type:'remove',id:removal.id});
        return localReply(['Bỏ ' + removal.title,executionIssue(result) || proposalImpact(result),
          'Chỉ xem trước, chưa thay đổi nháp.'].join(' '),true);
      }
      const repeats=repeatScope(trip);
      const scopedOnly=ambiguousOccurrence(parsed,visits,repeats);
      const clockQuestion = !scopedOnly && !routing.readOnly && visits.length && missingTimeQuestion(turn.snapshot,parsed);
      // A position in search results identifies a branch, not a scheduled visit.
      if (chat.agent?.adviceOptions?.length && ordinalReferences(parsed.search).length &&
          /\b(?:bo|xoa|chuyen|lui|doi|thay) (?:quan|diem|cho)\b/.test(parsed.search)) {
        Object.assign(routing,{route:'clarify',reason:'edit',readOnly:true,writeEligible:false,requiresClarification:true});
        return localReply('Bạn muốn chỉnh lượt thứ mấy tính từ đầu lịch nháp? Thẻ vừa xem là gợi ý địa điểm.',true);
      }
      const clarifyEdit = comparisonEditQuestion(parsed.search,chat.agent?.referenceOptions,visits);
      if (clarifyEdit) {
        Object.assign(routing,{route:'clarify',reason:'edit',readOnly:true,writeEligible:false,requiresClarification:true});
        const pending = removalChoices(parsed,chat.agent?.referenceOptions,calendar);
        return localReply(clarifyEdit,true,pending ? {
          visitEdit:pending,clarification:editQuestion(turn.snapshot,pending,calendar)
        } : {});
      }
      if (clockQuestion) {
        Object.assign(routing,{route:'clarify',reason:'edit',readOnly:true,writeEligible:false,requiresClarification:true});
        // e.g. “dời điểm này” loses its focus when the question clears the agent.
        const step = clockQuestion.steps[0];
        const [word] = ordinalReferences(parsed.search);
        if (word) {
          const ordered = visits.toSorted((a,b)=>a.start-b.start);
          const visit = resolveVisitOrdinal(word,ordered,chat.agent?.referenceOptions);
          if (!visit || memory.order?.ids?.length && !chat.agent?.referenceOptions)
            return localReply('Bạn muốn dời lượt ghé thứ mấy trong lịch nháp?',true);
          if (visit.fixed) return localReply('Lượt này có giờ cố định. Bạn muốn chỉnh lượt nào khác?',true);
          step.visitId = visit.id;
          step.move = 'Dời lượt ghé thứ ' + (ordered.indexOf(visit)+1);
        }
        if (/ (?:nay|do)$/.test(topicKey(step.move))) {
          const targetId = chat.contextId ?? memory.visitId;
          const index = visits.toSorted((a,b)=>a.start-b.start).findIndex(e=>e.id===targetId);
          if (index<0 && (targetId || memory.placeId || visits.length!==1)) return localReply('Bạn muốn dời lượt ghé thứ mấy trong lịch nháp?',true);
          step.move = 'Dời lượt ghé thứ ' + (index<0 ? 1 : index+1);
        }
        progress('clarify');
        await localReply('Cần giờ mới để kiểm tra lịch.', true, {clarification:clockQuestion});
        history.scrollTop = history.scrollHeight;
        return;
      }
      if (/^(?:chieu nay|buoi chieu) (?:co gi|di dau(?: choi)?|lam gi)(?: vui| hay)?(?: hon)?(?: khong)?$/.test(parsed.search)) {
        progress('clarify');
        routing.requiresClarification = true;
        await localReply('Mình sẽ tìm theo sở thích của bạn.', true, {clarification:exploreQuestions(turn.snapshot)});
        history.scrollTop = history.scrollHeight;
        return;
      }
      const explore = isExploreCatalog(places);
      const plan = explore && previewPlan(parsed);
      if (plan) {
        Object.assign(routing, {route:'local', reason:'preview_plan', readOnly:true, writeEligible:false, requiresClarification:false});
        return sendAgentMessage(plan, trip, chat, undefined, null, turn, progress);
      }
      const walk = walkingQuestion(parsed,calendar);
      if (walk) {
        progress('read');
        Object.assign(routing, {route:'clarify', reason:'walking_leg', readOnly:true, writeEligible:false, requiresClarification:true});
        const query = walkingGoal(parsed);
        const agent = query && {tripId:trip.id,requestId:crypto.randomUUID(),turnId:turn.progressId,
          stages:[],picks:[],autoSave:false,level:'simple',walking:{query,snapshot:turn.snapshot}};
        return localReply(walk,true,agent ? {agent} : {});
      }
      const gap = explore && gapRequest(parsed);
      if (gap) {
        Object.assign(routing,{route:'local',reason:'gap_preview',readOnly:true,writeEligible:false,requiresClarification:false});
        if (gap.query==='hoat dong') {
          const prior = chat.agent?.walking;
          if (!prior || chat.messages.at(-2)?.progressId!==chat.agent.turnId)
            return localReply('Bạn muốn thêm hoạt động gì vào khoảng trống này?',true);
          if (!stillCurrent(trip,prior.snapshot)) return localReply(stale,true);
          gap.query = prior.query;
        }
        progress('find');
        const fresh = await refreshAgentLibrary(visits.map(e=>e.placeId),undefined,{forSearch:true});
        if (fresh.reason) return localReply(fresh.reason,true);
        progress('check');
        return localReply(gapPreview(gap,trip,fresh.library),true);
      }
      if (keepFirstReplacement(parsed.search) && !/[?？]/.test(message)) {
        reason = 'edit';
        Object.assign(routing, {route:'local', reason, readOnly:true, writeEligible:false, requiresClarification:false});
      }
      // The object of a change can be a search criterion regardless of how
      // the coarse router classified the verb. Require a fully parsed query.
      const refine = explore && chat.agent?.browse &&
        browseSlots(parsed,places,{refine:true});
      const discovery = explore && (refine || namedCard(parsed,places) || exploreIntent(parsed,{refining:chat.agent?.browse}) ||
        (routing.route==='fallback' && browseSlots(parsed,places)));
      const alternatives = discovery?.browse && lakeViewAlternatives(discovery.query, loadLibrary());
      if (alternatives) {
        progress('find');
        Object.assign(routing, {route:'clarify', reason:'lake_view', readOnly:true, writeEligible:false, requiresClarification:true});
        return localReply((alternatives.length ? 'Các nơi dưới đây có thông tin nhìn ra hồ, chưa xác minh sát bờ. ' : '') +
          'Bạn cần ở sát bờ hồ hay chỉ cần nhìn ra hồ?', true, {}, alternatives.map(p=>p.id));
      }
      if (discovery) {
        reason = 'search';
        Object.assign(routing, {route:'local', reason, readOnly:true, writeEligible:false,
          requiresClarification:false, browse:discovery.browse, criteria:exploreRequest(discovery.query, places)});
      } else if (reason === 'inquiry' && (memory.order?.ids?.length || chat.visitEdit)) {
        // Resolve an ordinal against the displayed group before asking again.
        Object.assign(routing,{route:'local',readOnly:true,writeEligible:false,requiresClarification:false});
      }
      if (reason === 'budget_unit' || reason === 'group_budget') {
        const {unit,amounts,minimum,people,scope} = parsed.budget;
        const group = unit==='group';
        if (amounts.length!==1 || minimum!=null || !amounts[0] || unit==='ambiguous')
          return localReply('Bạn muốn dùng một mức ngân sách nào, cho cả nhóm hay mỗi người?',true);
        const amount = vnd.format(amounts[0]) + ' ₫';
        if (!group) return localReply('Mức ' + amount + ' dành cho cả nhóm hay mỗi người?',true);
        // Keep the conversational group amount separate from the per-person draft.
        const agent = {tripId:trip.id,requestId:crypto.randomUUID(),turnId:turn.progressId,
          stages:[],picks:[],level:'simple',autoSave:false,constraints:[
            {field:'budget',value:amounts[0],unit:'group',stage:null,scope},
            ...(people ? [{field:'people',value:people,stage:null}] : [])
          ]};
        return localReply('Ngân sách ' + amount + ' cho cả nhóm' + (people ? ' ' + people + ' người' : '') +
          '. Chưa thể xác nhận đủ ngân sách khi thiếu giá trọn lượt. ' +
          (scope ? 'Bạn muốn kiểm tra địa điểm nào?' : 'Mức này tính cho cả chuyến hay riêng một hoạt động?'),true,{agent});
      }
      // Model output can narrow a local interpretation, never grant direct execution.
      const resolveRequest = (intent, context, notice = '') => {
        const edit = ordinalEdit(parsed, calendar, intent);
        const comparison = !edit && compareVisits(parsed, calendar, loadLibrary(), intent, context);
        if (!edit && !comparison) return;
        progress('read');
        routing.readOnly = true;
        routing.writeEligible = false;
        routing.requiresClarification = Boolean(edit && !edit.command && !edit.preview || comparison && !comparison.ids);
        if (turn.analysis) turn.analysis.waiting = routing.requiresClarification;
        const respond = (text, cancel, extra) => localReply(notice + text, cancel, extra, comparison?.ids);
        if (comparison) return showComparison(comparison,notice);
        if (edit.command) return proposeOrRun({command:edit.command}, edit.label, turn, progress, respond, false);
        if (edit.preview) {
          progress('check');
          const result = preview(edit.preview);
          return respond([edit.reply, executionIssue(result) || 'Có thể thực hiện.', proposalImpact(result)].join(' '), true);
        }
        return respond(edit.reply, true);
      };
      const showSemantic = async (frame,intent,localPair) => {
        // Only a locally resolved pair can enter review. Model frames stay read-only.
        Object.assign(routing,{readOnly:true,writeEligible:false});
        const fresh = await refreshAgentLibrary(visits.map(e=>e.placeId),undefined,{forSearch:true});
        if (fresh.reason) return localReply(fresh.reason,true);
        const catalog = Object.fromEntries(fresh.library.map(p=>[p.id,p]));
        const current = readTrip(trip.id);
        if (!current || !stillCurrent(current,turn.snapshot)) return;
        const checked = inspect(frame,current,intent,catalog);
        turn.analysis.semantic = checked.status;
        if (checked.status==='browse') {
          routing.browse=true;
          routing.criteria=exploreRequest(checked.query,fresh.library);
          routing.requiresClarification=false;
          return sendAgentMessage('Tìm '+checked.query,trip,chat,undefined,null,turn,progress);
        }
        if (checked.status==='hours') {
          const position=visits.toSorted((a,b)=>a.start-b.start).findIndex(e=>e.id===checked.visit)+1;
          routing.requiresClarification=false;
          return sendAgentMessage('Giờ mở cửa lượt ghé thứ '+position+' trong lịch?',trip,chat,undefined,null,turn,progress);
        }
        if (checked.status==='read') {
          const pair = checked.branches.map(id=>visits.find(e=>e.placeId===id));
          const attribute = [/\b(?:gia|re hon|dat hon)\b/.test(parsed.search) && 'gia',
            parsed.search.includes('cho ngoi') && 'cho ngoi'].filter(Boolean).join(' ');
          if (attribute && pair.every(e=>e && visits.filter(v=>v.placeId===e.placeId).length===1)) {
            routing.requiresClarification = false;
            return showComparison(describePair(parsed,pair,fresh.library,attribute));
          }
        }
        if (checked.status==='simulated') {
          const event = visits.find(e=>e.id===checked.visit);
          const verb = checked.op==='move' ? 'Dời' : 'Bỏ';
          const command = {type:checked.op,id:event.id};
          if (checked.op==='move') command.start = dayStart(event.start)+checked.minute;
          if (localPair && checked.op==='move' && localPair.move.id===event.id) {
            const describe = visit => visit.title+' ('+momentLabel(visit.start)+')';
            const held=[localPair.keep,...(localPair.others ?? [])];
            const label = 'Dời '+describe(event)+'. Giữ nguyên '+held.map(describe).join(', ')+'.';
            Object.assign(routing,{route:'local',reason:'edit',requiresClarification:false});
            return proposeOrRun({command},label,turn,progress,localReply,false);
          }
          progress('check');
          const trial = preview(command);
          routing.requiresClarification = false;
          return localReply([verb,event.title,executionIssue(trial) || proposalImpact(trial),
            'Chỉ xem trước, chưa thay đổi nháp.'].join(' '),true);
        }
        if (checked.reason==='simulation' && checked.issue)
          return localReply(checked.issue+' Mình giữ nguyên nháp. Bạn muốn thử giờ khác không?',true);
        const prompts = {time:'Bạn muốn dời sang mấy giờ?',day:'Bạn muốn đi ngày nào?',
          unit:'Ngân sách cho cả nhóm hay mỗi người?',simulation:'Lịch có xung đột hoặc thiếu dữ kiện. Bạn muốn thử giờ khác không?',
          fixed:'Lượt này cố định. Bạn muốn chỉnh lượt nào khác?'};
        return localReply(prompts[checked.reason] ?? prompts[intent.missing?.[0]] ??
          'Bạn muốn xem hoặc chỉnh lượt ghé nào trong lịch nháp?',true);
      };
      // Bind local slots before a coarse reference route asks a redundant
      // question. The experimental model route must remain shadow-only.
      if (!discovery && visits.length && !(ai.previewOnly && routing.route==='llm_intent')) {
        const local = localVisitTurn(parsed,calendar,routing,memory,turn.fromStep,repeats);
        if (local?.frame) {
          turn.analysis={parser:'local-slots'};
          Object.assign(routing,{route:'local',reason:'consult',readOnly:true,writeEligible:false});
          return showSemantic(capture(trip,message),local.frame,local.pair);
        }
        if (local) {
          const clarify=local.reason || (local.needsPreview && !matchesMovePreview(trip,local.command));
          Object.assign(routing,{route:clarify?'clarify':'local',reason:local.question?'consult':'edit',
            readOnly:true,writeEligible:false,requiresClarification:!!clarify});
          if (local.reason==='position')
            return localReply('Nháp có '+local.count+' lượt ghé có địa điểm. Bạn muốn chỉnh lượt thứ mấy?',true);
          if (local.reason==='acknowledgement')
            return localReply(parsed.times.length ?
              'Mình chưa đổi nháp. Cần kiểm tra thêm điều kiện nào trước khi dời lượt ghé?' :
              'Mình vẫn giữ nguyên nháp. Bạn muốn dời lượt nào? Hãy nêu cả giờ mới để mình kiểm tra.',true);
          if (local.reason==='fixed') return localReply('Lượt này có giờ cố định. Bạn muốn chỉnh lượt nào khác?',true);
          if (local.reason==='day') return localReply('Bạn muốn dời lượt của ngày nào?',true);
          if (clarify) return localReply('Lượt hoặc giờ chưa khớp với lần xem trước. Bạn muốn thử lại lượt nào và lúc mấy giờ?',true);
          const label = 'Dời '+local.event.title+' ('+momentLabel(local.event.start)+')';
          progress('check');
          if (local.question) {
            const trial = preview(local.command);
            const issue = executionIssue(trial);
            const movePreview = issue ? null : {snapshot:turn.snapshot,command:local.command};
            return localReply([label,issue || proposalImpact(trial),
              'Chỉ xem trước, chưa thay đổi nháp.'].join(' '),true,{movePreview});
          }
          return proposeOrRun({command:local.command},label,turn,progress,localReply,false);
        }
        if (reason==='reference' && (!memory.order?.ids?.length || parsed.search.includes('trong lich'))) {
          const comparison = compareVisits(parsed,calendar,loadLibrary());
          if (comparison) {
            Object.assign(routing,{route:'local',readOnly:true,writeEligible:false,requiresClarification:!comparison.ids});
            return showComparison(comparison);
          }
        }
      }
      if (scopedOnly) {
        Object.assign(routing,{route:'clarify',reason:'visit_position',readOnly:true,writeEligible:false,requiresClarification:true});
        return localReply('Bạn muốn nói tới lượt ghé thứ mấy tính từ đầu lịch nháp?',true);
      }
      if (explore && !discovery && reason==='reference') {
        const inquiry = featureInquiry(parsed,places);
        if (inquiry) {
          Object.assign(routing,{route:'local',reason:'inquiry',readOnly:true,writeEligible:false,requiresClarification:false});
          return sendAgentMessage(inquiry,trip,chat,undefined,null,turn,progress);
        }
      }
      if (routing.route === 'clarify' && !['undo','edit'].includes(reason))
        return localReply(reason === 'selection' || reason === 'apply' ? 'Bạn muốn chọn phương án nào?' : 'Bạn muốn hỏi địa điểm nào?');
      // Extended or multi-clause forms go through the confirmation-only path.
      if (routing.route === 'fallback' || reason === 'edit' &&
          /\b(?:giu|de nguyen|dum|gium|lan ghe)\b/.test(parsed.search)) {
        const response = resolveRequest();
        if (response) return response;
      }
      if (routing.route === 'llm_intent') {
        routing.readOnly = true;
        routing.requiresClarification = true;
        progress('context');
        let context;
        try { context = intentContext(trip, message); } catch { /* ask for a smaller, safe message */ }
        if (!safeContext(context, trip.id)) return localReply('Bạn gửi lại yêu cầu ngắn hơn và bỏ thông tin riêng tư nhé.');
        const previous = chat.memory?.tripId === trip.id ? chat.messages.at(-2)?.analysis : null;
        const continuing = memory.pending || previous?.waiting;
        turn.requestId = previous?.waiting && previous.requestId ||
          continuing && memory.requestId || crypto.randomUUID();
        const level = continuing && (previous?.level || chat.agent?.level) ||
          (['multiple_constraints','multiple_intents'].includes(reason) ? 'multi' : 'simple');
        const agent = { tripId: trip.id, requestId: turn.requestId, turnId: turn.progressId, level };
        const frame = capture(trip,message);
        const snapshot = JSON.stringify([trip.draft, trip.conversation]);
        turn.intentRevision = chat.memory?.revision ?? 0;
        const reasoningEffort = composer.reasoningEffort();
        progress('intent');
        const previewOnly = ai.previewOnly;
        const result = await ai.options({ task: 'intent', context, agent, reasoningEffort });
        const latest = readTrip(trip.id);
        if (!latest || requests.get(trip.id) !== turn || !isActive() || getTrip()?.id !== trip.id ||
            JSON.stringify([latest.draft, latest.conversation]) !== snapshot) {
          if (latest && isActive() && getTrip()?.id === trip.id) refresh(latest);
          return;
        }
        const intent = result.intent;
        if (intent) progress('validate');
        turn.analysis = { requestId: turn.requestId, level, usage: result.usage };
        if (previewOnly && intent?.version !== 'shadow1') {
          routing.writeEligible = false;
          turn.analysis.semantic = 'stop';
          const limited = ['budget','attempt-limit','agent-turn'].includes(result.code);
          return localReply((limited ? 'Đã hết hạn mức AI.' : 'Chưa phân tích được yêu cầu.') +
            ' Mình giữ nguyên lịch. Bạn muốn xem trước thay đổi nào?',true);
        }
        if (intent?.version === 'shadow1') return showSemantic(frame,intent);
        if (!validIntent(intent, context)) {
          const limited = ['budget','attempt-limit','agent-turn'].includes(result.code);
          if (limited) progress('limit');
          progress('fallback');
          const notice = limited ? 'Đã hết hạn mức AI. ' : 'AI chưa phân tích được yêu cầu. ';
          return resolveRequest(undefined, context, notice) ??
            localReply(notice + 'Mình giữ nguyên lịch. Bạn nêu rõ địa điểm hoặc giờ cần xem nhé.', true);
        }
        turn.analysis.intent = intent;
        turn.analysis.waiting = true;
        const [action] = intent.intents;
        const field = intent.missing[0];
        const prompts = { conflict: 'Các điều kiện chưa khớp. Bạn muốn ưu tiên điều kiện nào?',
          time: 'Bạn muốn đi lúc mấy giờ?', day: 'Bạn muốn đi ngày nào?', people: 'Có bao nhiêu người đi?',
          scope: 'Mức này dành cho một người hay cả nhóm?', budget: 'Ngân sách của bạn là bao nhiêu?',
          target: 'Bạn muốn hỏi địa điểm hay lượt ghé nào?', source: 'Bạn muốn xem nguồn của thông tin nào?' };
        if (action === 'unknown' && field === 'intent') {
          progress('fallback');
          const fallback = resolveRequest();
          if (fallback) return fallback;
        }
        if (field || intent.mode === 'clarify' || action === 'unknown')
          return localReply(prompts[field] ?? 'Bạn muốn tìm địa điểm, hỏi thông tin hay chỉnh lịch?');
        const resolved = resolveRequest(intent, context);
        if (resolved) return resolved;
        if (intent.mode === 'execute' || intent.intents.some(i => ['add','replace','move','remove','cancel'].includes(i)))
          return localReply('Mình chưa sửa lịch. Bạn xác nhận thao tác và lượt ghé cụ thể nhé.');
        if (intent.intents.length > 1 || !['source','price','search','suggest'].includes(action))
          return localReply(action === 'compare' ? 'Bạn muốn đối chiếu giá hay vị trí trước?' :
            'Mình chưa xử lý trọn yêu cầu này. Bạn muốn xem phần nào trước?');
        const inquiry = ['source','price'].includes(action);
        if (inquiry && (!memory.placeId || intent.targets.some(t => t.kind !== 'source' && t.ref !== memory.placeId)))
          return localReply(prompts.target);
        if (intent.changes.some(x => x.operation !== 'add' || x.strength === 'excluded' || x.unit === 'group'))
          return localReply('Mình chưa thay đổi tiêu chí. Bạn muốn ưu tiên điều kiện nào trước?');
        turn.analysis.waiting = false;
        routing.requiresClarification = false;
        const query = inquiry ? (action === 'price' ? 'Giá bao nhiêu?' : 'Nguồn thông tin ở đâu?') :
          'Gợi ý ' + parsed.parsed;
        return sendAgentMessage(query, trip, chat, undefined, null, turn, progress);
      }
      if (reason === 'undo') {
        if (!memory.receiptId && !/^(?:hoan tac|undo)$/.test(parsed.search))
          return localReply('Mình chưa sửa lịch. Để khôi phục lần chỉnh tay gần nhất, hãy chọn Hoàn tác.');
        if (!memory.undoId) return localReply('Không có thay đổi phù hợp để hoàn tác.');
        progress('read');
        return proposeOrRun({undoId:memory.undoId}, 'Khôi phục lịch trước lần chỉnh sửa gần nhất.', turn, progress, localReply, true);
      }
      if (reason === 'multiple_intents' && /\b(?:dung|khong (?:doi|muon)|chua|giu|bo|doi|move)\b/u.test(parsed.intentKey))
        return localReply('Mình chưa sửa lịch. Bạn muốn điều chỉnh mục nào trước?');
      if (reason === 'consult' && !/^(?:neu .*ap dung|neu (?:doi|chuyen|lui|day)|co the doi|thu|xem truoc|cho xem) /u.test(parsed.search))
        return localReply('Mình chưa thay đổi nháp. Bạn muốn xem trước tác động lên lượt nào?');
      if (/\b(?:cho|quan) hien tai\b/u.test(parsed.search)) {
        const place = loadLibrary().find(p => p.id === memory.placeId);
        return localReply(place ? 'Địa điểm hiện tại là ' + place.name + '.' : 'Bạn muốn hỏi lượt ghé nào?');
      }
      message = discovery?.browse ? 'Tìm ' + discovery.query : discovery
        ? parsed.parsed.replace(/(?:phù hợp với|vừa với|phù hợp|vừa) lịch(?: trình)?(?: của (?:tôi|mình))?[.!?]?$/iu, '').trim()
        : parsed.offset && /^(?:som hon|muon hon) /u.test(parsed.search)
        ? 'Dời ' + parsed.parsed : parsed.parsed;
    }
    const references = memory.placeId && chat.agent ? [memory.placeId] : chat.agent?.tripId === trip.id
      ? (chat.agent.adviceOptions ?? chat.agent.picks ?? []).filter(Boolean).map(option => option.id) : [];
    const criteria = {};
    const tripCaps = {};
    const mealCaps = {};
    for (const receipt of Object.values(trip.agentReceipts ?? {})) {
      for (const [index, event] of (receipt?.added ?? []).entries()) {
        criteria[event.id] = receipt.criteria?.[index];
        tripCaps[event.id] = receipt.budgets?.trip?.cap;
        mealCaps[event.id] = receipt.budgets?.meals?.[index]?.cap;
      }
    }
    const previousEvents = trip.draft.calendarUndo?.events;
    const added = previousEvents && visits.filter(v=>!previousEvents.some(e=>e.id===v.id));
    const lastAddedId = added?.length === 1 ? added[0].id : !added?.length && memory.lastAddedId;
    const context = { criteria, mealCaps, visitId:chat.contextId ?? memory.visitId, lastAddedId, wardIds: trip.wardIds, check(event, place) {
      const result = preview({ type: 'edit', id: event.id,
        event: { placeId: place.id, title: place.name, category: placeCategory(place) } });
      if (result.error || result.issues.length) return false;
      const cap = tripCaps[event.id];
      if ((result.budget != null || cap != null) && place.cost == null) return false;
      return cap == null || result.costs.total <= cap;
    } };
    const hypothetical = reasonForPreview(message);
    const edit = !attachment && !routing.browse && calendar && visitEdit(hypothetical ?? message, calendar, loadLibrary(), chat.visitEdit, references, context);
    if (edit) {
      if (edit.command && (routing.readOnly || hypothetical))
        return localReply('Mình chưa thay đổi nháp.');
      progress('read');
      let feedback = edit.reply;
      if (edit.preview) {
        progress('check');
        const result = preview(edit.preview);
        feedback = [edit.reply, executionIssue(result) || 'Có thể thực hiện.', proposalImpact(result)].filter(Boolean).join(' ');
      }
      const revision = current => JSON.stringify([current?.visitEdit, current?.agent?.turnId, current?.messages?.length ?? 0]);
      const editRevision = revision(chat);
      if (!feedback && edit.command) {
        return proposeOrRun({command:edit.command}, edit.label, turn, progress, localReply,
          !chat.visitEdit && !chat.agent?.referenceOptions && !turn.analysis, {editRevision});
      }
      if (!isActive() || getTrip()?.id !== trip.id) return;
      const saved = await save(current => {
        if (revision(current) !== editRevision) return null;
        return { ...current, agent: null, proposal: null, visitEdit: edit.pending,
          clarification: edit.pending ? editQuestion(turn.snapshot, edit.pending, calendar) : null, messages: [
          ...(current?.messages ?? []), messageProgress(turn, edit.pending ? 'choice' : 'done'),
          { author: 'demo', text: edit.pending && feedback?.includes('Bạn chọn mục nào?')
            ? 'Chọn một mục để xem trước thay đổi.' : feedback },
        ] };
      });
      if (!saved) {
        refresh(readTrip(trip.id));
        return composer.showError('Chưa lưu được yêu cầu. Hãy xem lại hội thoại rồi gửi lại.');
      }
      composer.clear();
      history.scrollTop = history.scrollHeight;
      return;
    }
    const preferences = {
      wardIds: wards.filter(({ name }) => fold(message).includes(fold(name))).map(({ id }) => id),

      area: trip.wardIds === undefined
        ? areas.filter(({ id }) => (trip.planning?.answers?.area?.ids ?? trip.draft.form.areas).includes(id)).map(({ label }) => label).join(' ')
        : '',
      vibe: vibes.filter(({ id }) => (trip.planning?.answers?.vibe?.ids ?? trip.draft.form.vibes).includes(id)).map(({ label }) => label).join(' '),
      idea: experienceById[trip.savedExperienceIds[0]]?.name,
    };
    if (!preferences.wardIds.length) preferences.wardIds = trip.wardIds;
    const model = activeChatModel(getModels(), chat.modelId);
    const reasoningEffort = model.provider === 'openai' ? composer.reasoningEffort() : undefined;
    const requestOptions = model.provider === 'demo' ||
      (routing.route === 'local' && routing.reason !== 'search') ? undefined : async (input) => {
      // Keep freshness checks, but a singleton shortlist needs no ranking.
      if (input.task === 'chat' && input.candidates.length === 1) return {};
      progress('model');
      const result = await ai.options(reasoningEffort === undefined ? input : { ...input, reasoningEffort });
      if (result.notice && result.code !== 'agent-scope') {
        if (['attempt-limit', 'agent-turn', 'budget'].includes(result.code)) progress('limit');
        progress('fallback');
      }
      return result;
    };
    const slot = attachment ? null : workshopSlot(message, loadLibrary());
    const workshop = slot && { command: {type:'create',event:{...slot,id:crypto.randomUUID()}},
      label: slot.title + ' · Cần quán xác nhận chỗ.', direct:true, noModel:true,
      reply:'Khung dự kiến · ' + momentLabel(slot.start) + '–' + timeOf(slot.end) + ' · ' + slot.workshop.price.toLocaleString('vi-VN') + ' ₫/người. Cần quán xác nhận chỗ.',
      citations:[{kind:'topic',basis:'offer',sourceUrl:slot.workshop.sourceUrl,label:'Khung workshop tại chi nhánh'}] };
    const response = workshop ?? (attachment ? chatDocumentReply(message, attachment) : null) ??
      calendarDemoReply(message, calendar, chat.contextId, preferences);
    if (!workshop && !attachment && (routing.criteria || selection || isTripAgentMessage(message, chat.agent, response))) {
      return sendAgentMessage(message, trip, chat, requestOptions, selection, turn, progress);
    }
    if (response.clarify) {
      Object.assign(routing,{route:'clarify',reason:response.clarify,readOnly:true,writeEligible:false,requiresClarification:true});
      return localReply(response.reply,true);
    }
    let suggestions;
    const shortlist = !workshop && requestOptions && !attachment && chatOptionRequest(message,
      calendarDemoReply(message, calendar, chat.contextId, preferences, candidateLimit), trip, calendar, preferences.wardIds);
    if (shortlist) {
      suggestions = await requestOptions(shortlist);
      if (getTrip()?.id !== trip.id || !isActive()) return;
      if (JSON.stringify(getCalendar()) !== JSON.stringify(calendar) || JSON.stringify(optionContext(getTrip(), getCalendar(), { wardIds: preferences.wardIds })) !==
          JSON.stringify(shortlist.context) || state().contextId !== chat.contextId ||
          activeChatModel(getModels(), state().modelId).id !== model.id || composer.isReading() || composer.attachment() !== attachment) {
        return composer.showError('Chuyến vừa thay đổi. Tin nhắn vẫn còn để bạn gửi lại.');
      }
    }
    if (requests.get(trip.id) !== turn || !stillCurrent(readTrip(trip.id),turn.snapshot)) return;
    const latestChat = state();
    const messages = [...latestChat.messages, { ...turn,
      ...(attachment && { attachmentName: attachment.name }) }];
    const reply = (text, extras) => messages.push({ author: 'demo', text, ...extras });
    if (suggestions?.options) {
      if (response.sessions?.length && response.reply) reply(response.reply);
      const geography = wardPreference(preferences.wardIds);
      for (const { ids, reason, citations } of suggestions.options) {
        const choices = ids.filter((id) => !id.startsWith('session:'));
        const sessions = ids.filter((id) => id.startsWith('session:')).map((id) => id.slice('session:'.length));
        const wardNote = geography.note(recommendationLocations(choices, sessions));
        reply([`${model.label} · ${reason}`, wardNote].filter(Boolean).join(' '), { choices, sessions, citations, groundedRecommendation: true });
      }
    } else if (response.reply) {
      reply([suggestions?.notice, response.reply].filter(Boolean).join(' '),
        { choices: response.choices, sessions: response.sessions, documentPlaces: response.documentPlaces, citations: response.citations,
          groundedRecommendation: true });
    }
    if (response.consultation) {
      progress('check');
      const result = preview(response.consultation);
      const issue = resultIssue(result);
      reply([response.label, issue || 'Khung giờ này có thể xếp được.', proposalImpact(result)].filter(Boolean).join(' '));
    }
    if (response.command && !routing.readOnly && !attachment) {
      return proposeOrRun({command:response.command}, response.label, turn, progress, localReply,
        Boolean(response.direct && !workshop && !chat.agent?.referenceOptions), workshop ? {workshopRequest:message} : {});
    }
    if (response.command) reply('Mình chưa sửa lịch. Hãy gửi lệnh riêng nếu bạn muốn thay đổi.');
    messages[latestChat.messages.length].steps = [...turn.steps, 'done'];
    if (!await save((current) => ({ ...current, visitEdit: null, clarification:null, ...(current?.agent?.adviceOptions && { agent: null }), modelId: model.id,
      messages: [...(current?.messages ?? []), ...messages.slice(latestChat.messages.length)], proposal:null }))) return composer.showError(saveError);
    history.scrollTop = history.scrollHeight;
    composer.clear();
    input.focus({ preventScroll: true });
  }

  $('calendar-message-form').addEventListener('submit', (event) => {
    event.preventDefault();
    sendMessage(input.value.trim());
  });
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    sendMessage(input.value.trim());
  });
  $('calendar-chat-prompts').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const prompt = button.textContent.trim();
    if (!input.value && !composer.attachment() && !composer.isReading()) sendMessage(prompt);
    else {
      if (!input.value) {
        input.value = prompt;
        input.dispatchEvent(new Event('input'));
      }
      input.focus();
    }
  });
  $('calendar-clear-context').addEventListener('click', () => {
    save((chat) => ({ ...chat, contextId: null }));
    input.focus();
  });
  $('calendar-messages').addEventListener('click', async (event) => {
    const answer = event.target.closest('[data-agent-answer]');
    if (answer && !composer.attachment() && !composer.isReading()) {
      if (!input.value) sendMessage(answer.dataset.agentAnswer, { turnId: answer.dataset.agentTurn, name: answer.dataset.agentName });
      else input.focus();
      return;
    }
    const place = event.target.closest('[data-chat-place]');
    if (place) choosePlace(place.dataset.chatPlace, state().contextId);
    const button = event.target.closest('[data-chat-undo]');
    if (!button) return;
    if (button.dataset.chatUndo === getTrip().draft.calendarUndoId) await sendMessage('Hoàn tác');
    input.focus({ preventScroll: true });
  });
  $('calendar-dismiss-proposal').addEventListener('click', () => {
    const id = state().proposal?.snapshot?.id;
    save(chat => chat?.proposal?.snapshot?.id === id && { ...chat, proposal:null, agent:null, visitEdit:null, clarification:null });
    input.focus();
  });
  $('calendar-apply-proposal').addEventListener('click', () => applyProposal());

  async function proposeOrRun(operation, label, turn, progress, respond, direct, extra = {}) {
    if (!allowAutoSave) return respond('Hãy mở chuyến trên localhost hoặc HTTPS để sửa lịch.', true);
    const key = topicKey(turn.text);
    const last = state().lastVisitEdit;
    if (operation.command && last?.key === key && last.after === JSON.stringify(getCalendar()))
      return respond('Thao tác này đã được áp dụng.', true);
    const proposal = { operation, label, snapshot:turn.snapshot, key, ...extra };
    if (operation.command) {
      if (operation.command.id && getCalendar().events.some(e=>e.id === operation.command.id && e.fixed))
        return respond('Lượt này có giờ cố định. Hãy kiểm tra trên lịch.', true);
      progress('check');
      const result = preview(operation.command);
      const issue = executionIssue(result);
      if (issue) return respond(issue + ' Lịch được giữ nguyên. Bạn muốn thử giờ hoặc địa điểm khác?', true);
      proposal.fingerprint = result.fingerprint;
      proposal.sources = sourceSnapshot(getCalendar(), operation.command);
      proposal.impact = proposalImpact(result);
    }
    if (direct && mayAutoApply(turn))
      return execute(proposal, turn, progress, false);
    progress('choice');
    return respond('Hãy xem trước thay đổi trên nháp.', true, {proposal});
  }

  async function applyProposal(turn, progress = () => {}) {
    const proposal = state().proposal;
    if (!proposal || switching || !allowAutoSave) return;
    return execute(proposal, turn, progress, true);
  }

  async function execute(proposal, turn, progress, confirmed) {
    const {snapshot, operation} = proposal;
    const id = getTrip().id;
    const active = () => isActive() && !switching && getTrip()?.id === id &&
      (turn ? requests.get(id) === turn : !requests.has(id));
    const permission = { snapshot, confirmed, direct:!confirmed, active,
      ...(confirmed && turn && { confirmationRevision:turn.confirmationRevision }) };
    if (!active()) return;
    if (!stillCurrent(readTrip(id),snapshot)) {
      if (confirmed && snapshot) await save(chat => chat?.proposal?.snapshot?.id === snapshot.id &&
        { ...chat, proposal:null, agent:null, messages:[...chat.messages,{author:'demo',text:stale}] });
      refresh(readTrip(id));
      return composer.showError(stale);
    }
    if (proposal.workshopRequest) {
      const id = getTrip().id;
      const event = operation.command.event;
      progress('check');
      const fresh = await refreshAgentLibrary([event.placeId, ...getCalendar().events.map(e => e.placeId).filter(Boolean)]);
      if (getTrip()?.id !== id || !isActive() || state().proposal?.operation?.command?.event?.id !== event.id) return;
      const current = fresh.library && workshopSlot(proposal.workshopRequest, fresh.library);
      if (!current || JSON.stringify({...current,id:event.id}) !== JSON.stringify(event)) {
        await save(latest => ({...latest,proposal:null,messages:[...latest.messages,{author:'demo',text:fresh.reason || 'Nguồn workshop vừa đổi. Hãy kiểm tra lại khung lớp.'}]}));
        return;
      }
    }
    progress('saving');
    const messages = turn ? [messageProgress(turn, operation.undoId ? 'restored' : 'saved')] : [];
    function recorded(chat, receipt) {
      return { ...chat, proposal:null, agent:null, clarification:null, visitEdit:null,
        lastVisitEdit:receipt.calendar ? {key:proposal.key,after:JSON.stringify(receipt.calendar)} : null,
        messages:[...(chat?.messages ?? []),...messages,{author:'demo',text:proposal.label+' Đã cập nhật nháp.',undoId:receipt.undoId}] };
    }
    let result;
    if (operation.undoId) {
      result = {trip:await undo(operation.undoId,{...permission,messages})};
    } else if (operation.plan) {
      result = await applyAgent(id,operation.plan,{ permission, activeTripId:()=>active() ? id : null, withConversation:recorded });
    } else {
      result = await apply(operation.command,{ permission, sources:proposal.sources, expected:proposal.fingerprint,
        calendarVersion:JSON.stringify(getCalendar()), editRevision:confirmed ? undefined : proposal.editRevision,
        withConversation:(change,current)=>recorded(current,change) });
    }
    if (!active()) return;
    if (result.storageFailed) return composer.showError(saveError);
    if (result.trip) {
      if (turn) composer.clear();
      input.focus({preventScroll:true});
      return;
    }
    refresh(readTrip(id));
    const feedback = result.reason || resultIssue(result) || stale;
    if (!confirmed) return composer.showError(feedback);
    await save(chat=>chat?.proposal?.snapshot?.id === snapshot.id && { ...chat, proposal:null, agent:null,
      messages:[...chat.messages,{author:'demo',text:feedback+' Hãy kiểm tra lại trước khi gửi.'}] });
  }

  return { render };
}
