import { wallMinute } from './calendar.js';
import { topicKey } from './library-topics.js';

// Each dated line is a complete offer. Opening hours and undated times are advisory.
export function workshopSlot(message, catalog) {
  const activity = /\b(?:lop|workshop|hoc)\b.*\bpha(?: che)? ca phe trung\b/u;
  if (!activity.test(topicKey(message))) return null;
  const date = message.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/u);
  const clock = message.match(/\b([01]?\d|2[0-3])(?:h|:)([0-5]\d)?\b/iu);
  if (!date || !clock) return null;
  const iso = [date[3],date[2].padStart(2,'0'),date[1].padStart(2,'0')].join('-');
  const time = clock[1].padStart(2,'0') + ':' + (clock[2] ?? '00');
  const offers = [];
  for (const place of catalog) {
    const evidence = place.topicEvidence?.filter(f => f.kind === 'topic' && activity.test(topicKey(f.label))) ?? [];
    for (const source of place.sources ?? []) {
      if (!evidence.some(f => f.sourceUrl === source.url)) continue;
      for (const line of (source.note ?? '').split(/(?<=\.)\s+|\s*;\s*/u)) {
        const match = /^Workshop (\d{4}-\d{2}-\d{2}) ([0-2]\d:[0-5]\d)[–-]([0-2]\d:[0-5]\d) · (\d+(?:\.\d{3})*) ₫\/người\.?$/u.exec(line.trim());
        if (!match || match[1] !== iso || match[2] !== time || match[3] <= time || match[3] >= '24:00') continue;
        const price = Number(match[4].replaceAll('.',''));
        if (!Number.isSafeInteger(price)) continue;
        offers.push({placeId:place.id,title:'Lớp pha cà phê trứng · '+place.name, category:'other',fixed:true,
          start:wallMinute(iso,time),end:wallMinute(iso,match[3]), workshop:{sourceUrl:source.url,price}});
      }
    }
  }
  return offers.length === 1 ? offers[0] : null;
}
