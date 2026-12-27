import { asksAddress, asksHours, ordinalMatches, visitPosition } from './chat-routing.js';
import { openingHours } from './planner.js';
import { agentLimits } from './agent-limits.js';
import { eggCoffeeClass, agentBudget, agentCriteria, agentDate, agentEvidence, agentSearch, agentTry, agentVisitImpact, agentWindow, budgetScopeAnswer,
  describeAgentRoute, draftContext, hasAgentDate, mealBudgetLabel, pickupRequest, readAgentBudgets, splitAgentStages } from './agent-schedule.js';
import { optionCitations } from './ai-options.js';
import { calendarCommand, calendarCosts, calendarOf, dateOf, momentLabel, orderedEvents, timeOf } from './calendar.js';
import { optionContext } from './calendar-options.js';
import { experienceById, libraryReadFailed, loadLibrary, placeById, vibes } from './data.js';
import { matchesTopic, topicKey, topicBasisLabels, placeDecision } from './library-topics.js';

const newPlanningRequest = /^(?:xep|lap lich|len lich|tim|goi y|tu van|tham khao|lay|chon)\b|\b(?:xep giup|lap lich|len lich|goi y|co kip)\b/u;
const restartPlanning = /^(?:xep|lap lich|len lich)\b/u;
const consultation = /^(?:neu|gia su|lieu|tu van|tham khao)\b|\b(?:co kip|hop khong|duoc khong)\b/u;
const legacyEdit = /^(?:(?:hay|vui long|nho|minh muon|toi muon) )*(?:dung |khong )?(?:them|tao|xoa|bo su kien|doi|dich|thay|gan)\b/u;
const tripReferences = /(?:#trip\/|\b(?:tripid|trip-id|id chuyến|chuyến id)\s*[:=]?\s*|\bchuyến\s+(?=[a-f0-9]{32}\b))([a-z0-9-]+)/giu;
const initialOptions = ['Thư thả', 'Văn hóa', 'Ăn ngon', 'Khác'].map((text) => ({ label: text, text }));
const cancelWords = /^(?:huy|bo qua yeu cau nay|dung lai)$/u;
const dinnerStage = /\b(?:bua toi|an toi|lau|nuong|pho|bun cha)\b/u;
const pickupMinutes = 5;

function planningIntent(message) {
  const text = topicKey(message);
  if (consultation.test(text) || /[?？]/u.test(message)) return false;
  const instruction = text.replace(/^(?:hay|minh muon|toi muon|vui long) /u, '');
  return restartPlanning.test(instruction) || /^(?:lay|chon)\b/u.test(instruction) &&
    (splitAgentStages(message).length > 1 || /\bvao lich\b/u.test(instruction));
}

function chosenOption(options, text) {
  text = text.replace(/\bdau tien\b/u, 'thu nhat');
  const ordinal = /^(?:chon )?(?:quan|cho|muc|phuong an) (?:thu )?(nhat|hai|ba|[1-9])(?: nhe)?$/u.exec(text);
  if (ordinal) return options[({'nhat': 1, hai: 2, ba: 3}[ordinal[1]] ?? Number(ordinal[1])) - 1];
  const item = /^(?:chon )?(?:phuong an )?(\d+)$/u.exec(text);
  if (item) return options[Number(item[1]) - 1];
  const name = text.replace(/^(?:chon|lay|giu) /u, '');
  const matches = options.filter((option) => topicKey(option.name) === name);
  return matches.length === 1 ? matches[0] : undefined;
}

export function appliesAdvice(message) {
  return !/[?？]/u.test(message) && (/^dua vao (?:lich|nhap)(?: nhe| luon)?$/u.test(topicKey(message)) || /^(?:ap dung (?:phuong an|goi y) (?:do|nay)|(?:cho|dua) (?:cho|quan|diem) (?:nay|do) vao (?:lich|nhap))(?: luon| nhe)?$/u.test(topicKey(message)) || /^lay (?:phuong an|quan|cho) (?:do|nay) luon(?: di| nhe)?$/u.test(topicKey(message)) || /^(?:(?:hay|vui long) )?(?:(?:sap )?xep|ap dung|them) (?:(?:phuong an|quan|cho) (?:nay|do) )?vao (?:lich|nhap)(?: cua toi)?(?: luon)?(?: di)?$/u.test(topicKey(message)));
}

function workshopNote(place) {
  const urls = new Set(place?.topicEvidence?.filter((fact) => fact.kind === 'topic' && eggCoffeeClass(fact.label)).map(({ sourceUrl }) => sourceUrl));
  return place?.sources?.find(({ url, note }) => urls.has(url) && note)?.note;
}


function evidenceReply(place, text, workshop, previous) {
  const sources = place.sources ?? [];
  const facts = (place.topicEvidence ?? []).filter(f => sources.some(s => s.url === f.sourceUrl));
  const address = asksAddress(text);
  const feature = place.explore && facts.find(f=>f.kind==='vibe' && matchesTopic(text,f.label));
  const vibe = feature || /\b(?:vibe|view|khong gian|chup anh|yen tinh)\b/u.test(text);
  const price = /\b(?:gia|phi)\b/u.test(text);
  const activity = /\b(?:workshop|lop)\b/u.test(text) || workshop && !/\b(?:do uong|mon)\b/u.test(text);
  const kind = address ? 'address' : price && !activity ? 'price' : activity ? 'workshop' : vibe ? 'vibe' : 'topic';
  const missing = what => ({ evidenceRef: { placeId: place.id, kind, status: 'unknown' }, reply: place.name + ' · Chưa có nguồn xác minh ' + what + ' tại chi nhánh này.' });
  let fact;
  let source;
  const sameSource = previous?.placeId === place.id && !address && !price && !activity && !vibe &&
    /\b(?:(?:trang|bai|nguon) (?:do|nay)|bai nao|xac minh khi nao|doi chieu|chinh thuc)\b/u.test(text);
  if (sameSource) {
    source = sources.find(s => s.url === previous.sourceId);
    fact = facts.find(f => f.sourceUrl === source?.url && f.label === previous.label);
    if (previous.label && !fact) source = undefined;
  } else if (address) source = sources.find(s => s.supports?.includes('address'));
  else if (price && !activity) source = sources.find(s => s.supports?.includes('price'));
  else if (activity) fact = facts.find(f => eggCoffeeClass(f.label) &&
    (!price || sources.some(s => s.url === f.sourceUrl && /₫|VND/iu.test(s.note ?? ''))));
  else if (vibe) fact = feature ?? facts.find(f => f.kind === 'vibe' && matchesTopic(text, f.label));
  else if (/\b(?:link quan|trang cua quan)\b/u.test(text)) source = sources.find(s => s.supports?.includes('name'));
  else {
    const dishes = facts.filter(f => f.kind === 'topic' && !eggCoffeeClass(f.label));
    fact = dishes.find(f => matchesTopic(text, f.label));
    const unspecified = !/\b(?:ban|co mon|ca phe trung|bun|pho|lau|nuong|com|tra|sinh to|bia)\b/u.test(text);
    if (!fact && unspecified && dishes.length === 1) fact = dishes[0];
  }
  if (fact) source = sources.find(s => s.url === fact.sourceUrl);
  // A generic link identifies the branch. It cannot certify an attribute.
  const generic = /^(?:(?:cho|gui|xem) (?:minh |toi )?)?(?:xin )?(?:nguon(?: thong tin)?|link)(?: (?:quan|diem|cho|noi|muc|phuong an) (?:do|nay|dau tien|(?:thu )?(?:nhat|hai|ba|\d+)))?(?: trong (?:lich|cap|ket qua(?: moi)?))?(?: o dau| dau| tu dau| nao)?(?: nhe| nhi)?$/.test(text);
  if (place.explore && !price && !activity && !vibe &&
      ((!source && !sameSource && generic) || (sameSource && source && previous.kind==='map'))) {
    const map = sources.find(s=>s.coverage && s.url && s.url===place.explore.url);
    if (map && (!sameSource || map.url===previous.sourceId)) {
      const reply = [place.name,map.title,map.coverage,'Chưa rõ ngày đối chiếu.',
        /^Dữ liệu bản đồ \d{4}-\d{2}-\d{2}$/.test(map.note) && map.note,
        'Đây là nguồn bản đồ, chưa xác nhận trang chính thức của cơ sở.',map.url].filter(Boolean).join(' · ');
      return {reply,evidenceRef:{placeId:place.id,kind:'map',sourceId:map.url,status:'referenced'},citations:[]};
    }
    return missing('nguồn bản đồ');
  }
  if (!source) return missing(address ? 'địa chỉ' : price ? 'giá' : activity ? 'lớp học' : vibe ? 'không gian yêu cầu' : 'thông tin này');
  const checked = fact?.checkedOn ?? source.checkedOn;
  const official = /\btrang chinh thuc\b/u.test(topicKey(source.title));
  const related = facts.find(f => f.sourceUrl === source.url && ['review','roundup'].includes(f.basis));
  const featureKind = fact && place.explore?.features?.find(f=>f.url===source.url && f.label===fact.label)?.kind;
  const basis = featureKind === 'review' ? topicBasisLabels.review :
    fact ? topicBasisLabels[fact.basis] : sameSource && related ? topicBasisLabels[related.basis] : undefined;
  const label = address ? place.address : fact?.label;
  const reply = [place.name, label, basis, source.title,
    /\bchinh thuc\b/u.test(text) && !official && 'Chưa xác nhận đây là trang chính thức của quán.',
    checked ? 'Đối chiếu ngày ' + checked : 'Chưa rõ ngày đối chiếu.',
    activity && !address && 'Cần quán xác nhận lịch lớp.', source.url].filter(Boolean).join(' · ');
  return { reply, evidenceRef: { placeId: place.id, kind: sameSource ? previous.kind : kind,
    sourceId: source.url, basis: fact?.basis ?? (official ? 'official' : 'unclassified'), checkedOn: checked,
    label: fact?.label, status: 'referenced' }, citations: fact ? [{ ...fact, name: place.name }] : [] };
}

function followUp(text) {
  if (/^(?:quay lai|xem) (?:phuong an|quan|cho) /u.test(text)) return 'detail';
  if (/^(?:goi y|tim|tu van)\b/u.test(text)) return null;
  if (/\b(?:nguon|link|duong dan|tu dau|xac minh khi nao|doi chieu|chinh thuc|co chac|dan chung|bai nao|hop lam viec)\b/u.test(text) &&
      !/\b(?:di tu dau|bat dau tu dau)\b/u.test(text)) return 'source';
  if (/\b(?:gia|chi phi|bao nhieu tien)\b/u.test(text) && /\b(?:bao nhieu|the nao|may tien)\b/u.test(text)) return 'price';
  if (asksHours(text) || asksAddress(text) || /\b(?:toa do|dac biet|con cho|gia do uong)\b/u.test(text)) return 'detail';
  if (/\b(?:quan|cho|phuong an)\b.*\b(?:ten gi|thi sao)\b/u.test(text) && !text.startsWith('neu ')) return 'detail';
  if (/\b(?:bao xa|co gan)\b/u.test(text)) return 'distance';
  if (/^(?:con |xem )?(?:lua chon|phuong an|quan) nao khac\b/u.test(text)) return 'alternatives';
  if (/^neu .*\bap dung\b/u.test(text)) return 'permission';
  if (/\b(?:trang do|bai do|nguon do)\b/u.test(text)) return 'source';
  if (/\bco ban\b/u.test(text) && !/\bban cong\b/u.test(text)) return 'source';
  if (/^neu di .+ thi sao$/u.test(text)) return 'whatIf';
  if (/^(?:thay|doi|doi gio|bo) (?:quan|cho|muc|bua|phuong an)\b/u.test(text)) return 'edit';
  return null;
}

export function isTripAgentMessage(message, state, legacy) {
  const text = topicKey(message);
  if (/^(?:(?:cho|tim cho) (?:minh|toi) )?uong ca phe trung\b/u.test(text) || eggCoffeeClass(message) || followUp(text) || chosenOption(state?.adviceOptions ?? [], text) || appliesAdvice(message) || [...message.matchAll(tripReferences)].length) return true;
  if (legacyEdit.test(text) || legacy?.sessions !== undefined || legacy?.noModel) return false;
  return Boolean(state?.awaiting || state?.running || newPlanningRequest.test(text) ||
    (splitAgentStages(message).length > 1 && (message.includes('→') || /\b(?:uong|quan) ca phe\b/u.test(text))));
}

export function beginTripAgent(tripId, message, previous, calendar, { allowAutoSave = false, memory, trialMinute } = {}) {
  const text = topicKey(message);
  const prior = previous?.tripId === tripId ? previous : null;
  const alternatives = prior?.adviceOptions;
  const live = prior?.awaiting?.options ?? alternatives ?? prior?.referenceOptions ?? prior?.classPlaces ?? [];
  const history = prior && memory?.tripId === tripId && memory.requestId === prior.requestId ? memory.order?.ids : null;
  // Historical positions can answer a question, never authorize a write.
  const options = history?.length ? history.map(id => live.find(o => o.id === id) ?? { id }) : live;
  if (trialMinute!==undefined) {
    const request={...prior,tripId,turnId:crypto.randomUUID(),requestId:prior?.requestId ?? crypto.randomUUID(),
      level:'simple',message,toolsUsed:0,running:true,autoSave:false,trialOnly:true};
    const pick=prior?.focusId ? options.find(o=>o.id===prior.focusId) : options.length===1 && options[0];
    if (!prior?.browse || !pick?.browse || !pick.decision || !prior.stages?.[0] ||
        !Number.isInteger(trialMinute) || trialMinute<0 || trialMinute>=1440)
      return {...request,adviceReply:'Bạn muốn thử giờ cho địa điểm nào trong danh sách?'};
    return {...request,browseTrial:{pick,minute:trialMinute},adviceReply:undefined};
  }
  const clarified = prior?.pendingInquiry && chosenOption(options, text);
  const viewed = prior?.browse && !prior.chooseAdvice && !clarified && chosenOption(options, text);
  const intent = followUp(text) ?? (clarified ? prior.pendingInquiry : viewed && 'detail');
  if (intent) {
    const picks = prior?.picks?.filter(Boolean) ?? [];
    // These aliases are for reading a list only. Never expand the grammar
    // that authorizes an edit or selects an option for application.
    const referenceText=text.replace(/\b(?:co so|the|cai dung)\b/gu,'muc')
      .replace(/\b(quan|cho|noi|diem|muc|phuong an) so /gu,'$1 thu ');
    const ordinals = ordinalMatches(referenceText);
    const visits = orderedEvents(calendar?.events?.filter(event=>event.placeId) ?? []);
    const inCalendar = /\b(?:trong lich|tren lich|luot ghe)\b/.test(text);
    const cardOnly=/\b(?:muc|phuong an|trong cap)\b/.test(text) || ordinals.some(([ref])=>ref.startsWith('muc '));
    const useVisits = inCalendar || (!options.length && !picks.length && !cardOnly);
    const pool = useVisits ? visits.map(e=>({id:e.placeId,visitId:e.id,name:e.title,start:e.start,end:e.end})) : options;
    const [ref,word]=ordinals[0] ?? [];
    const ordinal = ordinals.length === 1 && !(inCalendar && cardOnly) && (word!=='sau' || ref.endsWith('thu sau')) &&
      pool[visitPosition(word,pool.length)-1];
    const namedMatches = [...pool, ...picks].filter(option => matchesTopic(text, option.name));
    const named = new Set(namedMatches.map(option => option.id)).size === 1 ? namedMatches[0] : undefined;
    const recent = /\b(?:vua chon|vua roi)\b/u.test(text) && picks.at(-1);
    const focus = pool.find(o => o.id === prior?.focusId);
    const referencedVisit = memory?.tripId === tripId && memory.visitId && visits.find(e => e.id === memory.visitId);
    const current = referencedVisit || (visits.length === 1 && visits[0]);
    const visit = !options.length && !picks.length && current && ['price', 'detail', 'distance', 'source'].includes(intent)
      ? { id: current.placeId } : undefined;
    // An explicit but missing or contradictory reference cannot fall back to focus.
    let target;
    if (ordinals.length) {
      if (ordinal && (!namedMatches.length || named?.id === ordinal.id)) target = ordinal;
    } else if (!namedMatches.length || named) {
      target = viewed || clarified || named || recent || focus || visit ||
        (options.length === 1 ? options[0] : options.length ? undefined : picks.at(-1));
    }
    return { ...prior, tripId, turnId: crypto.randomUUID(), requestId: prior?.requestId ?? crypto.randomUUID(),
      stages: prior?.stages ?? [], level: prior?.level ?? 'simple', running: true, toolsUsed: 0, message,
      inquiry: { intent, target, question: clarified ? prior.pendingQuestion : topicKey(message.replace(/(?<!\p{L})(?:bạn|bàn)(?!\p{L})/giu, ' ')) } };
  }
  const explicit = !/[?？]/u.test(message) && /^lay ((?:quan|cho|phuong an|muc) .+) luon$/u.exec(text);
  const ordinalChoice = explicit && chosenOption(options, explicit[1]);
  const selected = ordinalChoice ? alternatives?.find(o => o.id === ordinalChoice.id && (o.preview || o.browse))
    : prior?.chooseAdvice && alternatives && chosenOption(alternatives, text);
  const staleFocus = prior?.focusId && alternatives?.length &&
    !alternatives.some(option => option.id === prior.focusId);
  if ((ordinalChoice && !selected) || (!selected && appliesAdvice(message) && staleFocus)) {
    return { ...prior, turnId: crypto.randomUUID(), message, running: true, toolsUsed: 0,
      adviceReply: 'Phương án cũ cần được kiểm tra lại trước khi áp dụng.' };
  }
  if (appliesAdvice(message) || selected) {
    const request = { ...prior, tripId, requestId: prior?.requestId ?? crypto.randomUUID(),
      turnId: crypto.randomUUID(), toolsUsed: 0, running: true, message,
      stages: prior?.stages ?? [], level: prior?.level ?? 'simple' };
    if (prior?.trialOnly) return {...request,autoSave:false,adviceReply:'Giờ vừa xem chỉ là mô phỏng. Hãy nêu địa điểm và giờ muốn thêm vào nháp.'};
    if (!allowAutoSave || !alternatives?.length) return { ...request, adviceReply: 'Chưa có phương án tư vấn để áp dụng trong chuyến này.' };
    const focused = prior?.browse && !prior.chooseAdvice && alternatives.find(o => o.id === prior.focusId);
    if (!selected && !focused && alternatives.length > 1) return { ...request, chooseAdvice: true,
      adviceReply: 'Bạn muốn áp dụng phương án nào?' };
    const picks = [...request.picks];
    const option = selected || focused || alternatives[0];
    if (option.browse) return { ...request, browse:false, browsePick:option, picks:[option], autoSave:true,
      chooseAdvice:false, adviceOptions:undefined, adviceReply:undefined, awaiting:null };
    const { preview, ...selection } = option;
    picks[request.stages.length - 1] = selection;
    return { ...request, picks, preview, autoSave: true, awaiting: null, adviceOptions: undefined,
      chooseAdvice: false, adviceReply: undefined };
  }
  const newSearch = /^(?:tim|goi y|tu van|(?:cho (?:minh|toi) )?uong ca phe trung)\b/u.test(text) || eggCoffeeClass(message) && !prior?.awaiting?.type?.includes('custom');
  const continuing = !newSearch && previous?.tripId === tripId && (previous.awaiting || previous.running);
  if (prior?.running && prior.message === message) return previous;
  const asksAdvice = consultation.test(text) || /[?？]/u.test(message);
  const request = continuing && (!restartPlanning.test(text) || previous.awaiting?.type === 'custom') &&
      !(previous.autoSave && asksAdvice)
    ? structuredClone(previous) : { tripId, requestId: crypto.randomUUID(), stages: splitAgentStages(message),
      picks: [], budgetText: message, autoSave: allowAutoSave && planningIntent(message) };
  delete request.inquiry;
  delete request.focusId;
  delete request.evidenceRef;
  delete request.pendingInquiry;
  delete request.preview;
  delete request.adviceOptions;
  delete request.chooseAdvice;
  delete request.adviceReply;
  const awaiting = request.awaiting;
  request.budgets ??= readAgentBudgets(splitAgentStages(request.budgetText ?? request.stages.join(' ')));
  const scope = awaiting?.type === 'budgetScope' && budgetScopeAnswer(message);
  const priorBudgets = request.budgets;
  if (awaiting?.type === 'budgetScope') {
    if (scope && request.budgets.pending) {
      const { stage, limit } = request.budgets.pending;
      if (scope === 'trip') request.budgets.trip = limit;
      else request.budgets.meals[stage] = limit;
      delete request.budgets.pending;
    }
  } else if (awaiting) {
    request.budgets = readAgentBudgets(request.stages, priorBudgets, message, awaiting.stage);
  }
  const budgetUpdate = JSON.stringify(priorBudgets) !== JSON.stringify(request.budgets);
  const choice = awaiting?.type === 'choose' && chosenOption(awaiting.options, text);
  const pickup = continuing && pickupRequest(message);
  const mealStage = pickup ? request.stages.findLastIndex((stage) => dinnerStage.test(topicKey(stage)) ||
    agentWindow(stage, 0, { start: 0, end: 1440 }).start === pickup.dinnerStart) : -1;
  request.awaiting = null;
  if (pickup && mealStage >= 0) {
    request.pickup = { ...pickup, stage: mealStage };
    request.timeOverride = { stage: mealStage, text: `lúc ${timeOf(pickup.dinnerStart)}` };
    request.picks[mealStage] = null;
  } else if (awaiting?.type === 'pickup' && !cancelWords.test(text)) {
    request.pickup.location = message.replace(/^(?:ở|tại)\s+/iu, '').trim();
  } else if (awaiting?.type === 'topic' && text === 'khac') request.awaiting = { type: 'custom', stage: awaiting.stage };
  else if (awaiting?.type === 'meal') {
    if (text === 'khac') request.awaiting = { type: 'mealCustom', stage: awaiting.stage };
    else request.stages[awaiting.stage] += ` · ${message}`;
  } else if (awaiting?.type === 'mealCustom') request.stages[awaiting.stage] = message;
  else if (awaiting?.type === 'date') request.dates = { ...request.dates, [awaiting.stage]: message };
  else if (awaiting?.type === 'anchor') request.anchor = { id: awaiting.anchorId, location: message };
  else if (awaiting?.type === 'transport' && text === 'di bo') request.transport = 'walk';
  else if (choice) request.picks[awaiting.stage] = choice;
  else if (awaiting?.type === 'choose' && request.autoSave && /^(?:chon )?(?:phuong an )?\d+$/u.test(text)) {
    request.awaiting = awaiting;
  }
  else if (awaiting?.type === 'price' && text === 'chap nhan gia chua ro') {
    request.picks[awaiting.stage] = { ...awaiting.pick, allowUnknownPrice: true };
  } else if (awaiting?.type === 'price' && text === 'chon noi co gia') {
    request.picks[awaiting.stage] = null;
    request.knownPriceStage = awaiting.stage;
  } else if (awaiting && !['retry', 'budgetScope'].includes(awaiting.type) && !budgetUpdate) {
    const stage = awaiting.stage ?? 0;
    if (awaiting.type === 'topic' || awaiting.type === 'custom') {
      request.stages[stage] += ` · ${message}`;
      request.customStage = initialOptions.some(({ label }) => topicKey(label) === text) ? undefined : stage;
    } else if (/^(?:(?:luc|tu|khoang) )?\d/u.test(text)) {
      request.stages[stage] += ` · ${message}`;
      request.timeOverride = { stage, text: message };
      request.picks[stage] = null;
    } else {
      if (request.autoSave && !/\d\s*(?:h|:|giờ)/iu.test(message)) {
        request.times = { ...request.times, [stage]: request.times?.[stage] ?? request.stages[stage] };
        if (hasAgentDate(request.stages[stage])) request.dates = { ...request.dates, [stage]: request.stages[stage] };
      }
      request.stages[stage] = message;
      if (request.criteriaByStage) delete request.criteriaByStage[stage];
      request.picks[stage] = null;
    }
  }
  const complicated = request.stages.length > 1 || Boolean(calendar?.events.length && /\d\s*(?:h|:)/iu.test(message)) ||
    Boolean(awaiting && !['topic', 'custom', 'date'].includes(awaiting.type));
  return { ...request, turnId: crypto.randomUUID(), message, running: true, toolsUsed: 0,
    level: complicated ? 'multi' : 'simple' };
}

export function createTripAgentTools({ scope, activeTripId, getTrip, catalog = loadLibrary, count, onProgress = () => {} }) {
  const operations = {
    read: (trip) => {
      onProgress('read');
      return { trip, calendar: structuredClone(calendarOf(trip.draft)), version: draftContext(trip) };
    },
    find: (trip, { text, custom, calendar, budget, selectedId }) => {
      onProgress('find');
      const library = catalog();
      if (!library.length) return { unavailable: libraryReadFailed
        ? 'Chưa đọc được Library dùng chung. Hãy tải lại trang để thử lại.' : 'Library chưa có địa điểm được duyệt.' };
      if (!agentCriteria(text, library, custom).hasCriteria) {
        const preference = contextPreference(trip);
        if (!preference || !agentCriteria(preference, library).hasCriteria) return { needsTopic: true };
        text = `${text} ${preference}`;
      }
      const criteria = { text, custom };
      const places = { ...placeById, ...Object.fromEntries(library.map((place) => [place.id, place])) };
      return { ...agentSearch(criteria, library, trip, selectedId), criteria, context: optionContext(trip, calendar, { budget, catalog: places }) };
    },
    try: (trip, { criteria, step, calendar, initialVersion, ...input }) => {
      onProgress('check');
      const latest = calendarOf(trip.draft);
      const version = draftContext(trip);
      // The scoped store is read again before every trial. Rebase the first step on the
      // current draft. Later steps must reuse only previously checked visits.
      if (version !== initialVersion && step > 0) return { changed: true };
      let draft = version === initialVersion ? calendar : latest;
      if (!latest?.mode) return { changed: true };
      const library = catalog();
      const places = { ...placeById, ...Object.fromEntries(library.map((place) => [place.id, place])) };
      if (input.usedPlaces.some(([id, snapshot]) => placeDecision(places[id]) !== snapshot)) return { changed: true };
      const verified = agentSearch(criteria, library, trip, input.pick?.id);
      const fresh = new Map(verified.rows.map((row) => [row.id, row]));
      const candidates = input.candidates.flatMap((old) => {
        const row = fresh.get(old.id);
        if (!row || old.topicEvidence?.length && !old.topicEvidence.some(({ label }) =>
          row.topicEvidence?.some((fact) => topicKey(label) === topicKey(fact.label)))) return [];
        return [row];
      });
      if (input.pick && !candidates.some(({ id }) => id === input.pick.id)) {
        return { reason: 'Căn cứ của địa điểm đã chọn không còn khớp Library. Bạn muốn tìm nơi khác hay đổi tiêu chí?' };
      }
      if (input.transport !== 'walk' && tripTransport(trip, criteria.text) !== 'walk') return { reason: transportNotice };
      if (input.anchor) {
        const locations = library.filter(({ name }) => topicKey(input.anchor.location) === topicKey(name));
        if (locations.length !== 1) return { reason: 'Bạn có thể chọn một địa điểm cụ thể trong Library cho cuộc hẹn không?',
          anchorId: input.anchor.id };
        draft = { ...draft, events: draft.events.map((event) => event.id === input.anchor.id && !event.placeId && event.fixed
          ? { ...event, placeId: locations[0].id } : event) };
      }
      const day = agentDate(input.date, latest);
      if (day === null) return { reason: 'Khung chuyến vừa đổi. Bạn muốn xếp vào ngày nào trong chuyến?' };
      const window = agentWindow(input.timeText, day, latest);
      if (!window.exact && !window.range && !window.flexible) window.start = Math.max(window.start, input.earliest ?? draft.start);
      if (input.earliest > input.originalWindow.start && input.originalWindow.exact && !input.pick) {
        return { reason: 'Mốc giờ đã nêu trùng với lượt ghé trước. Bạn muốn đổi giờ hay đổi địa điểm?' };
      }
      if (!Number.isFinite(window.start) || !Number.isFinite(window.end) || window.end <= window.start ||
        window.latestStart !== undefined && (!Number.isFinite(window.latestStart) || window.latestStart < window.start)) {
        return { reason: 'Khung giờ chưa hợp lệ trong chuyến. Bạn muốn thử giờ nào?' };
      }
      const { budget, tripLimit, mealLimit } = agentBudget(input.request, trip, step);
      const pickup = input.pickup && trialPickup(draft, places, input.pickup, day, budget, scope.requestId);
      if (pickup?.reason) return pickup;
      if (pickup) draft = pickup.calendar;
      const rows = input.knownPrice ? candidates.filter(({ price }) => price !== null) : candidates;
      const constraints = { end: window.end, latestStart: window.latestStart };
      const outcome = agentTry({ calendar: structuredClone(draft), catalog: places, window, candidates: rows, pick: input.pick,
        criteria: { exactIds: input.knownPrice ? [] : verified.exactIds.filter((id) => rows.some((row) => row.id === id)) }, budget,
        mealCap: mealLimit?.cap, mealBudget: Boolean(mealLimit),
        allowUnknownPrice: input.pick ? input.pick.allowUnknownPrice : Boolean(mealLimit) });
      const limit = mealLimit ?? (input.final ? tripLimit : null);
      if (outcome.valid && limit) {
        const preferred = (plan) => {
          const price = mealLimit ? plan.candidate?.price : plan.result.costs.total;
          return price == null ? 2 : price >= limit.min && price <= limit.max ? 0 : 1;
        };
        outcome.valid.sort((a, b) => preferred(a) - preferred(b));
      }
      return { ...outcome, baseline: latest, version, budget, trip, places, constraints, pickup };
    },
  };
  return (call) => {
    if (call.tripId !== scope.tripId || call.requestId !== scope.requestId || call.turnId !== scope.turnId ||
      activeTripId() !== scope.tripId) return { error: 'scope' };
    if (!Object.hasOwn(operations, call.tool)) return { error: 'tool' };
    const trip = getTrip(scope.tripId);
    if (trip?.id !== scope.tripId) return { error: 'scope' };
    const counted = count(call.tool);
    if (typeof counted?.then === 'function') return counted.then((ok) => {
      if (!ok) return { error: 'limit' };
      const latest = activeTripId() === scope.tripId && getTrip(scope.tripId);
      return latest?.id === scope.tripId ? operations[call.tool](latest, call) : { error: 'scope' };
    });
    return counted ? operations[call.tool](trip, call) : { error: 'limit' };
  };
}

function trialPickup(calendar, places, pickup, day, budget, requestId) {
  const label = topicKey(pickup.location);
  const locations = Object.values(places).filter((place) =>
    [place.name, place.address, `${place.name} ${place.address ?? ''}`].some((text) => text && topicKey(text) === label));
  const [place] = locations;
  if (locations.length !== 1 || !Number.isFinite(place.lat) || !Number.isFinite(place.lon)) {
    return { reason: 'Chưa xác định được vị trí. Bạn đón bạn ở đâu? Hãy ghi tên hoặc địa chỉ có tọa độ trong Library.',
      needsPickupLocation: true };
  }
  const start = day + pickup.start;
  const saved = calendar.events.find((event) => event.start === start && event.placeId === place.id);
  if (saved) return { calendar };
  // This checkpoint lives only in the trial. A pickup uses a short stop rather than the venue's visit duration or price.
  const placeId = `agent-pickup-${requestId}`;
  places[placeId] = { ...place, id: placeId, duration: pickupMinutes, cost: 0 };
  const title = `Đón bạn tại ${place.name}`.slice(0, 120);
  const event = { id: placeId, title, category: 'other', placeId, fixed: true, start, end: start + pickupMinutes };
  const attempt = calendarCommand(calendar, { type: 'create', event }, budget, places);
  const issue = attempt.error || attempt.issues?.[0]?.message;
  if (issue) return { reason: `Mốc đón bạn ${timeOf(start)} bị vướng. ${issue}` };
  return { calendar: attempt.calendar, pending: true,
    summary: `Giữ mốc đón bạn ${timeOf(start)} tại ${place.name}. Tạm tính ${pickupMinutes} phút tại điểm đón.` };
}

const transportNotice = 'Hiện chỉ kiểm tra được lịch đi bộ. Bạn muốn thử phương án đi bộ hay tự xếp chặng di chuyển?';
function tripTransport(trip, message) {
  const text = topicKey(message);
  if (/\b(?:taxi|xe dap|xe may|o to|grab|xe buyt)\b/u.test(text)) return 'other';
  if (/\bdi bo\b/u.test(text)) return 'walk';
  const preference = trip.planning?.answers?.transport;
  return (preference?.custom && topicKey(preference.custom) !== 'di bo') ? 'other'
    : preference?.ids?.[0] ?? trip.draft.form.transport;
}

function contextPreference(trip) {
  const preference = trip.planning?.answers?.vibe;
  const theme = experienceById[trip.savedExperienceIds?.[0]]?.name;
  return [theme, preference?.custom, ...vibes.filter(({ id }) => (preference?.ids ?? trip.draft.form.vibes).includes(id))
    .map(({ label }) => label)].filter(Boolean).join(' ');
}

const limited = 'Đã hết lượt công cụ cho lần xử lý này. Mình có thể kiểm tra tiếp khi bạn trả lời.';

export async function runTripAgent({ state, activeTripId, getTrip, catalog = loadLibrary, refreshCatalog, model, onProgress = () => {}, onTool = () => true }) {
  const scope = { tripId: state.tripId, requestId: state.requestId, turnId: state.turnId, level: state.level };
  const request = structuredClone(state);
  delete request.scheduleReason;
  if (activeTripId() !== scope.tripId) return { discarded: true };
  const answer = (reply, { awaiting = null, prompts = [], choices, citations, cards, plan } = {}) => ({
    reply, prompts, choices, citations, cards, plan, state: { ...request, awaiting, running: false },
  });
  if ([...request.message.matchAll(tripReferences)].some(([, id]) => id.toLowerCase() !== scope.tripId)) {
    return answer('Yêu cầu này thuộc chuyến khác. Hãy mở đúng chuyến rồi gửi lại.');
  }
  if (refreshCatalog && request.inquiry?.target && ['price', 'source', 'detail'].includes(request.inquiry.intent)) {
    const snapshot = await refreshCatalog();
    if (activeTripId() !== scope.tripId) return { discarded: true };
    if (snapshot.reason) return answer(snapshot.reason, { awaiting: request.awaiting });
  }
  if (request.inquiry) {
    onProgress('option');
    const { intent, target, question = topicKey(request.message) } = request.inquiry;
    delete request.inquiry;
    const place = target && catalog().find(({ id }) => id === target.id);
    const details = { awaiting: request.awaiting };
    if (intent === 'permission') return answer('Áp dụng sẽ ghi vào nháp sau khi kiểm tra lịch. Bản chốt giữ nguyên.', details);
    if (intent === 'alternatives') {
      const names = request.adviceOptions?.filter(o => o.id !== request.focusId).map(o => o.name);
      return answer(names?.length ? 'Bạn có thể cân nhắc ' + names.join(', ') + '. Bạn muốn xem quán nào?'
        : 'Bạn muốn thay đổi tiêu chí nào để tìm thêm lựa chọn?', details);
    }
    if (!place) {
      request.pendingQuestion = question;
      request.pendingInquiry = intent;
      return answer('Bạn muốn hỏi hoặc chỉnh địa điểm nào?', details);
    }
    delete request.pendingInquiry;
    delete request.pendingQuestion;
    if (request.focusId !== place.id) delete request.evidenceRef;
    request.focusId = place.id;
    if (intent === 'price') request.evidenceRef = { placeId: place.id, kind: 'price', status: place.cost == null ? 'unknown' : 'known' };
    if (intent === 'distance') return answer(place.name + (Number.isFinite(place.lat) && Number.isFinite(place.lon)
      ? ' · Bạn muốn tính khoảng cách từ đâu?' : ' · Chưa có tọa độ để tính khoảng cách.'), details);
    const workshop = request.classPlaces?.some(({ id }) => id === place.id);
    if (intent === 'source') {
      const other = catalog().find(p => p.id !== place.id && matchesTopic(question, p.name));
      if (other) return answer('Bạn muốn hỏi nguồn của ' + other.name + ' hay ' + place.name + '?', details);
      const { reply, citations, evidenceRef } = evidenceReply(place, question, workshop, request.evidenceRef);
      request.evidenceRef = evidenceRef;
      const caveat = evidenceRef.label && question.includes('hop lam viec') ?
        ' Đây là nhận xét tham khảo, chưa xác nhận còn chỗ hoặc đủ yên tĩnh khi bạn đến.' : '';
      return answer(reply + caveat, { ...details, citations });
    }
    if (intent === 'detail') {
      if (/\bcon cho\b/.test(question))
        return answer(place.name + ' · Chưa xác minh còn chỗ. Bạn nên liên hệ trực tiếp với quán.',details);
      if (asksAddress(question)) request.evidenceRef = { placeId: place.id, kind: 'address', status: place.address ? 'known' : 'unknown' };
      if (asksHours(question)) request.evidenceRef = { placeId: place.id, kind: 'hours', status: place.hours?.length ? 'known' : 'unknown' };
      if (/\btoa do\b/u.test(question)) return answer(place.name + (Number.isFinite(place.lat) && Number.isFinite(place.lon)
        ? ' · Đã có tọa độ.' : ' · Chưa có tọa độ để tính chặng đi.'), details);
      if (asksHours(question)) {
        const calendar = calendarOf(getTrip(scope.tripId)?.draft);
        const dateText = request.message.replace(/(?:mục|quán|chỗ|phương án|điểm|lượt ghé|diem|luot ghe|quan|cho|muc|phuong an) (?:thứ|thu) (?:hai|ba|tư|tu|năm|nam|sáu|sau|bảy|bay|[2-7])(?!\p{L})/giu,'');
        const day = calendar && (target.visitId && !hasAgentDate(dateText) ? target.start : agentDate(dateText,calendar));
        if (!place.hours?.length) return answer(place.name + ' · Chưa có giờ mở cửa được xác minh.', details);
        if (day == null) return answer(place.name + ' · Bạn muốn xem giờ mở cửa ngày nào trong chuyến?', details);
        const date = dateOf(day);
        const hours = openingHours(place,date).map(h => h.start + '–' + h.end);
        return answer(place.name + ' · ' + date + ' · ' + (hours.length
          ? 'Giờ tham khảo ' + hours.join(', ') + '. Hãy xác nhận lại trước khi đi.'
          : 'Chưa có giờ mở cửa cho ngày này.'), details);
      }
      if (workshop) return answer(place.name + ' · Giá lớp không phải giá đồ uống. Cần quán xác nhận ngày, giờ và chỗ.', details);
      const facts = (place.topicEvidence ?? []).filter(f => place.sources?.some(s => s.url === f.sourceUrl) && !eggCoffeeClass(f.label));
      return answer([place.name, place.address, ...facts.map(f => f.label)].filter(Boolean).join(' · '), { ...details, citations: facts });
    }
    if (intent === 'edit') return answer(`Bạn muốn chỉnh ${place.name}. Phần chỉnh riêng từng mục sẽ được hỗ trợ ở bước tiếp theo.`, details);
    if (request.classPlaces?.some(({ id }) => id === place.id)) {
      const note = workshopNote(place);
      return answer([place.name, note, 'Cần quán xác nhận chỗ và khung giờ lớp cho ngày bạn chọn.'].filter(Boolean).join(' · '), details);
    }
    if (intent === 'price') return answer(`${place.name} · ${place.cost == null ? 'Chưa xác minh giá lượt ghé.' : place.cost.toLocaleString('vi-VN') + ' ₫/người.'}`, details);
    if (!Number.isFinite(target.start) || !Number.isFinite(target.end))
      return answer(place.name + ' · Chưa chọn giờ ghé. Bạn muốn thử khung giờ nào?', details);
    return answer(`Phương án vừa xem ghé ${place.name} từ ${timeOf(target.start)} đến ${timeOf(target.end)}. Lịch sẽ được kiểm tra lại khi áp dụng.`, details);
  }
  if (request.adviceReply) return answer(request.adviceReply, request.chooseAdvice ? {
    awaiting: request.awaiting, prompts: request.adviceOptions.map((option, index) =>
      ({ label: `Phương án ${index + 1} · ${option.name}`, text: String(index + 1) })),
  } : {});
  if (cancelWords.test(topicKey(request.message))) return { ...answer('Đã dừng yêu cầu này.'), state: null };
  const dispatch = createTripAgentTools({ scope, activeTripId, getTrip, catalog, onProgress, async count(tool) {
    if (request.toolsUsed >= agentLimits[scope.level].tools) {
      onProgress('limit');
      return false;
    }
    if (!await onTool(request.toolsUsed + 1, tool)) return false;
    request.toolsUsed++;
    return true;
  } });
  const call = (tool, input) => dispatch({ ...scope, tool, ...input });
  const current = await call('read');
  if (current.error === 'scope') return { discarded: true };
  if (current.error) return answer(limited, { awaiting: { type: 'retry' }, prompts: [{ label: 'Kiểm tra lại', text: 'Kiểm tra lại' }] });
  let { trip, calendar, version } = current;
  if (!calendar?.mode) return answer('Hãy thiết lập ngày và giờ chuyến trước để mình kiểm tra lịch.');
  if (request.browsePick || request.browseTrial) {
    const trial=request.browseTrial;
    const pick = trial?.pick ?? request.browsePick;
    delete request.browseTrial;
    delete request.browsePick;
    const criteria = { text:request.stages[0], custom:false };
    if (refreshCatalog) {
      onProgress('find');
      const snapshot = await refreshCatalog();
      if (activeTripId() !== scope.tripId) return {discarded:true};
      if (snapshot.reason) return answer(snapshot.reason);
    }
    const day = agentDate('', calendar);
    if (day === null) return answer('Bạn muốn ghé vào ngày nào trong chuyến?');
    // try rechecks the query and the current branch against the fresh catalog.
    const timeText=trial ? timeOf(trial.minute) : '';
    const result = await call('try', { criteria, step:0, calendar, initialVersion:version, request,
      candidates:[{id:pick.id}], pick:{id:pick.id}, usedPlaces:[[pick.id,pick.decision]],
      date:'', timeText, originalWindow:agentWindow(timeText, day, calendar), final:true });
    if (result.error === 'scope') return {discarded:true};
    if (result.error) return answer(limited);
    if (result.changed || result.version && result.version !== version)
      return answer('Lịch hoặc dữ kiện đã thay đổi. Hãy tìm lại trước khi áp dụng.');
    const visit = result.valid?.[0];
    if (!visit) return answer([result.reason,'Mình giữ nguyên lịch. Bạn muốn thử giờ khác?'].filter(Boolean).join(' '));
    if (trial) {
      if (visit.start!==day+trial.minute) return answer('Chưa kiểm tra được đúng giờ bạn hỏi. Mình giữ nguyên nháp.');
      return answer(visit.result.event.title+' · '+momentLabel(visit.start)+' → '+timeOf(visit.result.event.end)+
        '. Chỉ xem trước, chưa thay đổi nháp.');
    }
    const selection = makeChoice(visit, result);
    request.picks = [selection];
    const step = {selection, criteria, constraints:result.constraints, allowUnknownPrice:false};
    return answer(describeAgentRoute(calendar, visit.result.calendar, [visit.result], result.places, trip, result.budget), {
      choices:[selection.id], citations:selection.citations,
      plan:{...scope,version,steps:[step],selections:request.picks,costs:visit.result.costs},
    });
  }
  if (request.preview) {
    const { steps, costs } = request.preview;
    delete request.preview;
    return answer(request.picks.map((pick) => pick.name).join(' → '), { plan: { ...scope, version, costs,
      selections: request.picks, steps: steps.map((step, index) => ({ ...step, selection: request.picks[index] })) } });
  }
  if (request.pickup && !request.pickup.location) {
    const { start, dinnerStart, stage } = request.pickup;
    const names = request.picks.filter(Boolean).map(({ name }) => name);
    return answer([
      `Bạn đón bạn ở đâu lúc ${timeOf(start)}? Mình cần nơi đón để kiểm tra có kịp bữa tối ${timeOf(dinnerStart)} hay không.`,
      names.length && `Vẫn giữ lựa chọn ${names.join(', ')}.`,
    ].filter(Boolean).join(' '), { awaiting: { type: 'pickup', stage } });
  }
  if (request.awaiting?.type === 'mealCustom') return answer('Bạn muốn ăn món gì?', { awaiting: request.awaiting });
  if (request.awaiting?.type === 'custom') return answer('Bạn muốn không gian hoặc loại địa điểm nào? Hãy mô tả trong ô chat.',
    { awaiting: request.awaiting });
  if (request.awaiting?.type === 'choose') return answer('Hãy chọn một địa điểm trong danh sách.', {
    ...choiceCards(request.awaiting.options), awaiting: request.awaiting,
  });
  if (!request.browse && request.transport !== 'walk' && tripTransport(trip, request.stages.join(' ')) !== 'walk') return answer(transportNotice,
    { awaiting: { type: 'transport', stage: 0 }, prompts: [{ label: 'Đi bộ', text: 'Đi bộ' }] });
  if (request.stages.length > 3) return answer('Bạn muốn kiểm tra tối đa ba lượt ghé nào trước?');

  request.budgets ??= readAgentBudgets(splitAgentStages(request.budgetText ?? request.stages.join(' ')));
  if (request.budgets.pending) return answer('Khoản này dành cho bữa tối hay cả chuyến?', {
    awaiting: { type: 'budgetScope', stage: request.budgets.pending.stage },
    prompts: ['Bữa tối', 'Cả chuyến'].map((text) => ({ label: text, text })),
  });
  const dateHints = request.stages.filter(hasAgentDate);
  let baseline = calendar;
  let budget = agentBudget(request, trip).budget;
  const checked = [];
  let notice = '';
  const partial = (reply, options) => {
    const summary = checked.length ? 'Đã kiểm tra được:\n' +
      describeAgentRoute(baseline, calendar, checked.map(({ result }) => result), checked.at(-1).places, trip, budget) + '\n' : '';
    const choices = [...new Set([...checked.map(({ id }) => id), ...(options?.choices ?? [])])];
    const citations = [...optionCitations(checked.map(({ candidate }) => candidate).filter(Boolean)), ...(options?.citations ?? [])];
    return answer([notice, summary + reply].filter(Boolean).join(' '), { ...options, choices, citations });
  };
  for (const [step, text] of request.stages.entries()) {
    const date = request.dates?.[step] || (hasAgentDate(text) ? text : dateHints.length === 1 ? dateHints[0] : '');
    if (step === 0 && refreshCatalog) {
      onProgress('find');
      const snapshot = await refreshCatalog();
      if (activeTripId() !== scope.tripId) return { discarded: true };
      if (snapshot.reason) return partial(snapshot.reason, {
        awaiting: { type: 'retry' }, prompts: [{ label: 'Kiểm tra lại', text: 'Kiểm tra lại' }],
      });
    }
    const pick = request.picks[step];
    const search = await call('find', { text, custom: request.customStage === step, calendar, budget, selectedId: pick?.id });
    if (search.error === 'scope') return { discarded: true };
    if (search.error) return partial(limited, { awaiting: { type: 'retry' }, prompts: [{ label: 'Kiểm tra lại', text: 'Kiểm tra lại' }] });
    if (search.unavailable) return partial(search.unavailable);
    if (!request.browse && search.needsMeal) return partial('Bạn muốn ăn bữa chính hay ăn nhẹ?', {
      awaiting: { type: 'meal', stage: step }, prompts: ['Bữa chính', 'Ăn nhẹ', 'Khác'].map((text) => ({ label: text, text })),
    });
    if (search.needsTopic) return partial('Bạn muốn một buổi đi chơi theo vibe nào?', {
      awaiting: { type: 'topic', stage: step }, prompts: initialOptions,
    });
    if (!request.browse && agentDate(date, baseline) === null) return partial('Bạn muốn xếp vào ngày nào trong chuyến? Hãy nhập ngày/tháng.',
      { awaiting: { type: 'date', stage: step } });
    const { criteria } = search;
    const terms = vibes.filter(v => matchesTopic(text, v.label)).map(v => ({ field: 'vibe', value: v.id, strength: 'preferred' }));
    for (const row of search.rows) {
      for (const fact of row.topicEvidence ?? []) {
        if (!matchesTopic(text, fact.label) || terms.some(t => t.value === fact.label)) continue;
        terms.push({ field: fact.kind === 'vibe' ? 'vibe' : eggCoffeeClass(fact.label) ? 'activity' : 'dish',
          value: fact.label, strength: fact.kind === 'vibe' ? 'preferred' : 'required' });
      }
    }
    request.criteriaByStage = { ...request.criteriaByStage, [step]: terms.slice(0,8) };
    const mealLimit = agentBudget(request, trip, step).mealLimit;
    if (search.workshop && !search.rows.length) return answer('Library chưa có bằng chứng đúng chi nhánh cho lớp pha cà phê trứng.');
    if (!search.rows.length && request.browse)
      return answer('Explore chưa có địa điểm đủ căn cứ cho các điều kiện này. Bạn muốn thay tiêu chí nào?');
    if (!search.rows.length) return partial('Library chưa có địa điểm đủ căn cứ cho phần này. Bạn muốn thử món hoặc hoạt động nào khác?', {
      awaiting: { type: 'change', stage: step },
    });
    let candidates = search.rows;
    if (matchesTopic(text, 'chỗ khác')) {
      candidates = candidates.filter(({ id }) => !checked.some((visit) => visit.id === id));
      if (!candidates.length) return partial('Library chưa có địa điểm khác phù hợp. Bạn muốn đổi tiêu chí nào?', {
        awaiting: { type: 'change', stage: step },
      });
    }
    const browse = request.browse && !request.autoSave && request.stages.length === 1 && !search.workshop;
    const decisions = browse && new Map(catalog().map(place => [place.id, placeDecision(place)]));
    if (model && !notice && !pick) {
      const input = { task: 'chat', request: criteria.text.slice(0, 600), context: search.context,
        candidates, agent: scope };
      const ranked = await model(input);
      if (activeTripId() !== scope.tripId) return { discarded: true };
      if (ranked.code === 'agent-scope') return answer('Yêu cầu này thuộc chuyến khác. Hãy mở đúng chuyến rồi thử lại.');
      if (ranked.usage) request.usage = ranked.usage;
      if (ranked.notice) notice = ranked.notice;
      const order = [...new Set((ranked.options ?? []).flatMap(({ ids }) => ids))];
      const rank = (id) => order.includes(id) ? order.indexOf(id) : order.length;
      candidates = candidates.toSorted((a, b) =>
        Number(search.preferred.has(b.id)) - Number(search.preferred.has(a.id)) || rank(a.id) - rank(b.id));
    }
    if (browse) {
      const shown = candidates.slice(0, 5);
      const current = new Map(catalog().map(place => [place.id, place]));
      if (shown.some(({ id }) => decisions.get(id) !== placeDecision(current.get(id))))
        return answer('Dữ kiện vừa thay đổi. Hãy tìm lại để xem kết quả mới.');
      request.adviceOptions = shown.map(({ id, name }) => ({ id, name, browse:true, decision:decisions.get(id) }));
      return answer([notice, 'Có ' + shown.length + ' gợi ý trong Explore. Chưa kiểm tra giờ ghé và chặng đi.']
        .filter(Boolean).join(' '), {choices:shown.map(row=>row.id), citations:optionCitations(shown)});
    }
    if (search.workshop) {
      request.classPlaces = candidates.map(({ id, name }) => ({ id, name }));
      const notes = candidates.map((candidate) => {
        const place = catalog().find(({ id }) => id === candidate.id);
        const note = workshopNote(place);
        const published = note?.match(/Khung công bố ([^.]+)/u)?.[1].match(/\b\d{2}:\d{2}\b/gu) ?? [];
        const clock = request.message.match(/\b([01]?\d|2[0-3])(?:h|:)([0-5]\d)?\b/iu);
        const requested = clock && clock[1].padStart(2, '0') + ':' + (clock[2] ?? '00');
        const timing = requested && published.length ? published.includes(requested)
          ? requested + ' là khung dự kiến đã công bố.'
          : requested + ' nằm ngoài khung workshop công bố.' : '';
        return [candidate.name, note, timing].filter(Boolean).join(' · ');
      });
      return answer([...notes, 'Cần quán xác nhận chỗ và khung giờ lớp cho ngày bạn chọn.'].join('\n'),
        { choices: candidates.map(({ id }) => id), citations: optionCitations(candidates) });
    }
    const day = agentDate(date, baseline);
    const timeText = request.timeOverride?.stage === step ? request.timeOverride.text : request.times?.[step] ?? text;
    const originalWindow = agentWindow(timeText, day, baseline);
    const usedPlaces = checked.map(({ id, places }) => [id, placeDecision(places[id])]);
    const result = await call('try', { criteria, step, calendar, initialVersion: version, candidates, pick, date, timeText,
      originalWindow, earliest: checked.at(-1)?.result.event.end, request, usedPlaces, final: step === request.stages.length - 1,
      knownPrice: request.knownPriceStage === step, transport: request.transport, anchor: request.anchor,
      pickup: request.pickup?.stage === step ? request.pickup : undefined });
    if (result.error === 'scope') return { discarded: true };
    if (result.error) return partial(limited, { awaiting: { type: 'retry' }, prompts: [{ label: 'Kiểm tra lại', text: 'Kiểm tra lại' }] });
    if (result.changed) {
      request.scheduleReason = 'schedule-context-changed';
      return answer('Lịch nháp hoặc dữ kiện Library vừa đổi. Bạn có thể kiểm tra lại theo dữ liệu mới.', {
        awaiting: { type: 'retry' }, prompts: [{ label: 'Kiểm tra lại', text: 'Kiểm tra lại' }],
      });
    }
    const updated = result.version && result.version !== version;
    if (updated) {
      notice = [notice, 'Lịch nháp vừa đổi. Mình đã kiểm tra trên bản mới nhất.'].filter(Boolean).join(' ');
      version = result.version;
      baseline = result.baseline;
      calendar = baseline;
      trip = result.trip;
      budget = result.budget;
    }
    if (!result.valid?.length) {
      request.scheduleReason = result.scheduleReason ?? 'schedule-unavailable';
      if (result.needsPickupLocation) return partial(result.reason, { awaiting: { type: 'pickup', stage: step } });
      if (!result.anchorId) request.picks[step] = null;
      if (result.anchorId && request.autoSave) return partial(`${result.reason} Hãy gắn địa điểm cho cuộc hẹn trên lịch rồi kiểm tra lại.`,
        { awaiting: { type: 'retry' }, prompts: [{ label: 'Kiểm tra lại', text: 'Kiểm tra lại' }] });
      if (result.anchorId) return partial(`${result.reason} Cuộc hẹn đó diễn ra ở đâu?`,
        { awaiting: { type: 'anchor', stage: step, anchorId: result.anchorId } });
      if (result.price) return partial(result.reason, { awaiting: { type: 'price', stage: step, pick: { ...pick, ...result.price } },
        prompts: ['Chấp nhận giá chưa rõ', 'Chọn nơi có giá'].map((text) => ({ label: text, text })) });
      const alternatives = result.alternatives ?? [];
      if (alternatives.length) {
        if (request.autoSave) return offer(result.reason, step, alternatives, result, true);
        const labels = alternatives.map(({ result }, index) => `${index + 1}. ${result.event.title} · ${momentLabel(result.event.start)}`);
        return partial(`${result.reason} Bạn muốn thử phương án nào?\n${labels.join('\n')}`, {
          awaiting: { type: 'choose', stage: step, options: alternatives.map(({ id, start, result }) =>
            ({ id, start, name: result.event.title, revised: true })) },
          prompts: labels.map((label, index) => ({ label, text: String(index + 1) })),
          choices: alternatives.map(({ id }) => id),
          citations: optionCitations(alternatives.map(({ candidate }) => candidate).filter(Boolean)),
        });
      }
      const question = result.scheduleReason === 'schedule-budget'
        ? 'Bạn muốn đổi địa điểm hay tăng ngân sách?' : 'Bạn muốn đổi giờ hay đổi địa điểm?';
      return partial(`${result.reason} ${question}`, { awaiting: { type: 'change', stage: step } });
    }
    if (search.meal) {
      const hoursRank = (visit) => !visit.result.opening ? 0 : visit.result.opening.startsWith('Chưa') ? 1 : 2;
      result.valid.sort((a, b) => hoursRank(a) - hoursRank(b));
    }
    const [first] = result.valid;
    const hasNext = step < request.stages.length - 1;
    const chooseCafe = search.photoUnknown || !planningIntent(request.budgetText) && search.cafe && (search.photo || hasNext);
    if (!request.autoSave && !pick && (chooseCafe || mealLimit && hasNext)) {
      const choices = result.valid.slice(0, 3).map((option) => makeChoice(option, result));
      return partial([
        mealBudgetLabel(mealLimit),
        search.photoUnknown && 'Chưa có nguồn xác minh góc chụp ảnh ở các quán này.',
        chooseCafe && `Bạn có thể chọn trong ${choices.length} quán café dưới đây hoặc nhập tiêu chí khác.`,
      ].filter(Boolean).join(' '), { ...choiceCards(choices), awaiting: { type: 'choose', stage: step, options: choices } });
    }
    if (request.autoSave) {
      const selected = makeChoice(first, result, pick?.revised);
      const impactChanged = pick?.impact && (pick.impact !== selected.impact ||
        pick.evidence.some((fact) => !selected.evidence.includes(fact)));
      if (!pick || impactChanged) {
        request.picks[step] = null;
        return offer(impactChanged ? 'Giờ, chặng đi, giá hoặc bằng chứng của mục này vừa thay đổi.' : '',
          step, result.valid, result, pick?.revised);
      }
      checked.push({ ...first, places: result.places, selection: selected, criteria, constraints: result.constraints, pickup: result.pickup,
        allowUnknownPrice: Boolean(pick.allowUnknownPrice) });
      calendar = first.result.calendar;
      continue;
    }
    if (step === request.stages.length - 1) {
      const options = result.valid.slice(0, 3);
      const routes = options.map(({ result: visit }, index) => `${options.length > 1 ? `Phương án ${index + 1}\n` : ''}` +
        describeAgentRoute(baseline, visit.calendar, [...checked.map(({ result }) => result), visit], result.places, trip, budget));
      const choose = options.length > 1 || Boolean(mealLimit && !pick);
      const showCards = choose && (search.meal || Boolean(mealLimit));
      const choices = options.map((option) => makeChoice(option, result));
      request.adviceOptions = choices.map((choice, index) => ({
        ...choice, allowUnknownPrice: Boolean(pick?.allowUnknownPrice),
        ...(!request.pickup && (!mealLimit || options[index].candidate.price != null || pick?.allowUnknownPrice)
          && { preview: { costs: options[index].result.costs, steps: [...checked.map((entry) => entry.previewStep),
            { criteria, constraints: result.constraints, allowUnknownPrice: Boolean(pick?.allowUnknownPrice) }] } }),
      }));
      return answer([notice, mealBudgetLabel(mealLimit), routes.join('\n\n')].filter(Boolean).join('\n'), {
        awaiting: choose ? { type: 'choose', stage: step, options: choices } : null,
        ...(showCards ? choiceCards(choices) : {}),
        prompts: choose && !showCards ? options.map((_, index) =>
          ({ label: `Xem phương án ${index + 1}`, text: String(index + 1) })) : [],
        choices: [...new Set([...checked, ...options].map(({ id }) => id))],
        citations: optionCitations([...checked, ...options].map(({ candidate }) => candidate).filter(Boolean)),
      });
    }
    checked.push({ ...first, places: result.places, previewStep: { criteria, constraints: result.constraints,
      allowUnknownPrice: Boolean(pick?.allowUnknownPrice) } });
    request.picks[step] = { ...pick, ...makeChoice(first, result, pick?.revised) };
    calendar = first.result.calendar;
  }
  if (request.autoSave && checked.length === request.stages.length) {
    const pickup = checked.find((entry) => entry.pickup?.pending)?.pickup;
    if (pickup) {
      return partial(`${pickup.summary} Để lưu, hãy tạo mốc đón bạn trên lịch nháp với thời lượng thực tế, rồi bấm Kiểm tra lại.`,
        { awaiting: { type: 'retry' }, prompts: [{ label: 'Kiểm tra lại', text: 'Kiểm tra lại' }] });
    }
    const steps = checked.map(({ selection, criteria, constraints, allowUnknownPrice }) =>
      ({ selection, criteria, constraints, allowUnknownPrice }));
    return answer(describeAgentRoute(baseline, calendar, checked.map(({ result }) => result), checked.at(-1).places, trip, budget), {
      choices: [...new Set(steps.map(({ selection }) => selection.id))],
      citations: optionCitations(checked.map(({ candidate }) => candidate)),
      plan: { ...scope, version, steps, selections: request.picks, costs: checked.at(-1).result.costs },
    });
  }
  return answer('Bạn muốn mình kiểm tra địa điểm hoặc hoạt động nào?');

  function offer(reason, stage, options, result, revised) {
    const choices = options.slice(0, 3).map((option) => makeChoice(option, result, revised));
    const selected = request.picks.filter(Boolean).map(({ name }) => name);
    return answer([
      notice,
      result.pickup?.summary,
      result.pickup?.pending && !result.valid?.length && reason.includes('phút đi bộ') &&
        `Chưa kịp bữa tối lúc ${timeOf(request.pickup.dinnerStart)}.`,
      reason,
      mealBudgetLabel(agentBudget(request, result.trip, stage).mealLimit),
      `Đã chọn ${selected.length}/${request.stages.length} địa điểm${selected.length ? ` · ${selected.join(', ')}` : ''}`,
      `Chọn cho mục ${stage + 1}: ${request.stages[stage]}`,
      result.pickup?.pending ? 'Chọn phương án đã kiểm tra. Mốc đón bạn cần có trên lịch nháp trước khi tự lưu.'
        : 'Khi chọn đủ, mình sẽ kiểm tra lịch trước khi áp dụng theo quyền sửa nháp.',
    ].filter(Boolean).join('\n'), { ...choiceCards(choices), awaiting: { type: 'choose', stage, options: choices } });
  }
}

function makeChoice({ id, start, result, candidate }, context, revised) {
  return { id, start, name: result.event.title, end: result.event.end, revised: Boolean(revised),
    impact: agentVisitImpact(result, context.trip, context.places[id]), evidence: agentEvidence(candidate),
    citations: optionCitations([candidate]), sourceUrl: context.places[id].sources?.[0]?.url };
}

function choiceCards(options) {
  return { cards: options.map(({ id, name, start, end, citations }, index) =>
    ({ id, name, start, end, citations, text: String(index + 1) })) };
}

export function replayAgentPlan(trip, plan, library, request) {
  let calendar = calendarOf(trip.draft);
  if (!calendar?.mode) return { reason: 'Khung thời gian của chuyến vừa thay đổi.' };
  const places = { ...placeById, ...Object.fromEntries(library.map((place) => [place.id, place])) };
  for (const [stage, step] of plan.steps.entries()) {
    const { selection, constraints, criteria, allowUnknownPrice } = step;
    const { id, start, revised } = selection;
    const { rows } = agentSearch(criteria, library, trip, id);
    const candidate = rows.find((row) => row.id === id);
    if (!candidate || selection.sourceUrl && !places[id]?.sources?.some(({ url }) => url === selection.sourceUrl) || selection.evidence.some((fact) => !agentEvidence(candidate).includes(fact))) {
      return { stage, reason: 'Bằng chứng của địa điểm đã chọn vừa thay đổi.' };
    }
    const { budget, mealLimit } = agentBudget(request, trip, stage);
    const outcome = agentTry({ calendar, catalog: places, criteria: { exactIds: [id] }, candidates: [candidate],
      window: { start, end: constraints.end, latestStart: constraints.latestStart, exact: true },
      pick: { id, start, revised }, budget,
      mealCap: mealLimit?.cap, mealBudget: Boolean(mealLimit), allowUnknownPrice, repair: false });
    const visit = outcome.valid?.[0]?.result;
    if (!visit || agentVisitImpact(visit, trip, places[id]) !== selection.impact) {
      return { stage, reason: outcome.reason ?? 'Giờ, chặng đi hoặc giá của mục này vừa thay đổi.' };
    }
    calendar = visit.calendar;
  }
  const costs = calendarCosts(calendar.events, undefined, places);
  if (plan.costs && (plan.costs.total !== costs.total || plan.costs.missingCostCount !== costs.missingCostCount)) {
    const amount = costs.total.toLocaleString('vi-VN');
    return { reason: `Chi phí đã biết theo Library vừa đổi thành ${amount} ₫/người.` };
  }
  return { calendar };
}
