import { topicKey } from './library-topics.js';
import { clockQuote, ordinalMatches, previewLead, resolveVisitOrdinal, takeRelativePositions, visitPosition } from './chat-routing.js';
import { dayCount, dayStart, minuteInDay, orderedEvents } from './calendar.js';
import { exploreRequest, featureTokens } from './explore-retrieval.js';

// Use the active catalog as a vocabulary. Longest phrase wins. Unknown tokens
// stay visible to the caller, so a hard requirement cannot silently disappear.
export function featureSlots(text,places) {
  const found=new Map(), rest=[];
  for (const token of featureTokens(text,places,{shortNames:true})) {
    if (!token.id) rest.push(token.phrase);
    else found.set(token.id,token);
  }
  return {features:[...found.values()],rest};
}

// A property of one referenced item is an evidence lookup, not a new search.
// Account for every token so a second condition cannot be silently dropped.
const inquiryWords = new Set('co khong a ha nhi vay the ban nhe cho minh hoi lieu that su'.split(' '));
export function featureInquiry(input,places) {
  if (input.budget || input.times.length || !/[?？]/u.test(input.original)) return;
  const refs = ordinalMatches(input.search);
  if (refs.length!==1) return;
  const target = refs[0][0];
  const {features,rest} = featureSlots(input.search.replace(target,' '),places);
  if (features.length!==1 || rest.some(word=>!inquiryWords.has(word))) return;
  return 'Nguồn về '+features[0].label+' của '+target+'?';
}

const browseWords = new Set(['mach','tim','goi y','gioi thieu','xem','tim kiem','can','muon tim','chi giup']);
const preferences = ['gu','so thich','tieu chi','nhu cau'];
const cardWords = new Set('cho minh toi to xem thu the truoc het chi thoi nhe nha muon ghe sao giup'.split(' '));
export function namedCard(input,places) {
  if (input.times.length || input.budget || !input.search.includes('xem the')) return;
  const names=places.filter(p=>!p.unavailable && p.name && (' '+input.search+' ').includes(' '+topicKey(p.name)+' '));
  if (names.length!==1) return;
  const query=topicKey(names[0].name);
  const rest=input.search.replace(query,' ').split(' ').filter(Boolean);
  if (rest.every(w=>cardWords.has(w))) return {query,browse:true};
}

// Resolve an ordinal *within* a category, separately from the global order.
// Day-relative questions are ambiguous on a multi-day draft.
const priceWords=new Set('rieng da biet gia tron luot chua co khong bao nhieu tien cua trong lich nhap nay minh hoi vay nhi nhe ngay'.split(' '));
export function visitPrice(input,calendar) {
  if (input.budget || input.times.length || !input.search.split(' ').includes('gia')) return;
  const words=input.search.split(' ');
  const index=words.findIndex((w,i)=>['cho','quan','diem'].includes(w) && words[i+1]==='an');
  if (index<0) return;
  const position=words[index+2];
  if (!['dau','cuoi'].includes(position)) return;
  words.splice(index,3);
  if (words.some(w=>!priceWords.has(w))) return;
  if (words.includes('ngay') && dayCount(calendar)!==1) return {ambiguous:true};
  const meals=orderedEvents(calendar.events.filter(e=>e.placeId && e.category==='food'));
  return {event:meals.at(position==='dau' ? 0 : -1)};
}
const filler = new Set('giup cho minh toi to ban vai nhung mot cac noi diem that rat de ngoi voi nhe nha va nao duoc o co'.split(' '));
export function browseSlots(input, places, {refine=false}={}) {
  if (input.times.length || input.budget || input.search.includes('ngoi ngoai troi')) return;
  const {required,preferred,excluded} = exploreRequest(input.search, places);
  if (!required || excluded) return;
  const hard = featureSlots(required,places);
  const soft = preferred && featureSlots(preferred,places);
  // Every content word must be accounted for, including optional conditions.
  let intent = hard.rest.filter(word=>!filler.has(word)).join(' ');
  if (refine) {
    // Changing a search criterion and changing a visit have different targets.
    if (ordinalMatches(input.search).length) return;
    const [verb,...rest] = intent.split(' ');
    if (!['doi','thay'].includes(verb)) return;
    const object = preferences.find(name=>(' '+rest.join(' ')+' ').startsWith(' '+name+' '));
    if (!object) return;
    intent = rest.join(' ').slice(object.length).trim();
    // Only a discourse marker directly after the preference object can reset
    // the search. Keep time constraints and unknown criteria for clarification.
    const now = ['bay gio','hien tai','gio'].find(prefix=>intent.startsWith(prefix+' '));
    if (now) intent = intent.slice(now.length+1);
    if (!intent || intent==='muon') intent='tim';
  }
  if (!browseWords.has(intent) || !hard.features.length ||
      soft && (!soft.features.length || soft.rest.some(word=>!filler.has(word)))) return;
  const features = hard.features.map(f=>({...f,strength:'required'}));
  if (soft) {
    if (soft.features.some(f=>features.some(h=>h.id===f.id))) return;
    features.push(...soft.features.map(f=>({...f,strength:'preferred'})));
  }
  const labels = slots=>slots.features.map(f=>f.label).join(' ');
  const query = labels(hard) + (soft ? ' ưu tiên '+labels(soft) : '');
  return {features,query,browse:true};
}

// Classify the roles left after binding the target and exact time, never by
// the presence of a single verb somewhere in a model-supplied instruction.
const preserve = new Set(['giu','de nguyen','de yen','giu nguyen','giu nguyen gio']);
const particles = new Set('cu minh toi to nhe nha voi giup ban gium dum thi'.split(' '));
const motion = new Set('doi dich day lui chuyen'.split(' '));
const connectors = new Set('di ghe luc sang den vao toi'.split(' '));
// Discourse markers change how to interpret an instruction, never its
// target. Do not discard free text before a verb or inside a constraint.
function revisionLead(key) {
  const [first,second,third]=key.split(' ');
  if (['vay','the'].includes(first)) return second==='thi' ? first+' thi' : first;
  if (first==='y' && ['toi','minh','to'].includes(second) && third==='la') return 'y '+second+' la';
}

function timeAcknowledgement(key) {
  const words=key.split(' ');
  const index=words[0]==='khung' ? 1 : 0;
  if (!['gio','moc'].includes(words[index]) || !['do','nay','ay'].includes(words[index+1])) return;
  const end=index+2+(words[index+2]==='hop' ? 2 : 1);
  if (['on','duoc','hop ly'].includes(words.slice(index+2,end).join(' '))) return words.slice(0,end).join(' ');
}

// A polar question about feasibility belongs to the simulation. Keep any
// other trailing condition visible so the move parser can reject it.
function impactQuestion(tail) {
  const words=topicKey(tail).split(' ');
  if (words[0]==='thi') words.shift();
  if (['nhi','nhe','ha'].includes(words.at(-1))) words.pop();
  if (words.pop()!=='khong') return false;
  if (words[0]==='co') words.shift();
  if (words[0]==='bi') words.shift();
  if (words.at(-1)==='gi') words.pop();
  return ['trung','trung ai','trung hen','trung lich','vuong','xung dot','kip','duoc','on'].includes(words.join(' '));
}

// Recognize a read-only trial of a displayed branch. Do not re-interpret
// an application, a date constraint or an approximate time as an exact visit.
export function cardTrialMinute(input) {
  if (input.budget || input.times.length!==1 || input.times[0].kind!=='start') return;
  const clock=clockQuote(input.normalized);
  if (!clock) return;
  const {before,after,destination}=clockParts(input.normalized,clock);
  const lead=previewLead(input.intentKey);
  const question=impactQuestion(after);
  if (destination || (topicKey(after) && !question) || (!lead && !question && !/[?？]/u.test(input.original))) return;
  const words=topicKey(before).slice(lead?.length ?? 0).trim().split(' ');
  if (!['them','xep','ghe','nhet'].includes(words.shift())) return;
  if (!['cho','diem','quan','noi'].includes(words.shift()) || !['nay','do','ay'].includes(words.shift())) return;
  if (words.length===1 && ['vao','luc','den'].includes(words[0])) return input.times[0].minutes;
}

function impactSuffix(key) {
  const words=key.split(' ');
  if (!words.slice(-2).includes('khong')) return '';
  for (let n=Math.min(words.length,6);n>=2;n--) {
    const tail=words.slice(-n).join(' ');
    if (impactQuestion(tail)) return tail;
  }
  return '';
}

// A prohibition on touching a particular visit protects that visit. A
// negated motion with a clock, removal or other restriction is not a keep.
function protectedVisit(rest) {
  if (['de nhu cu','de nhu dang co'].includes(topicKey(rest).replace(/^cu /,''))) return true;
  const [negation,verb,preposition,...extra]=rest.normalize('NFC').toLowerCase().trim().split(/\s+/u);
  if (!['đừng','dung','không','khong'].includes(negation) || extra.length) return false;
  if (['đụng','động','chạm','cham'].includes(verb)) return ['toi','den','vao'].includes(topicKey(preposition));
  return (!preposition || topicKey(preposition)==='gio') && ['sửa','sua','chỉnh','chinh','dời','đổi'].includes(verb);
}
// Consume courtesy phrases only at the end of a request. In particular,
// 'ho' on its own may refer to a lake, and is not a disposable filler.
function requestBody(text) {
  const words=topicKey(text).split(' ');
  while (['nhe','nha','voi'].includes(words.at(-1))) words.pop();
  if (words.at(-2)==='di' && words.at(-1)==='ban') words.splice(-2);
  if (['giup','ho','gium','dum'].includes(words.at(-2)) &&
      ['toi','minh','to','ban'].includes(words.at(-1))) words.splice(-2);
  return words.join(' ');
}

// A repeat list is ordered by visit time. A relative last occurrence
// cannot fall back to the sixth visit ("sáu") or the last stop of the trip.
export function resolveFrameVisit(target,word,visits,pair,repeatIds) {
  const key=topicKey(target);
  if (word==='sau' && !key.endsWith('thu sau')) return;
  if (key.startsWith('lan ghe ')) {
    if (pair?.length || !repeatIds || repeatIds.length<2) return;
    const first=visits.find(v=>v.id===repeatIds[0]);
    if (!first) return;
    const group=visits.filter(v=>v.placeId===first.placeId);
    if (group.length!==repeatIds.length || group.some((v,i)=>v.id!==repeatIds[i])) return;
    return resolveVisitOrdinal(word==='sau cung' ? 'cuoi' : word,group);
  }
  return resolveVisitOrdinal(word,visits,pair);
}

// Legacy editors count from the beginning of the draft. An occurrence
// may reach them only if both orderings prove the same Visit ID.
export function ambiguousOccurrence(input,visits,repeatIds) {
  const refs=ordinalMatches(input.search).filter(([target])=>target.startsWith('lan ghe '));
  if (!refs.length) return false;
  const ordered=orderedEvents(visits);
  return refs.some(([target,word])=>{
    const scoped=resolveFrameVisit(target,word,ordered,null,repeatIds);
    return !scoped || scoped.id!==resolveVisitOrdinal(word,ordered)?.id;
  });
}

function bindVisit(target, visits, repeatIds) {
  const key = topicKey(target);
  const match = ordinalMatches(key)[0];
  if (!match || match[0]!==key || key.startsWith('phuong an ') || key.startsWith('muc ')) return;
  const event = resolveFrameVisit(target,match[1],visits,null,repeatIds);
  if (event && (!key.startsWith('quan ') || ['cafe','food'].includes(event.category))) return event;
}

// In both a single edit and a keep/move pair the destination marker
// belongs to the clock span. Preserve accents here to distinguish "vé".
function clockParts(text,clock) {
  const index=text.indexOf(clock);
  let before=text.slice(0,index).trimEnd().normalize('NFC');
  const direction=before.split(/\s+/u).at(-1).toLowerCase();
  const destination=['về','ve'].includes(direction);
  if (destination) before=before.slice(0,-direction.length);
  return {before,after:text.slice(index+clock.length),destination};
}

// A single scoped move, a hypothetical and a locked visit share the same
// target resolution. Never drop an unrecognised restriction to obtain a move.
function scopedMove(input,calendar,repeatIds,acknowledgement) {
  if (input.budget || input.times.length>1) return;
  const clock = clockQuote(input.normalized);
  if (!clock && !input.offset) return;
  const refs = ordinalMatches(input.search);
  if (refs.length!==1) return;
  const target = refs[0][0];
  const occurrence=target.startsWith('lan ghe ');
  if (occurrence && !repeatIds?.length) return {reason:'position',count:calendar.events.filter(e=>e.placeId).length};
  const event = bindVisit(target,orderedEvents(calendar.events.filter(e=>e.placeId)),repeatIds);
  if (!event) return occurrence ? {reason:'position',count:repeatIds.length} : undefined;
  const preview=previewLead(input.intentKey);
  const lead=preview || acknowledgement || revisionLead(input.search) || '';
  const {before,after,destination}=clock ? clockParts(input.normalized,clock) : {before:input.normalized,after:''};
  const impact=impactQuestion(after);
  const rest=topicKey(before+' '+(impact ? '' : after)).slice(lead.length).replace(target,' ');
  const words = rest.split(' ').filter(Boolean);
  if (words.filter(w=>motion.has(w)).length!==1) return;
  if (event.fixed && (clock || input.offset)) return {reason:'fixed'};
  if (!clock || input.times[0]?.kind!=='start') return;
  const day = words.join(' ').includes('cua ngay');
  const question = !!preview || impact || /[?？]/u.test(input.original) || words.join(' ').includes('duoc khong');
  // Leave bare single commands on the existing direct-edit path.
  const body = requestBody(rest);
  if (!lead && !day && !question && !destination && !occurrence) {
    const suffix=words.join(' ').slice(body.length).trim();
    if (['','nhe','voi','giup toi','giup minh'].includes(suffix)) return;
  }
  const residual = body.replace('cua ngay',' ').replace('duoc khong',' ').split(' ').filter(Boolean);
  if (occurrence) {
    if (residual[0]==='rieng') residual.shift();
    if (residual[0]==='cho' && motion.has(residual[1])) residual.shift();
  }
  if (residual.some(w=>!particles.has(w) && !motion.has(w) && !connectors.has(w) && w!=='vay')) return;
  if (day && dayCount(calendar)!==1) return {reason:'day'};
  const command = {type:'move',id:event.id,start:dayStart(event.start)+input.times[0].minutes};
  return {event,command,question,needsPreview:!!acknowledgement};
}
// The subject must name both distinct endpoints, with a single keep predicate.
function protectsEndpoints(clause) {
  const words=clause.split(/\s+/u);
  const keys=words.map(topicKey);
  let start=keys.indexOf('hai');
  let length=3;
  if (start>=0) {
    if (!['dau lich','dau chuyen'].includes(keys.slice(start+1,start+3).join(' '))) return false;
  } else {
    const link=keys.findIndex(k=>k==='va' || k==='voi');
    if (link<1) return false;
    const units=['luot','diem'];
    const right=link+1+Number(units.includes(keys[link+1]));
    if ([keys[link-1],keys[right]].sort().join(' ')!=='cuoi dau') return false;
    start=link-1-Number(units.includes(keys[link-2]));
    length=right-start+1;
  }
  words.splice(start,length);
  const predicate=words.join(' ');
  const key=topicKey(predicate).replace(/^cu /,'');
  return protectedVisit(predicate) || preserve.has(key) || ['y nhu vay','nhu cu','y nguyen'].includes(key);
}

// Relative references have no path to a proposal. A protection clause
// narrows the eligible set without changing the order used for lookup.
function relativeTrial(input,calendar,position) {
  const visits=orderedEvents(calendar.events.filter(e=>e.placeId));
  const event=visits[position-1];
  const clock=clockQuote(input.normalized);
  if (!event || !clock || input.times.length!==1 || input.times[0].kind!=='start' || input.budget) return;
  const parts=input.normalized.split(/[,;]/u).map(s=>s.trim());
  const action=parts.find(s=>s.includes(clock));
  if (!action || parts.length>2) return;
  if (parts.length===2) {
    if (position===1 || position===visits.length) return;
    if (!protectsEndpoints(parts.find(s=>s!==action))) return;
  }
  const [before,after]=action.split(clock);
  if (topicKey(after) && !impactQuestion(after)) return;
  const key=topicKey(before);
  const lead=previewLead(key) || (key.startsWith('neu ') && impactQuestion(after) && 'neu');
  if (!lead) return;
  const words=key.slice(lead.length).trim().split(' ');
  if (words.includes('quan') && !['cafe','food'].includes(event.category)) return;
  const refs=takeRelativePositions(words,visits.length);
  if (refs.length!==1 || refs[0]!==position) return;
  if (words[0]==='cho') words.shift();
  if (motion.has(words[0])) words.shift();
  if (words.length!==1 || !connectors.has(words[0]) && words[0]!=='ve') return;
  if (event.fixed) return {reason:'fixed'};
  return {event,question:true,command:{type:'move',id:event.id,start:dayStart(event.start)+input.times[0].minutes}};
}

// A trailing predicate can govern both sides of a coordinated subject.
// Recheck the original text during validation, even for quoted model spans.
function sharedKeep(text,message,previous) {
  if (!message) return false;
  const at=message.indexOf(text);
  if (at<0) return false;
  if (previous?.op==='keep') {
    const before=message.slice(0,at).trimEnd();
    const link=before.split(/\s+/u).at(-1);
    if (link && ['và','va'].includes(link.toLowerCase()) &&
        before.slice(0,-link.length).trimEnd().endsWith(previous.instruction)) return true;
  }
  const rest=message.slice(at+text.length).trimStart().split(/[,;]/u,1)[0];
  const [link,...words]=rest.split(/\s+/u);
  if (!['và','va'].includes(link.toLowerCase())) return false;
  const key=topicKey(words.join(' '));
  const ref=ordinalMatches(key)[0];
  return ref?.index===0 && preserve.has(key.slice(ref[0].length).trim().replace(/ het$/,''));
}

export function clauseRole(text,target,clock,previous,message) {
  const refs = ordinalMatches(topicKey(text));
  if (refs.length!==1 || refs[0][0]!==topicKey(target)) return;
  const rest = text.replace(target,' ');
  if (clock && clockQuote(rest)!==clock) return;
  // Only a coordinated bare noun can share a keep verb. Require the two
  // original spans to be adjacent; never inherit a move, time or removal.
  if (!clock && !rest.trim() && sharedKeep(text,message,previous)) return 'keep';
  if (!clock && protectedVisit(rest)) return 'keep';
  const lead=revisionLead(topicKey(text)) || previewLead(topicKey(text));
  const span=clock && clockParts(rest,clock);
  const remaining=topicKey(span ? span.before+' '+span.after : rest);
  const suffix=impactSuffix(topicKey(text));
  const body=requestBody(remaining.slice(0,remaining.length-suffix.length));
  const words = body.slice(lead?.length ?? 0).split(' ').filter(w=>w && !particles.has(w));
  if (words[0]==='rieng') words.shift();
  if (!clock) {
    if (preserve.has(words.join(' ').replace(/ het$/,''))) return 'keep';
    if (words.length===1 && ['xoa','bo'].includes(words[0])) return 'remove';
    return;
  }
  if (words[0]==='muon') words.shift();
  if (words[0]==='cho' && lead && previewLead(lead)) words.shift();
  if (words[0]==='bat' && words[1]==='dau') words.splice(0,2,'chuyen');
  if (words.filter(w=>motion.has(w)).length>1 || words.some(w=>!connectors.has(w) && !motion.has(w))) return;
  return 'move';
}

export function implicitPreview(input) {
  if (input.budget || input.times.length!==1 || input.times[0].kind!=='start') return;
  const original=input.original.trim();
  const parts=original.split(/[,;]+|(?<=\s)(?:và|va|còn|con|rồi|roi)(?=\s)/iu).map(p=>p.trim()).filter(Boolean);
  // Preserve the original span when punctuation separates a revision
  // marker from the first operation. Grounding checks the same clause.
  const head=topicKey(parts[0]);
  if (parts.length>2 && (revisionLead(head)===head || previewLead(head)===head)) {
    const end=original.indexOf(parts[1],parts[0].length)+parts[1].length;
    parts.splice(0,2,original.slice(0,end));
  }
  if (parts.length<2 || parts.length>6) return;
  const operations=[];
  for (const instruction of parts) {
    const matches=ordinalMatches(topicKey(instruction));
    if (matches.length!==1) return;
    const [phrase]=matches[0];
    const offset=topicKey(instruction).slice(0,matches[0].index).split(' ').filter(Boolean).length;
    const target=instruction.split(/\s+/).slice(offset,offset+phrase.split(' ').length).join(' ');
    if (!instruction.includes(target)) return;
    const clock=clockQuote(instruction);
    const op=clauseRole(instruction,target,clock,operations.at(-1),original);
    if (op!=='keep' && op!=='move') return;
    operations.push({op,instruction,target,constraints:clock ?
      [{field:'time',strength:'required',scope:'item',unit:'none',quote:clock}] : []});
  }
  if (operations.filter(o=>o.op==='move').length===1)
    return {version:'shadow1',act:'simulate',missing:[],operations};
}

// Local intent only. The pair still needs semantic validation, simulation and user approval.
export function reviewPair(input, calendar, frame, repeatIds) {
  if (/[?？]/u.test(input.original)) return;
  // One move can have multiple protected targets only when a shared
  // predicate binds the whole list. Unrelated extra instructions stay previews.
  const holds=frame.operations.filter(o=>o.op==='keep');
  if (!holds.length || frame.operations.length!==holds.length+1 ||
      holds.filter(o=>o.instruction!==o.target).length!==1) return;
  const visits = orderedEvents(calendar.events.filter(e=>e.placeId));
  const pair = {};
  for (const {op,instruction,target} of frame.operations) {
    if (!['move','keep'].includes(op)) return;
    const key=topicKey(instruction);
    if (previewLead(key) || impactSuffix(key) || protectedVisit(instruction.replace(target,' '))) return;
    const event = bindVisit(target,visits,repeatIds);
    if (!event) return;
    if (op==='move') {
      const words = topicKey(instruction.replace(target,' ')).split(' ');
      if (!words.some(w=>motion.has(w) || w==='di' || w==='ghe') && !key.includes('bat dau ') ||
          event.fixed || minuteInDay(event.start)===input.times[0].minutes) return;
    }
    if (op==='keep' && pair.keep) (pair.others ??= []).push(event);
    else pair[op] = event;
  }
  if (new Set([pair.move,pair.keep,...(pair.others ?? [])].map(e=>e.id)).size===frame.operations.length) return pair;
}

// Resolve roles independently from the coarse route. The only additional
// permission here is to show a proposal, never to apply it.
export function localVisitTurn(input,calendar,routing,memory,fromStep,repeatIds) {
  const clear = !memory.pending && !memory.order?.ids?.length && !fromStep;
  if (routing.reason==='relative_trial')
    return (clear && relativeTrial(input,calendar,routing.position)) ||
      {reason:'position',count:calendar.events.filter(e=>e.placeId).length};
  if (clear && input.times.length && input.search.split(' ').some(w=>motion.has(w))) {
    const count=calendar.events.filter(e=>e.placeId).length;
    for (const [target,word] of ordinalMatches(input.search)) {
      if (!['luot','diem','cho','quan'].includes(target.split(' ')[0])) continue;
      const index=visitPosition(word,count);
      if (index<1 || index>count) return {reason:'position',count};
    }
  }
  const frame = implicitPreview(input);
  if (frame) {
    const pair = clear && (!routing.readOnly || routing.requiresRoles) && reviewPair(input,calendar,frame,repeatIds);
    // A fully bound local frame can be simulated even when the coarse
    // route missed a question inside a later clause. Only pair permits review.
    if (clear || routing.route==='fallback') return {frame,pair};
    return;
  }
  if (!clear) return;
  const acknowledgement=timeAcknowledgement(input.search);
  const move = scopedMove(input,calendar,repeatIds,acknowledgement);
  if (move && (!routing.readOnly || move.question)) return move;
  if (acknowledgement) return {reason:'acknowledgement'};
}
