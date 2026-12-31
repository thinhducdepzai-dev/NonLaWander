import { topicKey } from './library-topics.js';

export function isExploreCatalog(catalog) {
  return catalog.length > 0 && catalog.every(place => Array.isArray(place.explore?.features));
}

// Vocabulary maps to evidence, never to branch IDs. Keep broad outdoor spaces
// separate from the OSM seating amenity, and suggestions weaker than facts.
// Keep broad retrieval hints separate from synonyms used to interpret a request.
export const featureAliases = {
  green: ['khong gian xanh','nhieu cay xanh'], lake: ['ngam ho','nhin ra ho'],
  rooftop: ['rooftop'], study: ['hoc','tu hoc','hoc bai'], friends: ['ban be'],
  vintage: ['co dien'], food: ['an uong'], hoankiem: ['ho hoan kiem'],
  photo: ['chup hinh'], quiet: ['yen tinh','yen ang'],
  indoor: ['tranh mua','tru mua'], cafe: ['coffee'],
};
const aliases = {
  ...featureAliases, lake: [...featureAliases.lake,'view dep','tam nhin'],
  food: [...featureAliases.food,'di an','quan an','an gi'], family: ['ca nha'],
  indoor: [...featureAliases.indoor,'troi mua'],
};
const normalize = value => topicKey(value).replace(/\bwi fi\b/g,'wifi').replace(/\bmay lanh\b/g,'dieu hoa')
  .replace(/\b(?:cho )?ngoi ngoai troi\b/g,'cho ngoi ngoai troi');
const contains = (text, phrase) => (' ' + text + ' ').includes(' ' + phrase + ' ');
const venue = place => normalize(place.description?.split(' · ')[0]);

// Keep the span of each feature until modifiers have been bound. Both the
// semantic parser and Explore need the same longest-match vocabulary.
export function featureTokens(text, catalog, {shortNames=false}={}) {
  const labels = new Map();
  for (const place of catalog) {
    if (place.unavailable) continue;
    for (const {id,label} of place.explore?.features ?? []) {
      for (const phrase of [topicKey(label), ...(featureAliases[id] ?? [])])
        if (phrase) labels.set(phrase,{id,label});
    }
  }
  if (shortNames && labels.has('yen tinh')) labels.set('yen',labels.get('yen tinh'));
  if (labels.get('ca phe')?.id==='cafe') labels.set('quan ca phe',labels.get('ca phe'));
  const widths=[...new Set([...labels.keys()].map(key=>key.split(' ').length))].sort((a,b)=>b-a);
  const words=topicKey(text).split(' ').filter(Boolean);
  const tokens=[];
  for (let i=0;i<words.length;) {
    const width=widths.find(n=>i+n<=words.length && labels.has(words.slice(i,i+n).join(' ')));
    if (!width) { tokens.push({phrase:words[i++]}); continue; }
    const phrase=words.slice(i,i+width).join(' ');
    tokens.push({...labels.get(phrase),phrase});
    i+=width;
  }
  return tokens;
}

// Only an activity or audience can take a suitability marker. Degree
// modifiers apply to atmosphere, never to amenities, price or opening hours.
const purposes = new Set(['date','reading','work','study','photo','friends','family']);
const seatedActivities = new Set(['reading','study','work']);
const styles = new Set(['modern','vintage']);
const qualities = new Set(['quiet','slow','modern','vintage','open','green']);
const degree = new Set(['chut','ti','ty','xiu']);
const plurals = new Set(['cac','vai']);
const venues = new Set(['quan','quan ca phe','noi','diem','cho']);
function compileClause(text,catalog) {
  const tokens=featureTokens(text,catalog);
  const parts=[];
  const features=tokens.filter(t=>t.id);
  // A paired conjunction must introduce at least two nonempty conditions.
  // Keep unmatched markers as unknown words instead of widening the search.
  const markers=tokens.flatMap((t,i)=>t.phrase==='vua' ? [i] : []);
  const paired=markers.length>=2 && markers.every((start,i)=>
    tokens.slice(start+1,markers[i+1]).some(t=>t.id));
  let modified=false;
  for (let i=0;i<tokens.length;i++) {
    const {id,phrase}=tokens[i];
    if (plurals.has(phrase) && venues.has(tokens[i+1]?.phrase)) continue;
    if (paired && phrase==='vua' || phrase==='ma' && tokens[i+1]?.phrase==='phai' ||
        phrase==='ngoi' && seatedActivities.has(tokens[i+1]?.id) ||
        phrase==='kieu' && styles.has(tokens[i+1]?.id)) {
      modified=true;
      continue;
    }
    if (phrase==='ma' && tokens[i+1]?.phrase==='con' &&
        tokens.slice(0,i).some(t=>t.id) && tokens.slice(i+2).some(t=>t.id)) {
      parts.push('va');
      i++;
      modified=true;
      continue;
    }
    if (purposes.has(id)) {
      const link = ['cho','voi','de'].includes(parts.at(-1)) ? 1 : 0;
      const marker = parts.at(-1-link);
      if (marker==='hop' || marker==='danh' && parts.at(-1)==='cho') {
        parts.length-=1+link;
        if (marker==='hop' && ['phu','thich'].includes(parts.at(-1))) parts.pop();
        modified=true;
      }
    }
    parts.push(phrase);
    if (qualities.has(id) && tokens[i+1]?.phrase==='mot' && degree.has(tokens[i+2]?.phrase)) {
      modified=true;
      i+=2;
    }
  }
  // Once a feature query is recognised, check every feature on the same
  // branch, including the ones without modifiers.
  return {text:parts.join(' '),bound:modified || features.length>1 ? features : []};
}

const connectors = /^(?:goi y|tim kiem|tim|tu van|tham khao|cho minh|cho toi|hay|vui long|minh|toi|muon|can|bat buoc|phai|mot|noi|dia diem|diem(?! tam\b)|di choi|di cung|cung|di voi|di|cho|quan|de|duoc|o dau|dau|nao|nhi|nhe|thi|nen|khi|quanh|tai|o|uong|ghe|xem|co|va|voi|ha noi|kham pha|trai nghiem|choi|tham gia|an|ban)(?: |$)/;

const queryWords = key => key.replace(/(?: duoc)? khong$/, '').trim();
function clauses(words, catalog) {
  // A negative attribute needs explicit evidence of absence. Only exclude
  // a known identity or a primary type, never infer absence from missing tags.
  const parts = words.split(/\b(?:nhung )?(?:tru(?! mua\b)|ngoai tru|bo qua|khong phai)\b/);
  const [positive, excluded] = parts.map(s=>s.trim());
  if (parts.length > 2 || !positive || excluded === '' || /\bkhong\b(?! gian\b)|\b(?:dung|chua|hoac)\b/.test(positive)) return;
  if (excluded && !catalog.some(p => normalize(p.name) === excluded || venue(p) === excluded)) return;
  const [hard, soft, extra] = positive.split(/\buu tien\b/).map(s=>s.trim());
  if (extra !== undefined || soft === '' || soft && /\b(?:bat buoc|phai|nhung|can|chi|toi da|duoi|tren|tu|den)\b|[0-9]/.test(soft)) return;
  return {hard:compileClause(hard,catalog),soft:soft && compileClause(soft,catalog),excluded};
}

export function exploreRequest(query, catalog) {
  const parsed = clauses(queryWords(normalize(query)),catalog);
  return { required:parsed?.hard.text ?? null, preferred:parsed?.soft?.text ?? null, excluded:parsed?.excluded ?? null,
    unresolved:parsed ? null : query };
}

export function descriptionTags(place) {
  return (place.description ?? '').split('.')[0].split(' · ').map(normalize);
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
  for (const term of descriptionTags(place)) {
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
  return {title, address, zone, place, terms: [...terms].sort(([a],[b])=>b.length-a.length)};
}

function scoreClause({text,bound}, {title,address,zone,terms,place}) {
  // A title or address containing a feature name is not evidence for it.
  for (const {id} of bound) {
    if (id==='cafe' && venue(place)==='quan ca phe') continue;
    if (!place.explore.features.some(f=>f.id===id)) return 0;
  }
  let rest = text;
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
  const preferred = clauses(queryWords(normalize(query)),catalog)?.soft;
  return new Set(preferred ? matches.filter(p=>scoreClause(preferred,evidence(p))).map(p=>p.id) : []);
}

export function searchExplore(query, catalog) {
  const key = normalize(query);
  if (!key) return query?.trim() ? [] : catalog.filter(place=>!place.unavailable);
  const words = queryWords(key);
  if (!words || /\b(?:va|co ca|bat buoc|phai|nhung|ngoai tru)$/.test(words)) return [];
  const parsed = clauses(words, catalog);
  return catalog.map(place => {
    if (place.unavailable) return {place,score:0};
    const title = normalize(place.name);
    if (key === title && !parsed?.hard.bound.length) return {place,score:100};
    if (!parsed || parsed.excluded && [title,venue(place)].includes(parsed.excluded)) return {place,score:0};
    const {hard,soft} = parsed;
    const facts = evidence(place);
    let score = scoreClause(hard, facts);
    if (!soft && !hard.bound.length && !parsed.excluded && key !== 'pho' && !/\b(?:va|can|tim|goi y)\b/.test(key)) {
      if (title.includes(key)) score = 90;
      else if ([facts.address,facts.zone,normalize(place.category)].some(value=>value.includes(key)) &&
        !['ca phe','quan ca phe'].includes(key)) score = Math.max(8,score);
    }
    if (soft) {
      const bonus = scoreClause(soft, facts);
      if (!hard.text || /^(?:goi y|tim)$/.test(hard.text)) score = bonus;
      else if (score && bonus) score += 30;
    }
    return {place,score};
  }).filter(row=>row.score>0).sort((a,b)=>b.score-a.score).map(row=>row.place);
}
