import { topicKey } from './library-topics.js';

export function isExploreCatalog(catalog) {
  return catalog.length > 0 && catalog.every(place => Array.isArray(place.explore?.features));
}

// Vocabulary maps to evidence, never to branch IDs. Keep broad outdoor spaces
// separate from the OSM seating amenity, and suggestions weaker than facts.
const aliases = {
  green: ['khong gian xanh','nhieu cay xanh'], lake: ['ngam ho','view dep','tam nhin','nhin ra ho'],
  rooftop: ['rooftop'], study: ['hoc','tu hoc','hoc bai'], friends: ['ban be'],
  vintage: ['co dien'], food: ['an uong','di an','quan an','an gi'], hoankiem: ['ho hoan kiem'],
  photo: ['chup hinh'], quiet: ['yen tinh','yen ang'], family: ['ca nha'],
  indoor: ['tranh mua','tru mua','troi mua'], cafe: ['coffee'],
};
const normalize = value => topicKey(value).replace(/\bwi fi\b/g,'wifi').replace(/\bmay lanh\b/g,'dieu hoa')
  .replace(/\b(?:cho )?ngoi ngoai troi\b/g,'cho ngoi ngoai troi');
const contains = (text, phrase) => (' ' + text + ' ').includes(' ' + phrase + ' ');
const venue = place => normalize(place.description?.split(' · ')[0]);
const connectors = /^(?:goi y|tim kiem|tim|tu van|tham khao|cho minh|cho toi|hay|vui long|minh|toi|muon|can|bat buoc|phai|mot|noi|dia diem|diem(?! tam\b)|di choi|di cung|cung|di voi|di|cho|quan|de|duoc|o dau|dau|nao|nhi|nhe|thi|nen|khi|quanh|tai|o|uong|ghe|xem|co|va|voi|ha noi|kham pha|trai nghiem|choi|tham gia|an|ban)(?: |$)/;

function clauses(words, catalog) {
  // A negative attribute needs explicit evidence of absence. Only exclude
  // a known identity or a primary type, never infer absence from missing tags.
  const parts = words.split(/\b(?:nhung )?(?:tru(?! mua\b)|ngoai tru|bo qua|khong phai)\b/);
  const [positive, excluded] = parts.map(s=>s.trim());
  if (parts.length > 2 || !positive || excluded === '' || /\bkhong\b(?! gian\b)|\b(?:dung|chua|hoac)\b/.test(positive)) return;
  if (excluded && !catalog.some(p => normalize(p.name) === excluded || venue(p) === excluded)) return;
  const [hard, soft, extra] = positive.split(/\buu tien\b/).map(s=>s.trim());
  if (extra !== undefined || soft === '' || soft && /\b(?:bat buoc|phai|nhung|can|chi|toi da|duoi|tren|tu|den)\b|[0-9]/.test(soft)) return;
  return {hard, soft, excluded};
}

export function exploreRequest(query, catalog) {
  const parsed = clauses(normalize(query).replace(/(?: duoc)? khong$/, ''), catalog);
  return { required:parsed?.hard ?? null, preferred:parsed?.soft ?? null, excluded:parsed?.excluded ?? null,
    unresolved:parsed ? null : query };
}

function evidence(place) {
  const terms = new Map();
  const add = (term, weight = 3) => {
    if (term) terms.set(term, Math.max(weight, terms.get(term) ?? 0));
  };
  for (const {id,label,kind} of place.explore.features) {
    const weight = kind === 'suggestion' ? 1 : kind === 'review' ? 2 : 3;
    for (const term of [normalize(label), ...(aliases[id] ?? [])]) add(term,weight);
  }
  // Only structured tags, not the caveats or free text following them.
  for (const tag of (place.description ?? '').split('.')[0].split(' · ')) {
    const term = normalize(tag);
    if (term !== 'ha noi') add(term);
  }
  if (terms.has('quan ca phe')) add('ca phe');
  if (place.icon === 'food' || terms.has('nha hang') || terms.has('do an nhanh')) {
    for (const alias of aliases.food) add(alias);
  }
  const title = normalize(place.name);
  const address = normalize(place.address);
  const zone = normalize(place.explore.zone);
  // Folding merges phở (dish) with phố (street). Match the dish only
  // where it is actually named, never from an address or a street token.
  if (/(?:^|\s)phở(?:\s|$)/iu.test(place.name.normalize('NFC'))) add('pho');
  add(title, 20);
  add(address);
  add(zone);
  return {title, address, zone, terms: [...terms].sort(([a],[b])=>b.length-a.length)};
}

function scoreClause(query, {title,address,zone,terms}) {
  let rest = query;
  let score = 0;
  while (rest) {
    if (/^pho co\b/.test(rest) && !terms.some(([term])=>term==='pho co')) return 0;
    const pair = terms.find(([term]) => rest === term || rest.startsWith(term + ' '));
    if (pair) {
      score += pair[1];
      rest = rest.slice(pair[0].length).trimStart();
      continue;
    }
    if (/^quan ca phe\b/.test(rest)) return 0;
    // A residual phrase must occur intact in the name or location. Don't
    // match individual words across unrelated snippets or treat phố as phở.
    const head = rest.split(/\b(?:va|o|tai|co|voi|de|nhe|nhi)\b/)[0].trim();
    if (head && head !== 'pho' && (contains(title,head) || contains(address,head) || contains(zone,head))) {
      score += 4;
      rest = rest.slice(head.length).trimStart();
      continue;
    }
    // Don't consume a missing compound constraint as two filler words.
    if (/^(?:an uong|di an|quan an|an gi|cho ngoi|khong gian|ban cong|banh mi|di bo)\b/.test(rest)) return 0;
    const next = rest.replace(connectors,'');
    if (next === rest) return 0;
    rest = next;
  }
  return score;
}

// View evidence is only an alternative to a request for a waterside location.
export function lakeViewAlternatives(query, catalog) {
  if (!/\bben ho$/.test(query)) return;
  return searchExplore(query.replace(/ben ho$/, 'view ho'), catalog)
    .filter(p=>p.explore.features.some(f=>f.id==='lake' && f.kind!=='suggestion' && f.url)).slice(0,5);
}

// Only score the optional clause on branches that already passed the filters.
export function preferredExploreIds(query, matches, catalog) {
  const {preferred} = exploreRequest(query, catalog);
  return new Set(preferred ? matches.filter(p=>scoreClause(preferred,evidence(p))).map(p=>p.id) : []);
}

export function searchExplore(query, catalog) {
  const key = normalize(query);
  if (!key) return query?.trim() ? [] : catalog.slice();
  const words = key.replace(/\b(?:duoc )?khong$/, '').trim();
  if (!words || /\b(?:va|co ca|bat buoc|phai|nhung|ngoai tru)$/.test(words)) return [];
  const parsed = clauses(words, catalog);
  return catalog.map(place => {
    const title = normalize(place.name);
    if (key === title) return {place,score:100};
    if (!parsed || parsed.excluded && [title,venue(place)].includes(parsed.excluded)) return {place,score:0};
    const {hard,soft} = parsed;
    const facts = evidence(place);
    let score = scoreClause(hard, facts);
    if (!soft && !parsed.excluded && key !== 'pho' && !/\b(?:va|can|tim|goi y)\b/.test(key)) {
      if (title.includes(key)) score = 90;
      else if ([facts.address,facts.zone,normalize(place.category)].some(value=>value.includes(key)) &&
        !['ca phe','quan ca phe'].includes(key)) score = Math.max(8,score);
    }
    if (soft) {
      const bonus = scoreClause(soft, facts);
      if (!hard || /^(?:goi y|tim)$/.test(hard)) score = bonus;
      else if (score && bonus) score += 30;
    }
    return {place,score};
  }).filter(row=>row.score>0).sort((a,b)=>b.score-a.score).map(row=>row.place);
}
