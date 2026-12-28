import { topicKey } from './library-topics.js';

const ordinals = { 'dau tien':1, dau:1, nhat:1, nhi:2, hai:2, ba:3, tu:4, bon:4, nam:5, sau:6, bay:7, tam:8, chin:9, muoi:10 };
export function visitPosition(word, count) {
  return word.startsWith('cuoi') ? count : Number(ordinals[word] ?? word);
}

export function ordinalMatches(text) {
  return [...text.matchAll(/\b(?:quan|cho|noi|diem|muc|phuong an|luot(?: ghe)?|lan ghe) (?:dung )?(?:thu )?(dau tien|dau|cuoi(?: cung)?|sau cung|nhat|nhi|hai|ba|tu|bon|nam|sau|bay|tam|chin|muoi|\d+)\b/gu)];
}

export function ordinalReferences(text) {
  return ordinalMatches(text).map(match=>match[1]);
}

// An ordinal is relative to a list. A comparison can have a different order
// even if both entries refer to the same branch as the scheduled visits.
export function resolveVisitOrdinal(word, ordered, pair) {
  const visit = ordered[visitPosition(word,ordered.length)-1];
  if (!visit || !visit.placeId || !visit.id) return;
  if (pair?.length) {
    const option = pair[visitPosition(word,pair.length)-1];
    if (option?.visitId!==visit.id || option.id!==visit.placeId) return;
  }
  return visit;
}

const numbers = ['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín','mười'];
const number = s => /^\d+$/u.test(s) ? Number(s) : numbers.indexOf(s);
const amount = new RegExp('(?<![\\p{L}\\d])(' + numbers.slice(1).join('|') + '|\\d+)( trăm)?\\s*(nghìn|ngàn|triệu|k)( rưỡi)?(?!\\p{L})','giu');
const hour = new RegExp('(?<![\\p{L}\\d])(' + numbers.slice(1).join('|') + '|\\d{1,2})\\s*(?:giờ|h|:)([0-5]\\d|(?<=giờ) [0-5]\\d| rưỡi)?(?: (sáng|chiều|tối))?(?![\\p{L}\\d])','giu');

function validClockUnit(raw,n,text,index) {
  if (raw.trimEnd().endsWith(':') || !/^\d/u.test(n) && !/giờ/iu.test(raw)) return false;
  if (/giờ$/iu.test(raw) && /^\s+\d/u.test(text.slice(index+raw.length))) return false;
  // A quantifier asking for all the times is not a wall clock.
  return !(/cả\s+$/iu.test(text.slice(0,index)) && /giờ$/iu.test(raw));
}

// Preserve the exact wording for semantic frames. Normalization stays in vietnamese().
export function clockQuote(clause) {
  // A written number needs the unit “giờ”. Otherwise “chính” is read as chín + h.
  const matches = [...clause.matchAll(hour)].filter(m=>validClockUnit(m[0],m[1],clause,m.index));
  if (matches.length!==1 || /[+−-]\s*$/u.test(clause.slice(0,matches[0].index))) return;
  return matches[0][0];
}

export function vietnamese(original) {
  const normalized = original.normalize('NFC').trim().replace(/\s+/gu,' ');
  const search = topicKey(normalized);
  // Preserve distinctions that disappear in the Library index.
  const intentKey = topicKey(normalized.replace(/(?<!\p{L})(phố|bạn|bàn|đứng|đổi|dời|an|độ|giơ|đất|đằng|đây|đôi|thứ|bộ|những|dụng|dùng|khoảng|chùa)(?!\p{L})/giu,
    word => ({ 'đổi':'doi', 'dời':'move', 'thứ':'thu', 'dụng':'dung' }[word.toLowerCase()] ?? 'vn'+topicKey(word)))).replace(/\bphuong vnan\b/gu, 'phuong an');
  const times = [], money = [];
  const parsed = normalized.replace(hour,(raw,n,m,period,index) => {
    if (!validClockUnit(raw,n,normalized,index)) return raw;
    period = period?.toLowerCase();
    let h = number(n.toLowerCase());
    const prefix = topicKey(normalized.slice(0,index));
    if (h > 23 || period && h > 12) return raw;
    if (period && period !== 'sáng' && h < 12) h += 12;
    const minutes = h*60 + (m?.trim().toLowerCase() === 'rưỡi' ? 30 : Number(m || 0));
    const kind = /\b(?:trong|keo dai|muon hon|som hon)\b$/u.test(prefix) && !period ? 'duration'
      : /\btruoc$/u.test(prefix) ? 'before' : /\bsau$/u.test(prefix) ? 'after'
      : /\b(?:tam|khoang)$/u.test(prefix) ? 'flexible' : 'start';
    times.push({ kind, minutes });
    return kind === 'duration' ? minutes+' phút' : h+'h'+(minutes%60 ? String(minutes%60).padStart(2,'0') : '');
  }).replace(amount,(raw,n,hundred,unit,half) => {
    const value = (number(n.toLowerCase())*(hundred ? 100 : 1)+(half ? .5 : 0))*
      (unit.toLowerCase()==='triệu' ? 1000000 : 1000);
    if (!Number.isSafeInteger(value)) return raw;
    money.push(value);
    return value/1000+'k';
  });
  const relative = /\b(muon hon|som hon|lui) (nua tieng|\d+ phut)\b/u.exec(search);
  const min = /(\d+)\s*[–—-]\s*\d+\s*k/iu.exec(normalized);
  const groups = [...search.matchAll(/\b(?:ca |cho |nhom )?(hai|ba|bon|nam|sau|bay|tam|chin|muoi|[1-9]\d*) (?:nguoi|dua)\b/g)];
  const people = groups.length===1 ? visitPosition(groups[0][1],0) : undefined;
  const group = /\b(?:ca (?:hai|nhom|nha|\d+)(?! (?:ngay|hom|tuan|thang)\b)|tong nhom)\b/u.test(search) ||
    groups.some(g=>/^(?:ca|cho|nhom) /.test(g[0]));
  const person = /\b(?:moi|mot|tung) nguoi\b/u.test(search) || /\/\s*người/iu.test(normalized);
  const budget = money.length ? { amounts: money, ...(Number.isSafeInteger(people) && {people}), minimum: min ? Number(min[1])*1000 : undefined,
    unit: group && person ? 'ambiguous' : group ? 'group' : person ? 'person' : null,
    scope: /\b(?:ca chuyen|tong chuyen|toan chuyen)\b/u.test(search) ? 'trip' :
      /\b(?:bua|an trua|an toi)\b/u.test(search) ? 'item' : null } : null;
  return { original, normalized, search, intentKey, parsed, times, budget,
    offset: relative ? (relative[1]==='som hon' ? -1 : 1)*(relative[2]==='nua tieng' ? 30 : parseInt(relative[2],10)) : null };
}

// A full calendar can be background for an explicit discovery request.
// Only consume that clause if its subject and predicate are both accounted for.
function browseContext(input, refining) {
  if (input.times.length || input.budget) return input.search;
  const [first,...rest]=input.normalized.split(/[,;]/u);
  const words=topicKey(first).split(' ');
  // A fresh search may follow an explicit filter reset. Preserve the
  // previous filter when only a fragment or a schedule change follows.
  if (refining && rest.length===1 && words.at(-1)==='nua') {
    const lead=words[0]==='thoi' ? 1 : 0;
    const next=topicKey(rest[0]);
    if (words.slice(lead,lead+2).join(' ')==='khong can' &&
        !words.some(w=>['luot','lich','gio','ngay','nhap','doi','xoa','gia','sua'].includes(w)) &&
        ['tim','loc','goi y'].some(verb=>next.startsWith(verb+' '))) return next;
  }
  const transition=words[0]==='gio' ? 1 : 0;
  if (!rest.length && words.slice(transition,transition+2).join(' ')==='chuyen sang' &&
      ['tim','loc','xem'].includes(words[transition+2])) return words.slice(transition+2).join(' ');
  const concession=words[0]==='du';
  if (concession) words.shift();
  if (!concession && words[0]!=='lich') return input.search;
  if (words[0]==='lich') words.shift();
  if (['hom','ngay'].includes(words[0]) && ['do','nay'].includes(words[1])) words.splice(0,2);
  const boundary=words.indexOf('nhung');
  const request=boundary<0 ? topicKey(rest.join(' ')).split(' ') : words.splice(boundary).slice(1);
  if (boundary>=0 && rest.length) return input.search;
  if (words.at(-1)==='roi') words.pop();
  if (!['kin','day','het cho','het gio trong','khong con gio trong'].includes(words.join(' '))) return input.search;
  if (!['cu','van'].includes(request.shift())) return input.search;
  return request.join(' ');
}

// Classify before generating a plan. A clock, a day or an explicit request to
// fit a visit requires simulation. A normal search has no calendar constraint.
export function exploreIntent(input, {refining=false}={}) {
  const text = browseContext(input,refining).replace(/^(?:(?:thoi|vay|minh doi y|cho minh|cho toi|toi muon|minh muon|hay|vui long) )+/, '');
  if (input.budget || /\b(?:lap lich|xep|them|thay|bo diem|doi diem|doi gio|roi|so sanh|ap dung|xoa|dat cho)\b/.test(text)) return;
  // A replacement request must supply a new required clause. Never interpret
  // dropping a filter as removing a visit or as evidence of absence.
  const reset = /^bo tieu chi (.+?) (?:chi )?can (.+)$/.exec(text);
  if (reset && !input.times.length && !/\b(?:ngay|gio|thu|lich|tru|khong|dung|sang|chieu|toi)\b/.test(text))
    return {browse:true,query:reset[2].replace(/ (?:va )?thich /,' uu tien ')};
  const words=text.split(' ');
  if (words[0]==='cho' && words[1]==='xem' &&
      ['noi','quan','cho','diem','dia'].includes(words[['may','cac'].includes(words[2]) ? 3 : 2]))
    words.splice(0,2,'tim');
  if (['minh','toi','to'].includes(words[0]) && words[1]==='can' &&
      ['noi','quan','cho','diem'].includes(words[2])) words.splice(0,2,'tim');
  if (words[0]==='muon' && words[1]==='ngo' && words[2]==='qua') words.splice(0,3,'tim');
  if (words[1]==='nao' && ['quan','noi','cho','diem'].includes(words[0]) && words[2]==='co')
    words.splice(0,2,'tim',words[0]);
  if (words[0]==='muon' && ['tim','xem','loc'].includes(words[1])) words.shift();
  if (words[0]==='loc') words[0]='tim';
  if (words[0]==='chi' && ['minh','toi','to'].includes(words[1]) &&
      ['cho','noi','diem','quan','dia'].includes(words[2])) words.splice(0,2,'tim');
  const query = words.join(' ').replace(/^(?:lich (?:kin|day|ban) (?:thi )?)?(?:van )?xem duoc (?=(?:quan|cho|noi|dia diem) )/,'')
    .replace(/^(?:co (?=(?:quan|noi|cho|dia diem) .*\bnao\b)|chi can )/, '')
    .replace(/^(?:tim kiem|tim|goi y|tham khao|tu van|kham pha|cho (?:to|minh|toi) xem|xem(?= (?:may |cac )?(?:noi|quan|cho|dia diem) )) (?:giup (?:minh|toi) )?(?:(?:may|cac) )?/, '');
  if (query === text && !/^(?:quan ca phe|ca phe|nha hang|bao tang|nghe thuat|cong vien|cho chup anh)\b/.test(text)) return;
  if (/\b(?:gia bao nhieu|dia chi|nguon|mo cua luc|the nao|o dau)\b/.test(query)) return;
  const fit = input.times.length || /\b(?:hom nay|ngay mai|thu (?:hai|ba|tu|nam|sau|bay)|chu nhat|(?:buoi|vao) (?:sang|chieu|toi)|(?:trong|voi|hop|vua) lich|con kip|khung gio|luc \d+)\b/.test(query) ||
    /\d+[./-]\d+/.test(input.normalized);
  // Folding merges the particle “nha” with the noun “nhà”. Preserve
  // compound feature names even when the whole question is unaccented.
  const polite=/\snha[.!?]*$/iu.test(input.normalized) && !query.endsWith('trong nha');
  const content=polite ? query.replace(/ nha$/,'') : query;
  return { browse:!fit, query:content.replace(/\bco the (?=doc|xem|ngoi|hoc|lam|chup)/g,'').replace(/ (?:nhe|di|voi|chu|vay)$/, '').replace(/ giup (?:minh|toi|to)$/, '') };
}

export function asksHours(text) {
  return /\b(?:(?:mo|dong) cua|mo (?:toi|den) (?:may gio|luc nao))\b/.test(text);
}

export function asksAddress(text) {
  return /\b(?:dia chi|(?:o|tren) duong nao)\b/u.test(text);
}

// A tool should be selected by positive evidence of its domain. An
// unresolved operation or reference is not a free-text discovery request.
export function fallbackDomain(text) {
  const key=topicKey(text);
  const words=key.split(' ');
  if (ordinalMatches(key).length || words.some(w=>['luot','nhap','lich','gio'].includes(w)) ||
      words.some(w=>visitChanges.has(w)) && words.some(w=>visitUnits.has(w))) return 'schedule';
  if (asksAddress(key) || asksHours(key) || words.some(w=>['nguon','link','gia'].includes(w))) return 'inquiry';
  if (words.some(w=>['tim','loc','quan','diem','noi'].includes(w))) return 'search';
}

// Resolve the speech act against an outstanding preview before parsing edits.
// Refusal can discard authority even with a trailing clause. Granting authority
// requires the entire utterance to refer to the preview and nothing else.
const approvalTargets = new Set(['phuong an do','phuong an nay','de xuat nay','de xuat do','vao nhap']);
const decisionVerbs = new Set(['ap dung','xac nhan','thuc hien','luu','ghi','duyet','huy','rut lai']);
const refusalWords = new Set(['dung','khong','khoan','chua']);
function proposalDecision(input,question) {
  const words=input.intentKey.split(' ');
  const index=words.findIndex((word,i)=>decisionVerbs.has(word) || decisionVerbs.has(word+' '+words[i+1]));
  if (index<0) return;
  const before=words.slice(0,index);
  const refused=before.some(word=>refusalWords.has(word));
  const retract=words[index]==='huy' || words[index]==='rut';
  if (question || (retract && refused)) return 'review';
  if (retract && (words[index]==='rut' || ['de xuat','thao tac','yeu cau','phuong an'].includes(words.slice(index+1,index+3).join(' '))))
    return 'cancel';
  if (retract) return;
  if (refused) return 'cancel';
  if (index===0 && words[0]==='ap') {
    if (['nhe','nha','luon'].includes(words.at(-1))) words.pop();
    if (approvalTargets.has(words.slice(2).join(' '))) return 'confirm_proposal';
  }
  return 'review';
}

// A request to try something is read-only even without punctuation. Match
// the lead only, since 'thu' inside a visit reference is usually an ordinal.
export function previewLead(key) {
  const words=key.split(' ');
  const start=words[0]==='chi' ? 1 : 0;
  if (words[start]==='mo' && words[start+1]==='phong')
    return words.slice(0,start+2+Number(words[start+2]==='thoi')).join(' ');
  const i=words[0]==='cho' && ['minh','toi','to'].includes(words[1]) ? 2 : 0;
  if (words[i]==='thu') return words.slice(0,i+1).join(' ');
  if (['coi','xem'].includes(words[i]) && ['thu','truoc'].includes(words[i+1]))
    return words.slice(0,i+2).join(' ');
}

// Consume a refusal to edit, leaving any specific target or condition
// behind. A restriction on one visit must not cancel an unrelated proposal.
function takeEditRefusal(words) {
  if (!['dung','khoan'].includes(words[0]) || !['sua','doi','chinh'].includes(words[1])) return false;
  words.splice(0,2);
  if (['lich','gio','nhap'].includes(words[0])) words.shift();
  if (words[0]==='nua') words.shift();
  return true;
}

// Bind a refusal to one edit verb and its complete target before classifying
// multiple intents. A discourse lead cannot supply a second operation.
const visitChanges = new Set('bo xoa doi move dich day lui chuyen thay sua chinh'.split(' '));
function withdrawChange(input) {
  if (input.times.length || input.budget) return false;
  const clauses=input.normalized.split(/[,;]/u).map(topicKey);
  const last=clauses.pop().split(' ');
  if (clauses.length>1 || !['khoi','dung','khong','chua'].includes(last.shift()) ||
      !visitChanges.has(last.shift()) || last.some(w=>!['nua','di','nhe','nha'].includes(w))) return false;
  if (!clauses.length) return true;
  const lead=clauses[0].split(' ').filter(w=>!['a','thoi','cu','minh','toi'].includes(w)).join(' ');
  const refs=ordinalMatches(lead);
  if (refs.length>1) return false;
  const rest=refs.length ? lead.replace(refs[0][0],'').trim() : lead;
  return ['','giu','giu nguyen','de yen','de nguyen','nhu cu','nhu ban dau'].includes(rest);
}
function refusedVisitEdit(input) {
  if (input.times.length || input.budget) return false;
  const words=input.intentKey.split(' ');
  if (['minh','toi','to'].includes(words[0])) words.shift();
  if (['nghi lai','doi y'].includes(words.slice(0,2).join(' '))) {
    words.splice(0,2);
    if (words[0]==='roi') words.shift();
  }
  if (!refusalWords.has(words.shift()) || !visitChanges.has(words.shift())) return false;
  if (['nhe','nha'].includes(words.at(-1))) words.pop();
  if (words.at(-1)==='nua') words.pop();
  const target=words.join(' ');
  return visitUnits.has(words[0]) && ordinalMatches(target)[0]?.[0]===target;
}

// Relative positions are read-only. Do not expand the vocabulary accepted
// by the direct editor. A stated group size is a check, not a new ordering.
const visitUnits = new Set(['diem','luot','cho','quan']);
const timeWords = new Set('toi minh to ban ghe den di luc vao la thi nao may gio cho hoi xem tra cua khung nhe nha vay nhi trong tren lich nhap nay muon biet khi'.split(' '));
// Shared by read-only lookups and trials. The caller must account for
// every remaining token and reject a fractional or ambiguous position.
export function takeRelativePositions(words,count) {
  const positions=[];
  for (let i=0;i<words.length;i++) {
    if (!visitUnits.has(words[i]) && words[i]!=='ghe') continue;
    let index=i+1+(words[i]==='luot' && words[i+1]==='ghe' ? 1 : 0);
    if (words[index]==='nao') index++;
    if (words[index]==='o') index++;
    if (words[index]==='chinh' && words[index+1]==='giua') index++;
    const middle=words[index]==='giua';
    if (!middle && !['ap chot','ke cuoi'].includes(words.slice(index,index+2).join(' '))) continue;
    positions.push(middle ? (count+1)/2 : count-1);
    words.splice(i,index-i+(middle ? 1 : 2));
    i--;
  }
  return positions;
}

function relativeVisitRequest(input, visits) {
  const count=visits.length;
  const words=input.search.split(' ');
  if (!words.includes('giua') && !words.includes('ap') && !words.includes('ke')) return;
  const withdrawEdit=takeEditRefusal(words);
  // A count qualified by a branch cannot be applied to a mixed calendar.
  const group=words.indexOf('lan');
  if (group>0 && words[group+1]==='ghe' && words[group+2]==='cung' &&
      words[group+3]==='mot' && visitUnits.has(words[group+4])) {
    if (visitPosition(words[group-1],0)!==count || new Set(visits.map(v=>v.placeId)).size!==1)
      return {ambiguous:true,withdrawEdit};
    words.splice(group-1,6);
  }
  const scope=words.indexOf('trong');
  let stated;
  if (scope>=0 && visitUnits.has(words[scope+2])) {
    stated=visitPosition(words[scope+1],0);
    words.splice(scope,3);
  }
  const positions=takeRelativePositions(words,count);
  if (!positions.length) return;
  const asksTime=['may gio','gio nao','luc nao','khi nao'].some(q=>(' '+input.search+' ').includes(' '+q+' '));
  if (input.times.length) {
    if (positions.length!==1 || !Number.isInteger(positions[0]) || positions[0]<1 ||
        input.times.length!==1 || input.budget || stated!==undefined && stated!==count)
      return {reason:'visit_position',ambiguous:true};
    return {reason:'relative_trial',position:positions[0]};
  }
  if (!asksTime || input.budget) {
    if (words.some(w=>visitChanges.has(w) || w==='giu'))
      return {reason:'visit_position',ambiguous:true};
    return;
  }
  const start=words.indexOf('bat');
  if (start>=0 && words[start+1]==='dau') words.splice(start,2);
  const [position]=positions;
  if (positions.length!==1 || !Number.isInteger(position) || position<1 ||
      stated!==undefined && stated!==count || words.some(w=>!timeWords.has(w))) return {ambiguous:true,withdrawEdit};
  return {position,withdrawEdit};
}

// A count of missing full-visit prices has a different scope from a price
// inquiry for a single branch. Never discard a narrower time or place filter.
const costWords=new Set('the vay thi trong tren lich nhap ban nay cua minh toi to ca toan chuyen di hien tai con co dang la bao nhieu may luot ghe diem nao chua thieu gia tron duoc biet cho hoi nhi nhe'.split(' '));
function missingCostRequest(input) {
  const words=input.search.split(' ');
  if (input.budget || input.times.length || words.some(w=>!costWords.has(w))) return false;
  const count=words.some((w,i)=>['luot','diem'].includes(w) &&
    (words[i-1]==='may' || words[i-1]==='nhieu' && words[i-2]==='bao'));
  return count && ['thieu gia','chua co gia','chua biet gia'].some(q=>input.search.includes(q));
}

// Bind the read target separately from an optional refusal to edit.
function visitTimeRequest(input) {
  if (input.times.length || input.budget) return;
  const refs=ordinalMatches(input.search);
  if (refs.length!==1) return;
  const [target,word]=refs[0];
  if (!visitUnits.has(target.split(' ')[0]) ||
      word==='sau' && !target.endsWith('thu sau')) return;
  const clauses=input.normalized.split(/[,;]/u).map(topicKey);
  const words=input.search.split(' ');
  const withdrawEdit=takeEditRefusal(words);
  if (!withdrawEdit && clauses.length===2) {
    const intro=clauses[0].split(' ');
    if (['minh','toi','to'].includes(intro[0])) intro.shift();
    if (intro[0]==='chi') intro.shift();
    if (intro.at(-1)==='thoi') intro.pop();
    if (['kiem tra','quay ve nhap','quay lai lich','hoi'].includes(intro.join(' ')))
      words.splice(0,clauses[0].split(' ').length);
  }
  if (words[0]==='chi') words.shift();
  if (words[0]==='cho' && ['toi','minh','to'].includes(words[1])) words.splice(0,2);
  if (!['xem','tra','hoi'].includes(words.shift())) return;
  if (words[0]==='khung') words.shift();
  if (words.shift()!=='gio') return;
  if (words[0]==='ghe') words.shift();
  if (words[0]==='cua') words.shift();
  if (['thoi','nhe','nha'].includes(words.at(-1))) words.pop();
  if (['cho','giup'].includes(words.at(-2)) && ['minh','toi','to'].includes(words.at(-1))) words.splice(-2);
  const body=words.join(' ');
  if (body!==target && !['trong lich','tren lich','trong lich nhap'].some(scope=>body===target+' '+scope)) return;
  return {withdrawEdit};
}

export function routeChat(message, memory = {}, { available = true, visits = [], proposal = memory.pending==='proposal' } = {}) {
  const input = vietnamese(message);
  const { intentKey: t, normalized, budget } = input;
  const result = (route,reason,writeEligible=false) => ({ route, reason, input, readOnly: question || negative || mixed || contrast,
    requiresClarification: route==='clarify', writeEligible:writeEligible && !/giờ \d/iu.test(normalized) });
  const deep = reason => result(available ? 'llm_intent' : 'fallback', reason);
  const question = /[?？]/u.test(normalized) || /\b(?:co the|neu|gia su|lieu|chi hoi|thi sao|duoc khong|xem truoc)\b/u.test(t) ||
    !!previewLead(t) || (input.times.length>0 && t.endsWith(' khong'));
  const negative = /\b(?:dung|khoan|chua (?=muon|can|doi|move|them|bo|xoa|apply)|khong (?:can|muon|doi|move|them|bo|xoa|phai|dat))\b/u.test(t.replace(/\bap dung\b/gu, 'apply'));
  const contrast = /\bcon .+ giu\b/u.test(t);
  const mixed = /\b(?:nhung|chi doi|roi (?:di|an|them))\b/u.test(t) || negative && /[,;]/u.test(normalized);
  if (proposal) {
    const decision=proposalDecision(input,question);
    if (decision==='confirm_proposal') return result('local',decision,true);
    if (decision==='review') return {...result('clarify','review_proposal'),readOnly:true};
    if (decision==='cancel') return {...result('local','cancel'),readOnly:true};
  }
  if (!question && (refusedVisitEdit(input) || withdrawChange(input)))
    return {...result('local','negative'),readOnly:true};
  const lookup=relativeVisitRequest(input,visits) ?? visitTimeRequest(input);
  if (lookup) return {...result(lookup.ambiguous?'clarify':'local',lookup.reason ?? 'visit_time'),...lookup,readOnly:true};
  if (proposal) {
    // Failure to resolve a follow-up must not leave a withdrawn action live.
    const first=normalized.split(/[,;]/u,1)[0];
    const words=topicKey(first).split(' ');
    if (!/[?？]/u.test(first) && takeEditRefusal(words) && !words.length)
      return {...result('local','cancel'),readOnly:true};
  }
  // Cancel the outstanding request, never a visit or an earlier receipt.
  const cancel = input.search.replace(/^(?:(?:thoi|khoan|(?:minh|toi) doi y) )+/, '').replace(/(?: (?:di|nhe|nha|voi))+$/, '');
  if (!question && /^(?:huy|thoi|dung lai|giu nguyen nhu cu|(?:huy|bo) (?:thao tac|yeu cau|de xuat)(?: vua roi| nay| do)?)$/u.test(cancel))
    return result('local','cancel');
  // Punctuation is lost in topicKey. Reject incomplete and signed clocks
  // before a fallback editor could interpret a negative hour as a positive one.
  if (ordinalMatches(input.search).length && /\b(?:doi|move|dich|day|lui|chuyen)\b/.test(t) &&
      /[+−-]\s*\d{1,2}\s*(?:h|giờ|:)|\d{1,2}:(?!\d{2})|giờ (?![0-5]\d(?![\p{L}\d/:+-]|\.\d))\d/iu.test(normalized))
    return {...result('clarify','invalid_clock'),readOnly:true};
  // The accent-folded token 'sau' can mean next or six. Without an ordinal
  // marker, ask instead of handing it to either of the numeric edit paths.
  if (ordinalMatches(input.search).some(([target,word])=>word==='sau' && !target.endsWith('thu sau')) &&
      /\b(?:doi|move|dich|day|lui|chuyen|xoa|bo|giu|thay)\b/.test(t))
    return {...result('clarify','visit_position'),readOnly:true};
  if (/\bchot\b/.test(input.search) && /\b(?:lich|chuyen|ban nhap)\b/.test(input.search))
    return result('local','confirm_policy');
  if (missingCostRequest(input)) return {...result('local','total_cost'),readOnly:true,missingOnly:true};
  if (/\b(?:tong (?:gia|tien|chi phi)|chi phi (?:ca |toan )?chuyen)\b/.test(input.search) &&
      !budget && !/\b(?:tim|xep|them|xoa|doi|move|so sanh|nguon|neu|thay)\b/.test(t))
    return result('local','total_cost');
  if (negative && /\bhoi (?:thu|thoi)\b/u.test(t)) return result('local','negative');
  if (/\bquay lai\b.*\b(?:doi|move|thay)\b/u.test(t)) return deep('multiple_intents');
  if (!question && !negative && /^(?:thoi )?lam nhu cu(?: di)?$/.test(input.search))
    return memory.pending ? result('local','cancel') : result(memory.undoId ? 'local':'clarify','undo',!!memory.undoId);
  // With a clock and multiple targets, "không" can mark a question or
  // protect a visit. Resolve its scope in the original clauses before
  // the single-edit shortcut. Neither interpretation grants a write.
  if (input.times.length && (negative || t.split(' ').includes('khong')) && ordinalMatches(input.search).length>1)
    return {...result('local','consult'),readOnly:true};
  if (!question && !negative && !mixed && !contrast && (/^giu (?:nguyen )?(hai|ba|\d+) diem dau (?:doi|thay) diem cuoi$/.test(input.search) ||
      /^(?:thay|doi) (?:quan|diem|cho) (?:nay|do|vua them) (?:bang|sang) /.test(input.search) ||
      /^(?:doi|chuyen|lui|bo|xoa) (?:diem|luot ghe|quan) (?:thu |dau|cuoi|vua them)/.test(input.search)))
    return result(visits.length || memory.visitId ? 'local':'clarify','edit',!!(visits.length || memory.visitId));
  if (mixed && !question && negative) {
    const clauses = normalized.split(/[,;]/).map(topicKey).filter(Boolean);
    const actions = clauses[0].split(' ').filter(w=>['bo','xoa','doi','chuyen','them','thay','lui'].includes(w));
    if (clauses.length>1 && actions.length===1 && /\b(?:chua|khong|dung|khoan)\b/.test(clauses[0]) &&
        clauses.slice(1).every(s=>/^(?:cu )?(?:giu nguyen|de (?:nguyen|yen|the))(?: (?:da|nhe|nha))?$/.test(s)))
      return result('local','negative');
    // A refusal followed by preservation cancels the prior proposal. A positive
    // edit anywhere in the message must still be disambiguated.
    if (clauses.length>1 && clauses.every(s=>/^(?:khong|dung|giu)\b/.test(s)) &&
        !clauses.some(s=>/\b(?:nhung|roi|va|chi|chuyen|them|xoa|thay|bo)\b/.test(s)))
      return result('local','negative');
  }
  if (mixed) return deep('multiple_intents');
  if (negative) return result('local','negative');
  // Contrast alone does not establish contradictory intent. Only a fully
  // bound local keep/move pair may proceed to review. Otherwise stay read-only.
  if (contrast) return {...deep('multiple_intents'),requiresRoles:!question};
  if (/\b(?:so sanh|so voi|doi y|nghi lai)\b/u.test(t)) return deep('comparison_or_change');
  if (budget && !budget.unit && !/\b(?:so sanh|gia|doi|thay|them|xoa)\b/.test(t)) return result('clarify','budget_unit');
  if (budget?.unit === 'group' || budget?.unit === 'ambiguous') return result('clarify','group_budget');
  if (/^(?:thu|xem truoc|cho xem(?! (?:nguon|link))) /u.test(t)) return result('local','consult');
  if (/^(?:hoan tac|undo)(?: giup (?:minh|toi|to))?(?: voi| nhe)?$/u.test(t) && !question) return result(memory.undoId ? 'local':'clarify','undo',!!memory.undoId);
  if (asksHours(t) && /\b(?:som hon|muon hon|tre hon|ben nao|giua|so voi)\b/.test(t))
    return deep('comparison_or_change');
  if ((/\b(?:cung (?:cho|quan|noi|dia diem)|trung (?:diem|quan|cho|dia diem))\b/.test(t) ||
      t.includes('ghe lai') && t.split(' ').includes('lan') && question) &&
      /\b(?:lan|luot|ghe|trung)\b/.test(t) && !input.times.length && !budget &&
      !/\b(?:them|bo|xoa|doi|move|chuyen|thay|tim|nguon|gia)\b/.test(topicKey(normalized.replace(/chuyến/giu,' '))))
    return {...result('local','repeat_visits'),readOnly:true};
  if (question && ordinalReferences(input.search).length && /\b(?:may gio|luc nao|gio nao)\b/.test(t) &&
      !/\b(?:dong|mo|doi|move|chuyen|them|xoa|bo|neu|gia su|nguon|link)\b/.test(t))
    return result('local','visit_time');
  if (/\b(?:nguon|link|duong dan|tu dau|chinh thuc|doi chieu|trang do|gia the nao|gia bao nhieu|bao nhieu tien|co ban(?! cong)|bai nao|con cho ngoi|hop lam viec)\b/u.test(t) ||
      (!budget && !/\b(?:va|roi|tung cach)\b/.test(t) && (asksHours(t) || asksAddress(t) || /\b(?:chi phi|toa do)\b/.test(t))))
    return result(memory.placeId || visits.length===1 || visits.length && ordinalReferences(t).length ? 'local':'clarify','inquiry');
  if (question && /\b(?:doi|move|them|xoa|bo|ap dung|xep|dat|lay|dua|chi hoi)\b/u.test(t)) return result('local','consult');
  const numbered = /^(?:ap dung phuong an (?:thu )?(nhat|hai|ba|[1-9])|chon phuong an (?:thu )?(nhat|hai|ba|[1-9]) de ap dung)(?: nhe)?$/.exec(t);
  if (numbered && !question) {
    const index = visitPosition(numbered[1] ?? numbered[2],0) - 1;
    return { ...result(memory.order?.ids?.[index] ? 'local':'clarify','selection'), adviceIndex:index };
  }
  if (/^(?:chon )?(?:(?:muc|phuong an|quan) )?(?:thu )?(?:\d+|nhat|hai|ba)$/u.test(t))
    return result(memory.pending || memory.order ? 'local':'clarify','selection', !question && !!memory.pending);
  if (/^(?:ap dung|(?:sap )?xep vao|them vao|dua vao|cho .+ vao|lay .+ luon)/u.test(t))
    return result(memory.placeId || memory.order?.ids?.length===1 ? 'local':'clarify','apply',!question && !!memory.placeId);
  if (/\b(?:quan|cho) (?:hien tai|luc nay|thu |dau tien)/u.test(t) || /\bquay lai phuong an\b/u.test(t))
    return result(memory.placeId || memory.order ? 'local':'clarify','reference');
  if (/^(?:doi|move|dich|day|lui|bo|xoa|chuyen|som hon|muon hon) /u.test(t)) {
    const clear = visits.length===1 || !!memory.visitId || visits.length && /\b(?:cuoi|dau tien)\b/u.test(t);
    return result(clear ? 'local':'clarify','edit',Boolean(clear && !question));
  }
  if (/\b(?:goi y|tim|tu van)\b/u.test(t) && !budget && !/\b(?:va|hen ho|roi)\b/u.test(t))
    return result('local','search');
  if (budget || /\b(?:lap lich|hen ho|di choi|di date|va|roi)\b/u.test(t)) return deep('multiple_constraints');
  return deep('unresolved');
}

// A period before an ordered list applies to every stage unless the user
// supplies another one. Do not strip an unrecognized or negative constraint.
export function previewPlan(input) {
  const text = input.search.replace(/ (?:(?:dung|khong) (?:tu )?luu|(?:cho (?:minh|toi) )?xem truoc)(?: nhe)?$/, '');
  const match = /^(?:lap|len|xep) lich (?:tu dau )?(?:giup (?:minh|toi) )?(?:buoi )?(sang|chieu|toi) (.+)$/.exec(text);
  if (!match || input.times.length || input.budget) return;
  const stages = match[2].split(/ (?:roi|sau do|tiep theo|xong) /);
  if (text === input.search && stages.length < 2) return;
  if (stages.length > 3 || stages.some(s=>/\b(?:buoi|vao|sang|chieu|toi|dung|khong|giu|xoa|thay|doi|bo|huy|\d+)\b/.test(s))) return;
  return 'Lập lịch ' + stages.map(s=>'buoi '+match[1]+' '+s).join(' rồi ');
}
