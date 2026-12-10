import { dayStart, momentLabel, placeCategory } from './calendar.js';
import { matchesTopic, topicKey } from './library-topics.js';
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
    placeCategory(place) === 'cafe' || matchesTopic(place?.name, 'cà phê'));
}

export function visitEdit(message, calendar, catalog, pending, references = []) {
  if (/[?？]/u.test(message)) return null;
  // Preserve the time separator before topicKey strips punctuation.
  const text = topicKey(message.replace(/(\d{1,2})\s*(?:h|giờ|:)\s*(\d{2})(?!\d)/iu, '$1h $2'));
  const visits = calendar.events.filter(e => e.placeId).toSorted((a,b) => a.start-b.start);
  const places = new Map(catalog.map(p => [p.id,p]));
  const move = /^(?:doi|chuyen) (.+) (?:sang|den|luc) (\d{1,2})(?:h| gio)(?: (\d{2}))?(?: nhe)?$/.exec(text);
  const remove = /^(?:bo|xoa) luot ghe (?:thu (nhat|hai|ba|\d+)|cuoi(?: cung)?|dau tien)(?: nhe)?$/.exec(text);
  const replace = text === 'giu ca phe doi cho an sang quan gan hon';
  const pronoun = /^(?:quan|cho) (?:nay|do)$/u;
  const dropReference = /^(?:bo|xoa) (?:quan|cho) (?:nay|do)$/u.test(text);
  const changeReference = /^doi (?:quan|cho) (?:nay|do) sang cho khac$/u.test(text);
  const referenced = dropReference || changeReference || move && pronoun.test(move[1]);
  if (pronoun.test(text)) return { reply: 'Bạn muốn hỏi gì về quán hoặc lượt ghé nào?' };
  const index = /^(?:chon )?(\d+)$/.exec(text);
  const named = pending?.ids.filter(id => {
    const name = visits.find(event => event.id === id)?.title ?? places.get(id)?.name;
    return name && topicKey(name) === text.replace(/^chon /u, '');
  });
  const pick = Boolean(pending && (index || named?.length));
  if (!(move || remove || replace || referenced || pick)) return null;
  const selection = index ? pending?.ids[Number(index[1])-1] : named?.length === 1 && named[0];
  if (pick && !selection) return { reply: 'Bạn chọn số nào trong danh sách?', pending };
  if (pick && pending.version !== JSON.stringify(calendar)) return { reply: 'Lịch vừa đổi. Hãy gửi lại yêu cầu để chọn đúng lượt.' };
  const op = pick ? pending.op : move ? 'move' : remove || dropReference ? 'remove' : changeReference ? 'chooseReplacement' : 'replace';
  const startMinute = pick ? pending.startMinute : move && Number(move[2])*60+Number(move[3] || 0);
  if (move && (Number(move[2]) >= 24 || Number(move[3]) >= 60)) {
    return { reply: 'Giờ chưa hợp lệ. Bạn muốn dời sang giờ nào, ví dụ 15:30?' };
  }
  let targets;
  if (pick) targets = visits.filter(e => e.id === (pending.targetId ?? selection));
  else if (referenced) targets = visits.filter(event => !references.length || references.includes(event.placeId));
  else if (remove) {
    const index = remove[1] ? Number(({ nhat: 1, hai: 2, ba: 3 })[remove[1]] ?? remove[1]) - 1
      : text.includes('cuoi') ? visits.length - 1 : 0;
    targets = visits.filter((_, i) => i === index);
  }
  else targets = visits.filter(e => op === 'replace' ? e.category === 'food' || isMeal(places.get(e.placeId)) :
    topicKey(e.title) === move[1] || move[1] === 'ca phe' && isCafeVisit(e, places.get(e.placeId)));
  const choose = (items, targetId) => ({reply:'Bạn chọn mục nào? '+items.map((e,i)=> (i+1)+'. '+e.label).join(' · ')+'. Trả lời “Chọn 1”, “Chọn 2”…',
    pending:{op,startMinute,targetId,ids:items.map(e=>e.id),version:JSON.stringify(calendar)}});
  if (!targets.length) return {reply:'Chưa tìm thấy lượt ghé phù hợp trong nháp. Bạn muốn chỉnh lượt nào?'};
  if (targets.length > 1) return choose(targets.map(e=>({id:e.id,label:e.title+' · '+momentLabel(e.start)})));
  const event = targets[0];
  if (event.fixed) return {reply:'Lượt này có giờ cố định. Bạn muốn điều chỉnh mục nào khác?'};
  if (op === 'chooseReplacement') {
    if (event.workshop || event.sessionId) return {reply:'Lượt này gắn với khung sự kiện. Bạn muốn chỉnh lượt nào khác?'};
    const meal = event.category === 'food' || isMeal(places.get(event.placeId));
    const options = catalog.filter(place => place.id !== event.placeId && (!meal || isMeal(place)));
    if (!options.length) return {reply:'Chưa có địa điểm thay thế phù hợp trong Library.'};
    const question = choose(options.map(place => ({id:place.id, label:place.name+' · '+(place.address ?? '')})), event.id);
    return {reply:'Bạn muốn thay '+event.title+' bằng quán nào? '+question.reply,
      pending:{...question.pending, op:'destination', snapshots:options.map(place => JSON.stringify(place))}};
  }
  if (op === 'destination') {
    const place = places.get(selection);
    if (!place || JSON.stringify(place) !== pending.snapshots[pending.ids.indexOf(selection)]) {
      return {reply:'Dữ liệu địa điểm vừa đổi. Hãy chọn lại quán thay thế.'};
    }
    return {command:{type:'edit', id:event.id, event:{placeId:place.id, title:place.name, category:placeCategory(place)}},
      label:'Đổi '+event.title+' sang '+place.name};
  }
  if (op === 'remove') return {command:{type:'remove',id:event.id},label:'Bỏ '+event.title};
  if (op === 'move') {
    if (startMinute >= 1440 || move && Number(move[3]) >= 60) return {reply:'Bạn muốn dời sang giờ nào trong ngày?'};
    return {command:{type:'move',id:event.id,start:dayStart(event.start)+startMinute},label:'Dời '+event.title};
  }
  const prev = visits[visits.indexOf(event)-1];
  const from = places.get(prev?.placeId), old = places.get(event.placeId);
  const distance = from && old && walkMinutes(from,old);
  const options = distance == null ? [] : catalog.filter(p => {
    const minutes = walkMinutes(from,p);
    return p.id !== event.placeId && isMeal(p) && minutes != null && minutes < distance;
  });
  const next = pending?.targetId && pick ? options.find(p=>p.id===selection) : options.length===1 && options[0];
  if (!next) return options.length ? choose(options.map(p=>({id:p.id,label:p.name})),event.id) : {reply:'Chưa có quán ăn gần hơn với chặng đi đã kiểm tra.'};
  return {command:{type:'edit',id:event.id,event:{placeId:next.id,title:next.name}},label:'Đổi '+event.title+' sang '+next.name};
}
