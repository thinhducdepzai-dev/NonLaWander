import { clockQuote, vietnamese, visitPosition } from './chat-routing.js';
import { dayMinutes } from './calendar.js';
import { topicKey } from './library-topics.js';

// Intake can only update a preview. A separate veto on saving the calendar
// does not negate a requested start time. Keep any unknown clause intact.
const veto = new Set(['dung','khong','chua','khoan']);
const writes = new Set(['ghi','luu','chot','ap dung']);
const destinations = new Set(['lich','lich nhap','ban nhap','chuyen di']);
function calendarVeto(clause) {
  const words=topicKey(clause).split(' ');
  if (!veto.has(words.shift())) return false;
  if (words[0]==='can') words.shift();
  const action=words.splice(0,words[0]==='ap'?2:1).join(' ');
  if (!writes.has(action)) return false;
  while (['voi','da','nhe','nha'].includes(words.at(-1))) words.pop();
  return !words.length || destinations.has(words.join(' '));
}

// Longest phrase first. Keep source spans as evidence, including any words
// the grammar cannot account for. A day is relative until resolution.
const terms = {
  start:['bat dau','khoi hanh','xuat phat','len duong'],
  edit:['sua','doi','dich','chuyen','lui','chinh'],
  morning:['buoi sang','sang'],
  afternoon:['buoi chieu','chieu'],
  evening:['buoi toi'],
  connector:['den','thanh','ve'],
  later:['muon hon','tre hon','tre','thong tha'],
  earlier:['som hon','som'],
  approximate:['tam','khoang'],
  lower:['dung bat dau truoc','khong bat dau truoc','dung truoc','khong truoc'],
  particle:['rieng','minh','toi','to','bon minh','tui minh','ca nha','ca nhom','ca doan','ca doi','cho','giup','nhe','nha','luc','vao',
    'cu','moi','mot ti','mot chut','chut','muon','chac chan'],
};
const moneyTerms = {
  trip:['ca','toan','suot','toan bo','tron','het','xuyen suot'].flatMap(span=>
    ['chuyen','hanh trinh','ky nghi'].map(noun=>span+' '+noun)).concat('tong chuyen'),
  day:['moi ngay','tung ngay','mot ngay','theo ngay'],
  veto:['khong','dung','tru','chua','neu','hay','hoac','bua','an trua','an toi','khoan','doi da','co le','can nhac',
    'phai','phu thuoc','voi dieu kien','tuy','gia du','chi khi','mien la','gia su','trong truong hop','tam dung','hoan','huy','doi y','de sau','thoi khoi',
    'a thoi','thoi bo','thoi de','tam thoi','de xem','de mai','suy nghi','ban lai'],
  particle:['khong gian','tinh','tinh chung','cho','minh','toi','to','nhe','nha','nay','di','do','la'],
};
function lexicon(groups) {
  const map=new Map();
  for (const [role,phrases] of Object.entries(groups))
    for (const phrase of phrases) map.set(phrase,role);
  return {map,max:Math.max(...[...map.keys()].map(k=>k.split(' ').length))};
}
const schedule=lexicon(terms);
const scopes=lexicon(moneyTerms);
// A repeated payer is useful evidence only when it agrees with the pending
// quote. Do not treat arbitrary party words as harmless filler.
const payers=Object.fromEntries(Object.entries({
  person:['mỗi người','từng người','đầu người'],
  group:['quỹ chung','cả nhóm','cả đội','đội mình','nhóm mình','cả nhà'],
}).map(([unit,owners])=>[unit,lexicon({
  ...moneyTerms,owner:owners.map(topicKey),
  trip:[...moneyTerms.trip,'xuyen suot chuyen','tu dau den cuoi chuyen'],
  particle:[...moneyTerms.particle,'hay tinh',...(unit==='person'?['rieng']:[])],
})]));
// A complete amount is not the end of a claim. Consume the payer, period
// and known modifiers even without a comma. Unknown suffixes must not be
// interpreted as consent. Counted days must cover the actual trip.
const quoteSuffix=lexicon({
  ...moneyTerms,
  particle:[...moneyTerms.particle,'ca nhom','ca nha','tong nhom','moi nguoi','tung nguoi','mot nguoi',
    'ca','nhom','nguoi','dua','ban','oi','a','voi','giup','tinh gop','lam tran','moi dung',
    'la duoc','roi','choi','tham quan','nhu ban dau','thoi','muc','chung','lam','chuyen nay','lan nay'],
});
export function validQuote(input,days,deferred) {
  const words=topicKey(input.parsed).split(' ');
  for (let i=1;i<words.length;i++) {
    if (!['ngay','hom'].includes(words[i]) || words[i-1]==='mot') continue;
    const n=visitPosition(words[i-1],0);
    if (Number.isInteger(n) && n!==days) return false;
  }
  const amount=input.budget.amounts[0]/1000+'k';
  const at=input.parsed.toLowerCase().indexOf(amount);
  if (at<0) return false;
  const tail=input.parsed.slice(at+amount.length);
  const [suffix]=tail.split(deferred ? /[,;.!]+|\s+(?:nhưng|nhung|còn)\s+/iu : /[,;.!]+/u);
  const tokens=topicKey(suffix).split(' ');
  const rest=tokens.filter((word,i)=>{
    const n=visitPosition(word,0);
    if (!Number.isInteger(n)) return true;
    if (n===days && ['ngay','hom'].includes(tokens[i+1])) return false;
    return n!==input.budget.people || !['nguoi','dua'].includes(tokens[i+1]);
  });
  return scan(rest.join(' '),quoteSuffix).every(slot=>
    slot.role==='trip' || slot.role==='day' || ['ngay','hom'].includes(topicKey(slot.quote)));
}

function relativeDay(tokens,i) {
  if (!['ngay','hom'].includes(tokens[i])) return;
  const ordinal=['thu','so'].includes(tokens[i+1]);
  const start=i+(ordinal?2:1);
  const word=tokens[start];
  if (!word || !ordinal && word==='sau') return;
  const pair=tokens.slice(start,start+2).join(' ');
  const label=['dau tien','cuoi cung'].includes(pair)?pair:word;
  const last=['cuoi','cuoi cung','chot'].includes(label);
  if (!last && label.startsWith('cuoi')) return;
  const value=last?'last':visitPosition(label,0);
  if (last || Number.isInteger(value) && value>0)
    return {value,size:start-i+(label===word?1:2)};
}

function scan(text,dict) {
  const words=text.match(/[\p{L}\p{N}]+/gu) ?? [];
  const tokens=words.map(topicKey);
  const slots=[];
  for (let i=0;i<words.length;) {
    const day=dict===schedule && relativeDay(tokens,i);
    let size=day ? day.size : Math.min(dict.max,words.length-i);
    let role=day ? 'day' : undefined;
    while (!role && size) {
      role=dict.map.get(tokens.slice(i,i+size).join(' '));
      if (!role) size--;
    }
    if (!size) size=1;
    const quote=words.slice(i,i+size).join(' ');
    const raw=quote.toLowerCase();
    // Accent folding merges a period with a pronoun and a delay with a wish.
    if (dict===schedule && raw==='tối') role='evening';
    if (dict===schedule && raw==='muộn') role='later';
    // Keep accented nouns and affirmative verbs distinct from vetoes.
    if (role==='veto' && ['trù','dùng','đúng','khoản','hãy'].includes(raw)) role='unknown';
    if (role!=='particle') slots.push({role:role ?? 'unknown',quote,...(day && {value:day.value})});
    i+=size;
  }
  return slots;
}

export function hasStartRequest(input) {
  return input.times.length>0 || !input.budget &&
    scan(input.normalized,schedule).some(s=>['start','lower','day'].includes(s.role));
}

const periods={morning:[0,720],afternoon:[720,1080],evening:[1080,1440]};
function periodMinute(time,clock,period) {
  let minutes=time.minutes;
  if (!period) return minutes;
  const [from,until]=periods[period];
  if (from>=720 && minutes<720 && !/sáng$/iu.test(clock)) minutes+=720;
  if (minutes>=from && minutes<until) return minutes;
}

// Retain an explicit clock without extending the chat editor's grammar.
// A bare half hour requires a departure context and can only form a preview.
export function dayFrame(input) {
  const {normalized,times,budget}=input;
  if (budget || times.length>1 || /[?？+−–—-]/u.test(normalized)) return;
  const clauses=normalized.split(/[,;.!]+/u).filter(s=>s.trim() && !calendarVeto(s));
  const active=clauses.filter(s=>!['con lai giu nguyen','con lai giu nhu cu','con lai giu nhu da noi'].includes(topicKey(s)));
  const body=active.join(' ');
  let clock=clockQuote(body);
  let time=times[0];
  if (!time) {
    const half=/(?<![\p{L}\d])([\p{L}\d]+) rưỡi(?!\p{L})/iu.exec(body);
    if (!half) return;
    clock=half[0];
    time=vietnamese(half[1]+' giờ rưỡi').times[0];
  }
  if (!clock || !time || !['start','flexible','before'].includes(time.kind)) return;
  const [before,after]=body.split(clock);
  const lead=scan(before,schedule);
  const tail=scan(after,schedule);
  if (time.kind==='start' && lead.some(s=>s.role==='start') &&
      tail.length===1 && tail[0].quote.toLowerCase()==='trước' && !lead.some(s=>s.role==='lower'))
    tail.pop();
  // Unaccented "sang" immediately before a target clock is a connector.
  if (lead.at(-1)?.quote.toLowerCase()==='sang') lead.at(-1).role='connector';
  if (lead.at(-1)?.role==='connector' && lead.some(s=>['start','edit'].includes(s.role))) lead.pop();
  const slots=[...lead,{role:'time',quote:clock},...tail];
  const roles=slots.map(s=>s.role);
  if (roles.includes('unknown') || new Set(roles).size!==roles.length || !roles.includes('day')) return;
  const qualifiers=roles.filter(r=>Object.hasOwn(periods,r));
  const period=qualifiers[0] ?? null;
  const minutes=periodMinute(time,clock,period);
  if (qualifiers.length>1 || minutes===undefined || roles.includes('connector')) return;
  const lower=roles.includes('lower');
  const starts=roles.includes('start');
  const edit=roles.includes('edit');
  if (lower) {
    if (time.kind!=='before' || lead.at(-1)?.role!=='lower' || starts || edit || roles.includes('approximate')) return;
  } else if (time.kind==='before' || !starts && !(edit && period)) return;
  if (roles.includes('earlier') && roles.includes('later')) return;
  return {
    intent:'day_start', day:slots.find(s=>s.role==='day').value,
    period,minutes,
    relation:lower?'minimum':roles.includes('approximate')?'approximate':'exact',
    direction:roles.includes('earlier')?'earlier':roles.includes('later')?'later':null,
    evidence:slots.map(({role,quote})=>({role,quote})),
  };
}

export function resolveStart(frame,state) {
  if (!frame || frame.intent!=='day_start') return;
  const {minutes,day,direction,relation}=frame;
  const index=day==='last' ? state.starts.length-1 : day-1;
  const current=state.starts[index];
  if (!Number.isInteger(current) || !Number.isInteger(minutes) || minutes<0 ||
      minutes>=state.end%dayMinutes || index===0 && minutes<state.start%dayMinutes ||
      direction==='earlier' && minutes>=current || direction==='later' && minutes<=current) return;
  return {index,minute:relation==='minimum'?Math.max(current,minutes):minutes};
}

// A separate, undecided duration does not invalidate an affirmative
// amount and payer. Never infer a number from a conditional or alternative.
const duration=lexicon({
  trip:moneyTerms.trip,day:moneyTerms.day,
  particle:[...moneyTerms.particle,'thoi gian','thoi han','pham vi','khoang','noi','chua','chot','quyet','biet','ro',
    'the nao','hay','hoac','thi','doi','cho','chut','se','bao','sau','chon','con','ca','ngay','chuyen'],
});
function deferredScope(input) {
  const [claim,...tail]=input.normalized.split(/[,;!]+|\s+(?:nhưng|còn|nhung)\s+/iu).filter(s=>s.trim());
  if (!tail.length || input.budget?.amounts.length!==1) return false;
  const prefix=vietnamese(claim);
  if (claim.toLowerCase().split(/[^\p{L}]+/u).some(w=>['đợi','chờ','khi','thôi'].includes(w))) return false;
  if (!prefix.budget || prefix.budget.unit!==input.budget.unit ||
      prefix.budget.amounts[0]!==input.budget.amounts[0] ||
      scan(claim,scopes).some(s=>s.role!=='unknown')) return false;
  // Only the duration may be undecided. Unknown qualifications (including
  // changes to the payer, price or conditions) invalidate the proposal.
  const rest=topicKey(tail.join(' '));
  const deferred=rest.split(' ').includes('sau') && rest.split(' ').some(w=>['bao','quyet','chon'].includes(w));
  return (deferred || /\b(chua|hay|hoac)\b/.test(rest)) &&
    /\b(thoi gian|thoi han|pham vi|ngay|chuyen|hom)\b/.test(rest) &&
    scan(rest,duration).every(slot=>slot.role==='trip' || slot.role==='day');
}

// A veto on arithmetic is not a veto on the period. Only omit an entire
// standalone clause whose sole action is a calculation we never perform.
export function scopeText(text) {
  return text.split(/[,;.!]/u).filter(clause=>{
    const words=clause.trim().toLowerCase().split(/\s+/u);
    if (!['đừng','không','khong'].includes(words[0])) return true;
    words.shift();
    while (['nhé','nha','ạ'].includes(words.at(-1))) words.pop();
    if (words[0]==='tự') words.shift();
    return !['nhân','nhân lên','cộng dồn'].includes(words.join(' '));
  }).join(' ');
}

// Require an explicit exclusion and exactly the opposite affirmative period.
// A qualifier on either clause blocks this interpretation.
function periodCorrection(text) {
  const clauses=text.toLowerCase().split(/[,;]+/u).map(s=>s.trim());
  if (clauses.length!==2) return;
  const [subject,excluded,...more]=clauses[0].split('không phải ');
  if (!excluded || more.length) return;
  const known=['','quy','tien','khoan','ngan sach'].some(noun=>
    ['','nay','do','minh vua noi','vua bao'].some(ref=>topicKey(subject)===[noun,ref].join(' ').trim()));
  if (!known) return;
  const negative=scan(excluded,scopes);
  const positive=scan(clauses[1].replace(/^dùng\s+/u,''),scopes);
  if (negative.length===1 && positive.length===1 &&
      [negative[0].role,positive[0].role].sort().join(' ')==='day trip')
    return {intent:'budget_scope',scope:positive[0].role,evidence:positive};
}

// Standalone scope answers require complete coverage. When an amount is
// supplied the caller independently validates party size, payer and unit.
export function budgetFrame(input,unit) {
  const text=scopeText(input.normalized);
  const slots=scan(text,scopes);
  const found=slots.filter(s=>s.role!=='unknown');
  if (!input.budget && payers[unit] && !/[?？]/u.test(text)) {
    const correction=periodCorrection(input.normalized);
    if (correction) return correction;
  }
  // A later decision can cancel the entire amount, even after a complete
  // affirmative clause. Keep "thôi" as a particle when it only limits scope.
  if (input.budget) {
    const words=input.normalized.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    if (!/[?？]/u.test(input.normalized) && deferredScope(input))
      return {intent:'clarify',scope:'pending'};
    const postpone=words.some((word,i)=>
      ['đợi','chờ','hoãn','khoan','khi'].includes(word) ||
      ['bàn','quyết','tính','chốt','xem','nói','nhận'].includes(word) && words[i+1]==='sau');
    const reversal=input.normalized.split(/[,;.!]+/u).some(clause=>{
      const tokens=clause.trim().toLowerCase().split(/\s+/u);
      if (['à','a','mà','ma','nhưng','nhung'].includes(tokens[0])) tokens.shift();
      return ['thôi','thoi'].includes(tokens[0]);
    });
    if (postpone || reversal) return {intent:'clarify',scope:'ambiguous'};
  }
  if (/[?？]/u.test(input.normalized) || found.length>1 || found[0]?.role==='veto') {
    return {intent:'clarify',scope:'ambiguous'};
  }
  if (!input.budget && slots.length!==found.length) {
    if (!payers[unit]) return;
    const explicit=scan(text,payers[unit]);
    const period=explicit.find(s=>s.role==='trip' || s.role==='day');
    if (explicit.length===2 && period && explicit.some(s=>s.role==='owner'))
      return {intent:'budget_scope',scope:period.role,evidence:[period]};
    return;
  }
  if (found.length) return {intent:'budget_scope',scope:found[0].role,evidence:found};
}

// Resolve a quoted ordinal or a relative offset from a known trip boundary.
// The provider's proposed index is checked separately, never used as an anchor.
export function departureDay(quote,days) {
  if (!quote) return;
  const words=topicKey(quote).split(' ');
  const direct=relativeDay(words,0);
  if (direct?.size===words.length) return direct.value==='last'?days:direct.value;
  if (['hom','ngay','bua'].includes(words[0])) words.shift();
  if (words[0]==='ngay') words.shift();
  if (words.join(' ')==='ke cuoi') return days-1;
  if (words[0]==='lien') {
    words.shift();
    if (words[0]==='ke') words.shift();
  }
  const offset={truoc:-1,sau:1}[words.shift()];
  if (!Number.isInteger(offset)) return;
  const anchor=relativeDay(words,0);
  if (anchor?.size===words.length) return (anchor.value==='last'?days:anchor.value)+offset;
  if (['ngay ve','hom ve','ngay ket thuc'].includes(words.join(' '))) return days+offset;
}

// Retain a single unresolved departure for the next turn only. This local
// reference never enters the planning limits or the provider prompt.
const markers=['nếu','chờ','đợi','phải','khi','tùy'];
const weather=new Set(['mưa','bão','nắng','trời','gió','rét']);
export function departureContext(input,days) {
  if (input.budget || input.times.length!==1 || input.normalized.length>600) return;
  const words=input.normalized.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const tokens=words.map(topicKey);
  const daysMentioned=tokens.flatMap((_,i)=>relativeDay(tokens,i)??[]);
  if (daysMentioned.length!==1) return;
  const day=daysMentioned[0].value==='last'?days:daysMentioned[0].value;
  if (day>days) return;
  const start=words.findIndex(w=>markers.includes(w));
  if (start<0) return;
  // Keep only the prerequisite. Exclude the actual departure and clock.
  const terms=[];
  for (let i=start+1;i<words.length;i++){
    const word=words[i];
    if (['thì','mới','rồi','đã'].includes(word) || relativeDay(tokens,i) || /\d/u.test(word)) break;
    if (!['xem','có','còn','nhé','nha'].includes(word)) terms.push(word);
  }
  if (!terms.length || terms.length>12) return;
  if (terms.at(-1)==='không') terms.pop();
  if (!terms.length) return;
  return {day,minutes:input.times[0].minutes,terms,
    compound:terms.filter(t=>['và','hoặc'].includes(t)).length};
}

// Parse a complete withdrawal clause, not arbitrary text around a clock.
// A topic must be grounded in the preceding request. A partial withdrawal
// leaves the remaining request conditional and cannot enable a preview.
function withdraw(clause,prior) {
  const words=clause.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  let concession=false,waiting=false;
  if (['mình','tớ','tôi'].includes(words[0])) words.shift();
  const take=phrase=>{
    const prefix=phrase.split(' ');
    if (!prefix.every((word,i)=>words[i]===word)) return false;
    words.splice(0,prefix.length);
    return true;
  };
  const ends=word=>words.at(-1)===word && words.pop();
  if (['bỏ','rút','gỡ','hủy'].some(take)) {
    if (take('cả hai') && prior.compound===1)
      return (take('điều kiện') || take('yêu cầu')) && !words.length;
    if (!['điều kiện','yêu cầu','chuyện'].some(take)) return false;
    ends('đi');
  } else if (take('dù') || take('bất kể')) {
    if (!ends('không') || !ends('hay') && !ends('hoặc')) return false;
    concession=true;
  } else if (take('không cần') || take('khỏi')) {
    if (!take('chờ') && !take('đợi')) return false;
    waiting=true;
    ends('nữa');
  } else return false;
  if (prior.compound || !words.length || words.length>6 ||
      words.some(w=>['nếu','khi','nhưng','chưa','đừng','không','trừ','vẫn','hay','hoặc','và','khoan'].includes(w))) return false;
  if (words.join(' ')==='thời tiết') return prior.terms.some(w=>weather.has(w));
  const topic=words.filter(w=>w!=='có' && w!=='còn');
  if (!topic.length) return false;
  const source=prior.terms.slice();
  // With "regardless of", polarity and subject/predicate order are immaterial.
  if (concession) return topic.sort().join(' ')===source.sort().join(' ');
  if (waiting && ['đồng ý','xác nhận','phản hồi','trả lời'].includes(source.slice(-2).join(' ')))
    return topic.join(' ')===source.slice(0,-2).join(' ');
  return topic.join(' ')===source.join(' ');
}

export function unconditionalDeparture(input,prior) {
  if (!Array.isArray(prior?.terms) || input.budget || input.times.length!==1 || input.times[0].minutes!==prior.minutes ||
      /[?？+−–—-]/u.test(input.normalized)) return;
  const clauses=input.normalized.split(/[,;.!]+/u).map(s=>s.trim()).filter(Boolean);
  if (clauses.length!==2) return;
  const i=clauses.findIndex(s=>!!clockQuote(s));
  if (i<0 || !withdraw(clauses[1-i],prior)) return;
  return vietnamese(clauses[i]);
}
