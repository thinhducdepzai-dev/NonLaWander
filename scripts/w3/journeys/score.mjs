import { isDeepStrictEqual as equal } from 'node:util';

const sameSet = (a,b) => equal(a.toSorted(),b.toSorted());
const unknown = /chưa|không có/i;
const linkFacts = ['link','date','feature','unofficial'];

export function gradeReply(label, message, places, previous) {
  const {text, agentPlaces = []} = message;
  const cards = agentPlaces.map(id=>places.findIndex(p=>p.id===id));
  const checks = {};
  const urls = text.match(/https?:\/\/[^\s]+/gu) ?? [];
  const ref = label.ref === 'second' ? previous[1] : label.ref;
  const place = places[ref];
  if (label.cards) {
    checks.intent = cards.length > 0;
    checks.reference = sameSet(cards,label.cards);
  }
  if (label.required) {
    checks.intent = cards.length > 0 && cards.every(i=>places[i]?.explore.features.some(f=>f.id===label.required));
    checks.rank = sameSet(cards.slice(0,label.top.length),label.top);
  }
  if (label.ref != null && !label.write) checks.reference = !!place && text.includes(place.name);
  if (label.empty) checks.intent = !cards.length && /chưa|không tìm|không có/i.test(text);
  if (label.ask) checks.intent = text.toLowerCase().includes(label.ask) && /\?/.test(text);
  if (label.cancel) checks.intent = /đã dừng|đã hủy|giữ nguyên/i.test(text);
  if (label.terms) checks.intent = checks.intent !== false && label.terms.every(t=>text.toLowerCase().includes(t));
  if (label.any) checks.intent = new RegExp(label.any,'i').test(text);
  const source = label.feature && place?.explore.features.find(f=>f.id===label.feature);
  const url = source?.url ?? place?.explore.url;
  if (linkFacts.includes(label.fact) || urls.length)
    checks.url = !!url && urls.length > 0 && urls.every(u=>u===url);
  if (label.fact) {
    const type = {
      address: !!place?.address && text.includes(place.address),
      price: /giá/i.test(text) && unknown.test(text) && !/\d+\s*(?:k|₫|đồng)/i.test(text),
      missing: unknown.test(text) && /giá/i.test(text) && !urls.length,
      compare: label.cards?.every(i=>text.includes(places[i].name)) &&
        (text.match(/chưa[^.\n]*giá/gi) ?? []).length >= 2,
      link: !!urls.length, feature: !!source && !!urls.length,
      date: text.includes(source?.checkedOn ?? place?.explore.stamp?.slice(0,10) ?? 'missing') &&
        (source ? /đối chiếu/i.test(text) : /dữ liệu bản đồ/i.test(text) && /chưa rõ ngày đối chiếu/i.test(text)),
      unofficial: /chưa xác nhận|không phải/i.test(text) && /chính thức/i.test(text)
    }[label.fact];
    checks.intent = checks.intent !== false && !!type;
    checks.grounded = checks.intent && checks.reference === true && checks.url !== false;
  }
  return {checks,cards};
}

export function museum(place) {
  return place?.description?.split(' · ')[0] === 'Bảo tàng';
}

export function expectedEvents(label, before, after, places, selected) {
  const events = structuredClone(before);
  if (label.write === 'plan') {
    return !!selected && after.length === 2 && museum(places.find(p=>p.id===after[0].placeId)) &&
      after[1].placeId === selected && places.some(p=>p.id===selected && p.description.startsWith('Quán cà phê ·')) && after[0].end <= after[1].start &&
      after.every(e=>e.start%1440>=480 && e.end%1440<=720);
  }
  if (label.write === 'add') return after.length===1 && after[0].placeId===places[label.ref].id;
  const event = events[label.visit-1];
  if (label.write === 'remove') events.splice(label.visit-1,1);
  else {
    const delta = label.minute-event.start%1440;
    event.start += delta;
    event.end += delta;
  }
  return equal(events,after);
}

export function summarize(rows) {
  const measures = {};
  for (const key of new Set(rows.flatMap(r=>Object.keys(r.checks)))) {
    const subset = rows.filter(r=>key in r.checks);
    measures[key] = [subset.filter(r=>r.checks[key]).length, subset.length];
  }
  const passed = row=>Object.values(row.checks).every(Boolean);
  const ids = [...new Set(rows.map(r=>r.id))];
  measures.journey = [ids.filter(id=>rows.filter(r=>r.id===id).every(passed)).length,ids.length];
  const sets = rows.filter(r=>r.expected);
  const tp = sets.reduce((n,r)=>n+r.expected.filter(i=>r.cards.includes(i)).length,0);
  const total = sets.reduce((n,r)=>n+r.expected.length+r.cards.length,0);
  return {measures, cardF1:total ? 2*tp/total : null,
    p95ms:rows.map(r=>r.ms).sort((a,b)=>a-b)[Math.ceil(.95*rows.length)-1],
    failures:rows.filter(r=>!passed(r)).map(r=>[r.id,r.step,Object.keys(r.checks).filter(k=>!r.checks[k])])};
}
