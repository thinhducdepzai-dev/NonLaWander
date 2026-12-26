import { visitPosition } from './chat-routing.js';
import { searchLibraryPlaces } from './data.js';
import { dayStart, momentLabel, placeCategory, openingNote, timeOf } from './calendar.js';
import { matchesTopic, topicKey, placeDecision } from './library-topics.js';
import { walkMinutes } from './planner.js';

function isMeal(place) {
  if (!place) return false;
  const evidence = place.topicEvidence?.some(fact => fact.kind === 'topic' &&
    /\b(?:com|bun|pho|lau|nuong|bo ne|brunch)\b/u.test(topicKey(fact.label)) &&
    place.sources?.some(source => source.url === fact.sourceUrl));
  return place.sources?.length ? evidence : placeCategory(place) === 'food';
}

function isCafeVisit(event, place) {
  return !event.workshop && !event.sessionId && (event.category === 'cafe' ||
    placeCategory(place) === 'cafe' || matchesTopic(place?.name, 'cà phê') ||
    place?.topicEvidence?.some(fact => topicKey(fact.label) === 'ca phe trung' &&
      place.sources?.some(source => source.url === fact.sourceUrl)));
}

function replacementIntent(text) {
  const meal = /\b(?:cho an|quan an|bua (?:an|trua|toi|sang)|an uong|an gan)\b/u.test(text);
  const nearer = /\bgan (?:hon|do|quan|cho|ca phe)\b/u.test(text);
  if (/\b(?:dung|khong|khoi)\b/u.test(text)) return null;
  const change = /\b(?:doi|thay|tim|khac|muon an)\b/u.test(text);
  if (!change || /^(?:goi y|xep|lap lich|len lich)\b/u.test(text)) return null;
  if (meal && (nearer || /\b(?:doi|thay|khac)\b/u.test(text))) return nearer ? 'near' : 'meal';
  if (/^(?:doi|thay) (?:quan |cho )?ca phe\b/u.test(text)) return 'cafe';
  if (/^(?:doi|thay) (?:quan|cho|diem|hoat dong) (?:nay|do|vua roi|vua chon)(?: sang (?:quan|cho) khac)?$/u.test(text)) return 'reference';
  return null;
}

function compatible(place, current, event, kind, criteria) {
  if (place.id === event.placeId) return false;
  if (current.sources?.length && !place.sources?.some(source => source.url)) return false;
  if (kind === 'meal' && !isMeal(place)) return false;
  if (kind === 'cafe' && !isCafeVisit({}, place)) return false;
  const evidence = (item) => (item?.topicEvidence ?? []).filter(fact =>
    item.sources?.some(source => source.url === fact.sourceUrl));
  const required = evidence(current).filter(fact => matchesTopic(criteria, fact.label) ||
    kind === 'activity' && fact.kind === 'topic');
  if (kind === 'activity' && (!required.some(fact => fact.kind === 'topic') ||
      placeCategory(place) !== placeCategory(current))) return false;
  return required.every(fact => evidence(place).some(other =>
    other.kind === fact.kind && topicKey(other.label) === topicKey(fact.label)));
}

const positionPattern = '(?:thu )?(dau tien|dau|nhat|hai|ba|tu|bon|nam|sau|bay|tam|chin|muoi|cuoi(?: cung)?|\\d+)';
const ordinal = new RegExp('^(?:diem|luot ghe|quan) ' + positionPattern + '$');
const reference = '(?:diem|luot(?: ghe)?|lan(?: ghe)?) ' + positionPattern;
const preserve = '(?:giu (?:nguyen )?|de nguyen )' + reference;
const keepBefore = new RegExp('^'+preserve+' ');
const keepAfter = new RegExp(' '+preserve+'$');
const guardedMove = new RegExp('^(?:doi|chuyen|lui|cho) ' + reference +
  ' (?:sang|den|toi|luc) (\\d{1,2}h(?:\\d{2})?)(?: (?:dung|khong) (?:xoa|bo)(?: gi(?: het)?)?)?$');
const guardedRemoval = new RegExp('^(?:bo|xoa) ' + reference + '$');

// V1 has no target roles. Bind preservation independently of clause order.
// Only a single change is eligible here, and it still needs confirmation.
export function ordinalEdit(input, calendar, intent) {
  if (/[?？]/.test(input.original)) return;
  let text = topicKey(input.parsed).replace(/^(?:(?:minh|toi) doi y roi |(?:minh|toi) muon |(?:ban )?giup (?:minh|toi) |vui long |cho (?:minh|toi) |vay |the )+/, '')
    .replace(/ (?:nhe|thoi|(?:gium|dum|giup) (?:minh|toi|to))$/, '');
  const before = keepBefore.exec(text);
  const after = keepAfter.exec(text);
  if (before && after) return;
  const keep = (before ?? after)?.[1];
  if (keep) text = text.replace(before ? keepBefore : keepAfter,'');
  text = text.replace(/^(?:chi )?(?:muon )?/,'');
  const match = guardedMove.exec(text) ?? guardedRemoval.exec(text);
  if (!match || !keep && text.startsWith('cho ')) return;
  const [,change,clock] = match;
  const visits = calendar.events.filter(e=>e.placeId).toSorted((a,b)=>a.start-b.start);
  const resolve = word => visits[visitPosition(word,visits.length)-1];
  const held = keep && resolve(keep);
  const event = resolve(change);
  const ask = { reply:'Bạn muốn giữ lượt nào và chỉnh lượt nào trong lịch nháp?' };
  if (!event || keep && (!held || held.id === event.id)) return ask;
  const type = clock ? 'move' : 'remove';
  if (clock && (input.times.length !== 1 || input.times[0].kind !== 'start')) return ask;
  if (intent) {
    const ids = new Set([held?.id,event.id].filter(Boolean));
    const [time] = intent.changes;
    if (!['execute','preview'].includes(intent.mode) || intent.missing.length ||
        !intent.intents.includes(type) || intent.intents.some(x=>x!==type && !(held && x==='preserve')) ||
        intent.targets.length !== ids.size || intent.targets.some(t=>t.kind!=='visit' || !ids.delete(t.ref)) ||
        intent.changes.length !== Number(Boolean(clock)) ||
        clock && (time.field!=='time' || time.strength!=='required' || !['add','replace'].includes(time.operation) ||
          time.scope!=='item' || time.value!==timeOf(input.times[0].minutes))) return ask;
  }
  if (event.fixed) return {reply:'Lượt này có giờ cố định. Bạn muốn điều chỉnh mục nào khác?'};
  const command = {type,id:event.id};
  if (clock) command.start = dayStart(event.start) + input.times[0].minutes;
  const name = visit => visit.title + (visits.some(v=>v.id!==visit.id && v.title===visit.title) ?
    ' (' + momentLabel(visit.start) + ')' : '');
  const label = (clock ? 'Dời ' : 'Bỏ ') + name(event) + (held ? '. Giữ nguyên ' + name(held) : '');
  return intent?.mode === 'preview' ? {preview:command,reply:label} : {command,label};
}

export function keepFirstReplacement(text) {
  return /^giu (?:nguyen )?(hai|ba|[1-9]\d*) diem dau (?:doi|thay) diem cuoi(?: (?:bang|sang) (.+?)(?: khac)?)?(?: nhe)?$/.exec(text);
}

export function visitEdit(message, calendar, catalog, pending, references = [], context = {}) {
  let text = topicKey(message.replace(/(\d{1,2})\s*(?:h|giờ|:)\s*(\d{2})(?!\d)/iu, '$1h $2'))
    .replace(/^(?:lam on |hay |vui long |minh muon |toi muon (?!(?:an gan)))/u, '')
    .replace(/ (?:giup (?:toi|minh)|nhe|di|voi)$/u, '');
  if (/^(?:(?:thoi )?bo yeu cau(?: vua roi)?|huy(?: thao tac| yeu cau)?|dung lai|(?:thoi )?giu nguyen(?: nhu cu)?|thoi)$/u.test(text)) {
    return { reply: 'Đã dừng yêu cầu. Lịch nháp được giữ nguyên.' };
  }
  if (/^giu (?:nguyen )?(?:nhung |cac )?(?:cho|diem|luot) khac$/u.test(text)) {
    return { reply: 'Mình sẽ giữ các lượt khác. Bạn muốn chỉnh lượt nào?', pending };
  }
  const consult = /[?？]/u.test(message) || /^(?:co the|neu|lieu|thu|xem truoc|cho xem|dung|khong)\b/u.test(text) || /\b(?:duoc khong|thi sao)$/u.test(text);
  if (consult && /\b(?:doi|thay) (?:cho|quan|diem) (?:nay|do|vua roi)\b/u.test(text)) {
    return { reply: 'Có thể xem các lựa chọn thay thế. Bạn muốn đổi sang loại địa điểm nào?' };
  }
  if (consult && /^(?:thu|xem truoc|cho xem) /u.test(text) && /\b(?:doi|lui|chuyen|day|bo|xoa)\b/u.test(text)) {
    const preview = visitEdit(text.replace(/^(?:thu|xem truoc|cho xem) /u, '').replace(/ (?:xem|thi) sao$/, '').replace(/^day /,'doi '), calendar, catalog, pending, references, context);
    if (preview?.command) return { preview: preview.command, reply: preview.label };
    return { reply: preview?.reply ?? 'Bạn muốn xem trước thay đổi nào?' };
  }
  if (consult && !(pending && /\b(?:gia bao nhieu|bao nhieu tien)\b/u.test(text))) return null;
  const visits = calendar.events.filter(e => e.placeId).toSorted((a,b) => a.start-b.start);
  const places = new Map(catalog.map(p => [p.id,p]));
  const keepDinner = / giu (?:nguyen )?bua toi$/.test(text);
  if (keepDinner) text = text.replace(/ giu (?:nguyen )?bua toi$/, '');
  const keepFirst = keepFirstReplacement(text);
  const replacement = /^(?:thay|doi) (?:quan|diem|cho) (?:nay|do|vua them) bang (.+)$/.exec(text);
  if (keepFirst) {
    const count = Number(({hai:2,ba:3})[keepFirst[1]] ?? keepFirst[1]);
    if (visits.length <= count) return { reply:'Điểm cuối cũng thuộc các điểm cần giữ. Bạn muốn đổi điểm nào?' };
    text = 'doi diem nay';
  }
  if (replacement) text = 'doi quan nay';
  const implicit = /^(?:dich|day|lui|doi) (xuong|len som hon|len|som hon|muon hon) (.+)$/u.exec(text);
  if (implicit) {
    const direction = implicit[1] === 'xuong' ? 'muon hon' : implicit[1].startsWith('len') ? 'som hon' : implicit[1];
    text = 'doi cho nay ' + direction + ' ' + implicit[2].replace(/^mot /u, '1 ');
  }
  const move = /^(?:doi|chuyen|lui) (.+) (?:sang|den|toi|luc) (\d{1,2})(?:h| gio)(?: (\d{2}))?$/.exec(text);
  const relative = /^(doi|chuyen|lui|day) (.+?) (muon hon |tre hon |som hon |them )?(?:(\d+) (phut|tieng|gio)|nua (?:tieng|gio))$/u.exec(text);
  const remove = /^(?:bo|xoa) (?:luot ghe|diem|cho|quan) (?:thu (nhat|hai|ba|\d+)|cuoi(?: cung)?|dau tien)$/u.exec(text);
  const replace = !move && !relative && replacementIntent(text);
  const pronoun = /^(?:quan|cho|diem) (?:nay|do|vua roi|vua chon)$/u;
  if (/^(?:bo|xoa) (?:cai|diem|cho) vua them$/u.test(text)) {
    if (visits.length !== 1) return { reply: 'Bạn muốn bỏ lượt nào trong nháp?' };
    text = 'bo diem nay';
  }
  const dropReference = /^(?:bo|xoa) (?:quan|cho|diem) (?:nay|do|vua roi|vua chon)$/u.test(text);
  const target = (relative?.[2] ?? move?.[1] ?? '').replace(/^(?:lich |luot ghe )?(?:uong |quan )?(?=ca phe$)/u, '');
  const referenced = dropReference || replace === 'reference' || pronoun.test(target);
  if (relative && !relative[3] && relative[1] !== 'lui') {
    return { reply: 'Bạn muốn dời sớm hơn hay muộn hơn?' };
  }
  if (pronoun.test(text)) return { reply: 'Bạn muốn hỏi gì về quán hoặc lượt ghé nào?' };
  const index = /^(?:chon )?(?:phuong an |muc )?(?:thu )?(nhat|hai|ba|\d+)$/.exec(text);
  const named = pending?.ids.filter(id => {
    const name = visits.find(event => event.id === id)?.title ?? places.get(id)?.name;
    return name && topicKey(name) === text.replace(/^chon /u, '');
  });
  const pick = Boolean(pending && (index || named?.length));

  const criteria = pick ? pending.criteria : keepFirst?.[2] ?? replacement?.[1];
  const selection = index ? pending?.ids[Number(({nhat:1,hai:2,ba:3})[index[1]] ?? index[1])-1] : named?.length === 1 && named[0];
  if (pending && /\b(?:gia bao nhieu|bao nhieu tien)\b/u.test(text)) {
    const number = /(?:thu |muc |quan |phuong an )(nhat|hai|ba|\d+)\b/u.exec(text)?.[1];
    const id = pending.ids[Number(({nhat:1,hai:2,ba:3})[number] ?? number)-1];
    const place = places.get(pending.targetId ? id : visits.find(event => event.id === id)?.placeId);
    if (!place) return { reply: 'Bạn hỏi giá mục số mấy trong danh sách?', pending };
    const price = place.cost == null ? 'Chưa xác minh giá lượt ghé.' : place.cost.toLocaleString('vi-VN') + ' ₫/người.';
    return { reply: place.name + ' · ' + price, pending };
  }
  if (!(move || relative || remove || replace || referenced || pick)) return null;
  if (pick && !selection) return { reply: 'Bạn chọn số nào trong danh sách?', pending };
  if (pick && pending.version !== JSON.stringify(calendar)) return { reply: 'Lịch vừa đổi. Hãy gửi lại yêu cầu để chọn đúng lượt.' };
  const op = pick ? pending.op : move || relative ? 'move' : remove || dropReference ? 'remove' : 'chooseReplacement';
  const intent = pick ? pending.intent : replace;
  const offset = pick ? pending.offset : relative && (relative[3] === 'som hon ' ? -1 : 1) *
    (relative[4] ? Number(relative[4]) * (relative[5] === 'phut' ? 1 : 60) : 30);
  const startMinute = pick ? pending.startMinute : move && Number(move[2])*60+Number(move[3] || 0);
  if (move && (Number(move[2]) >= 24 || Number(move[3]) >= 60)) {
    return { reply: 'Giờ chưa hợp lệ. Bạn muốn dời sang giờ nào, ví dụ 15:30?' };
  }
  const positionMatch = ordinal.exec(target);
  const latest = /^(?:quan|diem|luot ghe) vua them$/.test(target) || replacement?.[0].includes('vua them');
  let targets;
  if (pick) targets = visits.filter(e => e.id === (pending.targetId ?? selection));
  else if (latest) targets = visits.filter(event => event.id === context.lastAddedId);
  else if (keepFirst) targets = visits.slice(-1);
  else if (positionMatch) {
    const n = positionMatch[1];
    const position = visitPosition(n, visits.length);
    targets = visits.filter((_, index) => index === position - 1);
  }
  else if (target === 'luot ghe' || target === 'diem') targets = visits;
  else if (referenced && context.visitId) targets = visits.filter(event => event.id === context.visitId);
  else if (referenced) targets = visits.filter(event => !references.length || references.includes(event.placeId));
  else if (remove) {
    const index = remove[1] ? Number(({ nhat: 1, hai: 2, ba: 3 })[remove[1]] ?? remove[1]) - 1
      : text.includes('cuoi') ? visits.length - 1 : 0;
    targets = visits.filter((_, i) => i === index);
  }
  else if (intent === 'meal' || intent === 'near') targets = visits.filter(e => e.category === 'food' || isMeal(places.get(e.placeId)));
  else if (target === 'ca phe' || intent === 'cafe') targets = visits.filter(e => isCafeVisit(e, places.get(e.placeId)));
  else targets = visits.filter(e => topicKey(e.title) === target);
  const choose = (items, targetId) => ({reply:'Bạn chọn mục nào? '+items.map((e,i)=> (i+1)+'. '+e.label).join(' · ')+'. Trả lời “Chọn 1”, “Chọn 2”…',
    pending:{op,intent,offset,startMinute,targetId,criteria,keepDinner:keepDinner || pick && pending.keepDinner,labels:items.map(e=>e.label),ids:items.map(e=>e.id),version:JSON.stringify(calendar)}});
  if (!targets.length) return {reply:'Chưa tìm thấy lượt ghé phù hợp trong nháp. Bạn muốn chỉnh lượt nào?'};
  if (targets.length > 1) return choose(targets.map(e=>({id:e.id,label:e.title+' · '+momentLabel(e.start)})));
  const event = targets[0];
  if ((keepDinner || pick && pending.keepDinner) && (matchesTopic(event.title, 'bữa tối') ||
      event.category === 'food' && event.start - dayStart(event.start) >= 17*60)) {
    return {reply:'Đây có thể là bữa tối cần giữ nguyên. Bạn muốn chỉnh lượt khác nào?'};
  }
  if (event.fixed) return {reply:'Lượt này có giờ cố định. Bạn muốn điều chỉnh mục nào khác?'};
  if (op === 'chooseReplacement') {
    if (event.workshop || event.sessionId) return {reply:'Lượt này gắn với khung sự kiện. Bạn muốn chỉnh lượt nào khác?'};
    const current = places.get(event.placeId);
    const kind = intent === 'near' || intent === 'meal' || event.category === 'food' || isMeal(current)
      ? 'meal' : isCafeVisit(event, current) ? 'cafe' : 'activity';
    const cafes = visits.filter(e => e.id !== event.id && isCafeVisit(e, places.get(e.placeId)));
    const anchor = cafes.length === 1 ? places.get(cafes[0].placeId) : null;
    const distance = anchor && current && walkMinutes(anchor, current);
    if (intent === 'near' && distance == null) return { reply: 'Cần xác định một quán cà phê và chặng đi hiện tại để so khoảng cách.' };
    if (!current) return { reply: 'Chưa xác minh được địa điểm hiện tại. Hãy chọn lại lượt ghé.' };
    const pool = criteria ? searchLibraryPlaces(criteria, '', catalog) : catalog;
    const options = pool.filter(place => {
      if (place.explore && !place.hours?.length) return false;
      if (current?.wardId && context.wardIds?.includes(current.wardId) && !context.wardIds.includes(place.wardId)) return false;
      if (place.hours?.length && openingNote({ ...event, placeId: place.id }, { [place.id]: place })) return false;
      if (!compatible(place, current, event, kind, context.criteria?.[event.id])) return false;
      if (context.mealCaps?.[event.id] != null && (place.cost == null || place.cost > context.mealCaps[event.id])) return false;
      if (context.check && !context.check(event, place)) return false;
      if (intent !== 'near') return true;
      const minutes = walkMinutes(anchor, place);
      return minutes != null && minutes < distance;
    });
    if (!options.length && keepFirst && criteria && pool.some(place=>place.id===event.placeId))
      return {reply:'Ngoài ' + current.name + ', chưa có nơi khác đủ căn cứ cho món hoặc hoạt động này. Mình giữ nguyên lịch. Bạn muốn đổi tiêu chí nào?'};
    if (!options.length && criteria) return {reply:'Chưa có nơi thay thế đủ căn cứ cho tiêu chí này. Mình giữ nguyên lịch. Bạn muốn tìm theo tiêu chí nào khác?'};
    if (!options.length) return {reply:'Library chưa có lựa chọn khác đủ căn cứ. Bạn muốn nới điều kiện nào?'};
    const question = choose(options.map(place => ({id:place.id, label:place.name+' · '+(place.address ?? '')})), event.id);
    return {reply:'Bạn muốn thay '+event.title+' bằng quán nào? '+question.reply,
      pending:{...question.pending, op:'destination', snapshots:options.map(placeDecision), original:placeDecision(current),
        anchor: intent === 'near' ? { id: anchor.id, decision: placeDecision(anchor) } : null}};
  }
  if (op === 'destination') {
    const place = places.get(selection);
    if (pending.anchor && placeDecision(places.get(pending.anchor.id)) !== pending.anchor.decision) {
      return {reply:'Điểm xuất phát vừa đổi. Hãy kiểm tra lại chặng đi.'};
    }
    if (criteria && !searchLibraryPlaces(criteria, '', catalog).some(p=>p.id === selection))
      return {reply:'Tiêu chí đã chọn chưa được xác minh lại. Mình giữ nguyên lịch.'};
    if (!place || !pending.original || placeDecision(places.get(event.placeId)) !== pending.original ||
        placeDecision(place) !== pending.snapshots[pending.ids.indexOf(selection)]) {
      return {reply:'Dữ liệu địa điểm vừa đổi. Hãy chọn lại quán thay thế.'};
    }
    return {command:{type:'edit', id:event.id, event:{placeId:place.id, title:place.name, category:placeCategory(place)}},
      label:'Đổi '+event.title+' sang '+place.name};
  }
  if (op === 'remove') return {command:{type:'remove',id:event.id},label:'Bỏ '+event.title};
  if (op === 'move') {
    const start = offset != null ? event.start + offset : dayStart(event.start) + startMinute;
    if (!Number.isSafeInteger(start) || dayStart(start) !== dayStart(event.start)) {
      return {reply:'Giờ mới nằm ngoài ngày đang chọn. Bạn muốn dời sang giờ nào?'};
    }
    return {command:{type:'move',id:event.id,start},label:'Dời '+event.title};
  }
  return { reply: 'Hãy gửi lại yêu cầu để kiểm tra lựa chọn mới nhất.' };
}
