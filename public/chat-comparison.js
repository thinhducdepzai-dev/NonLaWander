import { ordinalReferences, resolveVisitOrdinal, visitPosition } from './chat-routing.js';
import { momentLabel } from './calendar.js';
import { comparisonPlace } from './intent.js';
import { topicKey } from './library-topics.js';

// Compare the named visits, never the first two cards from a previous search.
export function compareVisits(input, calendar, catalog, intent, context) {
  const match = /^so sanh (?:giup (?:minh|toi) )?(?:hai|2) (?:diem|luot ghe) (dau|cuoi)(?: tien)? (?:ve )?(gia(?: va cho ngoi)?|cho ngoi(?: va gia)?)\b/.exec(input.search);
  const visits = calendar.events.filter(e=>e.placeId).toSorted((a,b)=>a.start-b.start);
  const words = ordinalReferences(input.search);
  const prices = /\b(?:gia|re hon|dat hon|chi phi)\b/.test(input.search);
  const pairKey = /\b(?:hai|2) (?:diem|luot(?: ghe)?|cho|noi|quan) (dau|cuoi|sau)\b/.exec(input.search);
  if (!match && !(prices && /\b(?:so sanh|so gia|re hon|dat hon)\b/.test(input.search) &&
      (words.length===2 || pairKey))) return;
  const end = match?.[1] ?? pairKey?.[1];
  const pair = end ? (end==='dau' ? visits.slice(0,2) : visits.slice(-2)) :
    words.map(word=>resolveVisitOrdinal(word,visits)).filter(Boolean);
  const ids = pair.map(e=>e.placeId);
  const ask = {reply:'Bạn muốn so sánh hai địa điểm khác nhau nào trong chuyến?'};
  if (new Set(ids).size !== 2) return ask;
  if (intent) {
    const refs = intent.targets.map(t=>comparisonPlace(t,context));
    if (!intent.intents.includes('compare') || intent.intents.some(i=>!['compare','information','price'].includes(i)) ||
        refs.length !== 2 || !ids.every(id=>refs.includes(id))) return ask;
  }
  return describePair(input,pair,catalog,match?.[2] ?? 'gia');
}

export function describePair(input,pair,catalog,attribute) {
  const ids = pair.map(e=>e.placeId);
  if (ids.length!==2 || ids[0]===ids[1]) return {reply:'Bạn muốn so sánh hai nơi nào?'};
  const branches = ids.map(id=>catalog.find(p=>p.id===id && !p.unavailable));
  if (branches.some(p=>!p)) return {reply:'Chưa đọc được đủ dữ kiện của hai chi nhánh này trong Explore.'};
  const details = branches.map(place=>{
    const facts = [place.name];
    if (attribute.includes('gia')) facts.push(place.cost == null ? 'Chưa xác minh giá trọn lượt' :
      'Giá trọn lượt ' + place.cost.toLocaleString('vi-VN') + ' ₫/người');
    if (attribute.includes('cho ngoi')) {
      const seating = place.explore?.features?.find(f=>f.kind !== 'suggestion' && f.url && /\b(?:cho ngoi|ban ghe|ghe ngoi)\b/.test(topicKey(f.note)));
      facts.push(seating ? 'Nguồn mô tả “' + seating.note + '”. Chưa xác minh còn chỗ' : 'Chưa có thông tin cụ thể về chỗ ngồi');
    }
    return facts.join(' · ') + '.';
  });
  const {budget} = input;
  if (budget) {
    const people = [...input.search.matchAll(/\b([1-9]\d*) nguoi\b/g)];
    if (budget.amounts.length !== 1 || budget.minimum != null || !['group','person'].includes(budget.unit) || people.length > 1)
      return {reply:'Bạn muốn dùng mức ngân sách nào cho cả nhóm hay mỗi người?'};
    const scope = budget.unit === 'person' ? 'mỗi người' : 'cả nhóm' + (people.length ? ' ' + people[0][1] + ' người' : '');
    details.push('Ngân sách ' + budget.amounts[0].toLocaleString('vi-VN') + ' ₫ cho ' + scope + '. Chưa xác nhận tổng chi phí.');
  }
  return {reply:details.join('\n'), ids, referenceOptions:branches.map(({id,name},i)=>({id,name,visitId:pair[i].id}))};
}

// A position in the last comparison may refer to a different visit in the draft.
// Compare Visit IDs even for two visits to the same branch.
export function comparisonEditQuestion(text, options, visits) {
  if (!options?.length) return;
  const words = text.replaceAll('doi chieu',' ').replaceAll('trong chuyen',' ').split(' ');
  if (!words.some(w=>['xoa','bo','doi','chuyen','lui','thay','giu','day','dich'].includes(w)) ||
      !words.some(w=>['diem','quan','cho','luot','lan','muc','cai','noi','thu'].includes(w))) return;
  const ordered = visits.toSorted((a,b)=>a.start-b.start);
  const positions = ordinalReferences(text);
  if (!positions.length || /\b(?:nay|do|vua roi)\b/.test(text)) return 'Bạn muốn chỉnh lượt thứ mấy trong lịch nháp?';
  for (const word of positions) {
    if (!resolveVisitOrdinal(word,ordered,options))
      return 'Thứ tự trong cặp vừa so sánh khác với thứ tự lịch. Bạn muốn chỉnh lượt thứ mấy tính từ đầu lịch nháp?';
  }
}

// Only offer two alternatives if both still identify live visits. A response
// chooses a target, never confirms deletion.
export function removalChoices(input, options, calendar) {
  if (!/^(?:xoa|bo) (?:diem|luot ghe|quan) (?:thu )?\w+(?: di| nhe)?$/.test(input.search) ||
      /[?？]/.test(input.original)) return;
  const [position] = ordinalReferences(input.search);
  if (!position) return;
  const ordered=calendar.events.filter(e=>e.placeId).toSorted((a,b)=>a.start-b.start);
  const option=options?.[visitPosition(position,options.length)-1];
  const fromPair=ordered.find(e=>e.id===option?.visitId && e.placeId===option.id);
  const fromSchedule=ordered[visitPosition(position,ordered.length)-1];
  if (!fromPair || !fromSchedule || fromPair.id===fromSchedule.id) return;
  const events=[fromSchedule,fromPair];
  return {op:'remove',ids:events.map(e=>e.id),version:JSON.stringify(calendar),scope:'comparison',
    labels:events.map(e=>e.title+' · '+momentLabel(e.start))};
}

export function removalPreview(input,pending,calendar) {
  if (pending?.scope!=='comparison' || pending.op!=='remove' || pending.version!==JSON.stringify(calendar) ||
      !/\b(?:xem truoc|mo phong|xem thu)\b/.test(input.search) ||
      !/\b(?:tu dau lich|trong lich|tren lich)\b/.test(input.search) ||
      /\b(?:dung|khong|khoan|chua|huy|giu|chuyen|doi|them|thay)\b/.test(input.search)) return;
  const positions=ordinalReferences(input.search);
  if (positions.length!==1) return;
  const ordered=calendar.events.filter(e=>e.placeId).toSorted((a,b)=>a.start-b.start);
  const event=ordered[visitPosition(positions[0],ordered.length)-1];
  if (event && !event.fixed && pending.ids.includes(event.id)) return event;
}
