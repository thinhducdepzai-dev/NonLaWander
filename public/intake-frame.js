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

// A day can start explicitly or by leaving the accommodation. Bind the
// origin to its verb, never treat a destination as conversational filler.
const startVerbs=['bắt đầu','khởi hành','xuất phát','lên đường'];
const primary=new Set(startVerbs.map(topicKey));
const origins=['khách sạn','nhà nghỉ','nhà','chỗ ở','nơi ở','homestay'];
const fromPlace=['rời','ra khỏi','đi khỏi',...startVerbs.map(v=>v+' từ'),'đi từ'];
const departures=fromPlace.flatMap(v=>origins.map(o=>v+' '+o));

// A provider may quote only the verb. Attach a contiguous origin from
// the source, then check the rest of the sentence outside that span.
export function departureAction(quote,suffix='') {
  const verb=quote.toLowerCase();
  const explicit=primary.has(topicKey(verb));
  if (departures.includes(verb)) return quote;
  if (explicit || verb==='đi' || fromPlace.includes(verb)) {
    const source=verb+suffix.toLowerCase();
    const full=departures.find(action=>action.startsWith(verb+' ') && source.startsWith(action) &&
      !/[\p{L}\p{N}]/u.test(source[action.length]??''));
    if (full) return quote+suffix.slice(0,full.length-verb.length);
    if (explicit) return quote;
  }
  // 'đi' needs separate day and clock evidence. It cannot absorb a
  // destination as filler (nhà and nha share the same search key).
  if (verb==='đi') {
    const next=suffix.toLowerCase().match(/[\p{L}\p{N}]+/u)?.[0];
    if (!['nhà','tới','đến','về'].includes(next)) return quote;
  }
}

// Longest phrase first. Keep source spans as evidence, including any words
// the grammar cannot account for. A day is relative until resolution.
const terms = {
  start:[...primary,...departures.map(topicKey)],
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
    'thi','cu','moi','mot ti','mot chut','chut','muon','chac chan'],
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
// Personal pronouns qualify a payer or the subject of a preference.
// They are never arbitrary filler in a price, date or condition.
const collective=['bọn','tụi','chúng'].flatMap(prefix=>
  ['mình','tớ','tôi','ta'].map(person=>prefix+' '+person));
const speakers=new Set(['','mình','tôi','tớ','ta',...collective]);
const parties=new Set(['nhà','nhóm','đội','đoàn']);
function tripSpeaker(subject) {
  if (speakers.has(subject)) return true;
  const [head,...rest]=subject.split(' ');
  if (parties.has(head)) return rest.length>0 && speakers.has(rest.join(' '));
  return ['cả','toàn'].includes(head) && rest.length===1 && parties.has(rest[0]);
}
export const collectiveSpeaker=subject=>tripSpeaker(subject) && subject.includes(' ');
export const wholeTripPhrase=quote=>moneyTerms.trip.includes(topicKey(quote));
const attitudes=['thích','chuộng','ưu tiên'];
const paceVerbs=['đi','khởi hành','xuất phát','lên đường'];
// Keep the narrow personal-speaker contract for the archived shadow
// evaluator. Both application paths opt into the same trip subject grammar.
export const departurePreference=input=>departureParts(input,tripSpeaker);
export function departureParts(input,acceptSubject=subject=>speakers.has(subject)) {
  if (input.budget || input.times.length!==1 || input.times[0].kind!=='start' ||
      /[?？+−–—-]/u.test(input.normalized)) return;
  const parts=input.normalized.split(/[,;.!]+/u).map(s=>s.trim()).filter(Boolean);
  if (parts.length!==2) return;
  const i=parts.findIndex(part=>clockQuote(part));
  if (i<0) return;
  const note=parts[1-i];
  const words=note.toLowerCase().split(' ');
  const pace=words.pop();
  if (!['sớm','muộn','trễ'].includes(pace)) return;
  // Consume speaker + attitude + departure verb, with no unbound words.
  if (!attitudes.some(attitude=>paceVerbs.some(verb=>{
    const tail=attitude+' '+verb;
    const n=tail.split(' ').length;
    return words.slice(-n).join(' ')===tail && acceptSubject(words.slice(0,-n).join(' '));
  }))) return;
  const command=vietnamese(parts[i]);
  if (command.times.length===1 && command.times[0].minutes===input.times[0].minutes)
    return {command,note,pace};
}

// A complete amount is not the end of a claim. Consume the payer, period
// and known modifiers even without a comma. Unknown suffixes must not be
// interpreted as consent. Counted days must cover the actual trip.
const affirmed=['la','moi la'].flatMap(link=>['muc','tran','ngan sach'].flatMap(noun=>
  ['duyet','xac nhan','thong nhat','chot'].map(verb=>[link,noun,'da',verb].join(' '))));
const perPerson=['mỗi người','từng người'];
const membership=['nhóm','đội','đoàn'].map(noun=>'trong '+noun);
const owned=perPerson.flatMap(payer=>[...collective,...membership].map(owner=>payer+' '+owner));

// The search key collapses mỗi (distributive), mọi (collective), mời
// (invitation) and mới. Only explicit distributive evidence can bind a rate.
// A collective subject can still be checked separately as a sharing clause.
export function ambiguousPayer(input) {
  const words=input.normalized.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.some((word,i)=>topicKey(word)==='moi' && topicKey(words[i+1]??'')==='nguoi' &&
    (word!=='mỗi' || words[i+1]!=='người'));
}
export const qualifiedPayer=text=>owned.includes(text.toLowerCase());
// A premise and a price can share one clause. Account for the full lead
// using budget roles, not just a blacklist of conditional conjunctions.
// In particular "mới" can modify a noun but cannot introduce a prerequisite.
const basis=['mức','hạn mức','giới hạn','trần','phần','ngân sách','tiền','khoản tiền','quỹ','ngân quỹ'];
const introduction=lexicon({
  trip:[...moneyTerms.trip,'ca ngay','ca hom'],day:moneyTerms.day,
  payer:[...perPerson,...owned,'cả nhà','cả nhóm','cả đội','tổng nhóm','nhóm','cá nhân'].map(topicKey),
  noun:basis.flatMap(noun=>[noun,noun+' mới']).map(topicKey),
  action:['chi','chi tieu','danh','de','de danh','co','co san','gop','gop lai','gop lai duoc',
    'du tru','du tinh','du kien','de xuat','thong nhat','xac nhan','chot','dat','giu','lay',
    'doi','sua','tang','giam','thay','nhap','tinh lai'],
  particle:[...collective.map(topicKey),'toi','minh','to','ta','nay','cho','cua','la','di','ra','rieng','toi da','dung',
    'tong','tong cong','chung','hien','tren','cuoi cung','chac chan','truoc het','cu','van','vay','the',
    'a','bang','xuong','len','sang','thanh','lai'],
});
function validIntroduction(input,at,days) {
  const prefix=input.parsed.slice(0,at).split(/[,;.!]+/u).at(-1).trim().toLowerCase();
  if (!prefix) return true;
  // The range has its own date and clock parser. Independent clauses are
  // checked by supportedContext, including a separate date or party.
  const words=prefix.split(' ');
  if (words.some(w=>['đừng','dừng','dung'].includes(w))) return false;
  const completed=words.indexOf('thì');
  if (completed!==-1) {
    if (!completedCalculation(words,completed)) return false;
    words.splice(0,completed+1);
  }
  const rest=words.filter((word,i)=>{
    if (input.times.length && (/^\d+(?:h\d*|[/-]\d+[/-]\d+)?$/.test(word) ||
        ['từ','đến','tới','tháng','năm','lúc','vào'].includes(word))) return false;
    const n=visitPosition(topicKey(word),0);
    if (!Number.isInteger(n)) return true;
    if (n===days && ['ngày','hôm'].includes(words[i+1])) return false;
    return !(n>0 && ['người','đứa'].includes(words[i+1]));
  });
  const parts=scan(rest.join(' '),introduction);
  return parts.every(s=>s.role!=='unknown' || ['ngày','hôm','người','đứa'].includes(s.quote));
}

const quoteSuffix=lexicon({
  owned:owned.map(topicKey),
  ...moneyTerms,
  particle:[...moneyTerms.particle,...affirmed,'ca nhom','ca nha','tong nhom','moi nguoi','tung nguoi','mot nguoi',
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
  if (at<0 || ambiguousPayer(input) || !validIntroduction(input,at,days)) return false;
  const tail=input.parsed.slice(at+amount.length);
  const [suffix]=tail.split(deferred ? /[,;.!]+|\s+(?:nhưng|nhung|còn)\s+/iu : /[,;.!]+/u);
  const tokens=topicKey(suffix).split(' ');
  // In an imperative, a trailing discourse particle orders the action,
  // unlike a deadline in front of a clock or a future condition.
  if (words.includes('cu') && tokens.at(-1)==='di' && tokens.at(-2)==='truoc')
    tokens.splice(-2);
  const rest=tokens.filter((word,i)=>{
    const n=visitPosition(word,0);
    if (!Number.isInteger(n)) return true;
    if (n===days && ['ngay','hom'].includes(tokens[i+1])) return false;
    return n!==input.budget.people || !['nguoi','dua'].includes(tokens[i+1]);
  });
  const slots=scan(rest.join(' '),quoteSuffix);
  if (slots.some(s=>s.role==='owned')) {
    // Validate the unmodified noun phrase before number removal and folding.
    const source=' '+suffix.trim().toLowerCase()+' ';
    if (input.budget.unit!=='person' || slots.filter(s=>s.role==='owned').length!==1 ||
        !owned.some(phrase=>source.includes(' '+phrase+' '))) return false;
  }
  return slots.every(slot=>slot.role==='owned' ||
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

// A relative mention may only refer to the last accepted departure.
// A bare "hôm sau" has no unique anchor. Never infer it from a model index.
function referencedDay(tokens,i,focus) {
  if (!Number.isInteger(focus) || !['ngay','hom'].includes(tokens[i])) return;
  let at=i+1,offset=0;
  if (tokens[at]==='lien') at++;
  if (['truoc','sau'].includes(tokens[at])) {
    offset=tokens[at++]==='truoc'?-1:1;
    if (!['ngay','hom'].includes(tokens[at++])) return;
  } else if (at!==i+1) return;
  if (!['do','ay'].includes(tokens[at])) return;
  return {value:focus+offset,size:at-i+1,reference:true};
}

function scan(text,dict,focus) {
  const words=text.match(/[\p{L}\p{N}]+/gu) ?? [];
  const tokens=words.map(topicKey);
  const slots=[];
  for (let i=0;i<words.length;) {
    const day=dict===schedule && (referencedDay(tokens,i,focus) ?? relativeDay(tokens,i));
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
    // Check 'rời' vs 'rồi' and preserve boundaries inside the action.
    if (dict===schedule && role==='start' &&
        (!departureAction(quote) || !text.toLowerCase().includes(raw))) role='unknown';
    if (dict===schedule && raw==='tối') role='evening';
    if (dict===schedule && raw==='muộn') role='later';
    // The original NFC token disambiguates collisions. The unaccented
    // key alone must never upgrade a veto to an affirmative action.
    if (role==='veto' && ['trù','dùng','đúng','khoản','hãy','chừa'].includes(raw)) role='unknown';
    if (dict===introduction && raw==='chừa') role='action';
    if (role!=='particle') slots.push({role:role ?? 'unknown',quote,...(day && {value:day.value,reference:day.reference})});
    i+=size;
  }
  return slots;
}

export function hasStartRequest(input) {
  return input.times.length>0 || !input.budget &&
    scan(input.normalized,schedule).some(s=>['start','lower','day'].includes(s.role));
}

// Recover only the literal slots, without blessing the surrounding words.
// A relative anchor may contain a valid day of its own. Never shorten it.
export function directDeparture(input,days) {
  const clock=clockQuote(input.normalized);
  if (!clock || input.times.length!==1 || input.times[0].kind!=='start') return;
  const tokens=input.search.split(' ');
  if (tokens.filter(t=>['ngay','hom','bua'].includes(t)).length!==1 ||
      tokens.some(t=>['truoc','sau'].includes(t))) return;
  const clauses=input.normalized.split(/[,;!]+/u).filter(part=>part.trim());
  const clause=clauses.find(part=>part.includes(clock));
  if (!clause) return;
  const slots=scan(clause,schedule);
  const dates=slots.filter(slot=>slot.role==='day');
  const actions=slots.filter(slot=>slot.role==='start');
  if (dates.length!==1 || actions.length!==1) return;
  const day=dates[0].quote,start=actions[0].quote;
  // Source binding can require a different quote length. Use this as
  // a veto for residual clauses, not to auto-resolve a place reference.
  if (!primary.has(topicKey(start)) && clauses.length===1) return;
  const candidate={intent:'day_start',dayIndex:String(departureDay(day,days)),evidence:[
    {role:'day',quote:day},{role:'start',quote:start},{role:'time',quote:clock}]};
  return {candidate,explicit:primary.has(topicKey(start))};
}

const periods={morning:[0,720],afternoon:[720,1080],evening:[1080,1440]};
function periodMinute(time,clock,period) {
  let minutes=time.minutes;
  if (!period) return minutes;
  const [from,until]=periods[period];
  if (from>=720 && minutes<720 && !/sáng$/iu.test(clock)) minutes+=720;
  if (minutes>=from && minutes<until) return minutes;
}

// Check the surviving command before accent folding. Waiting is not an
// edit (đợi/đổi) or a courtesy (chờ/cho). Tới can introduce a day.
export function departureVeto(text) {
  const words=text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.some((w,i)=>w==='chờ' || w==='đợi' ||
    w==='tới' && !['hôm','ngày'].includes(words[i+1]));
}

// Retain an explicit clock without extending the chat editor's grammar.
// A bare half hour requires a departure context and can only form a preview.
export function dayFrame(input,focus) {
  const {normalized,times,budget}=input;
  if (budget || times.length>1 || /[?？+−–—-]/u.test(normalized)) return;
  const clauses=normalized.split(/[,;.!]+/u).filter(s=>s.trim() && !calendarVeto(s));
  const active=clauses.filter(s=>!['con lai giu nguyen','con lai giu nhu cu','con lai giu nhu da noi'].includes(topicKey(s)));
  const body=active.join(', ');
  if (departureVeto(body)) return;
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
  const lead=scan(before,schedule,focus);
  const tail=scan(after,schedule,focus);
  if (time.kind==='start' && lead.some(s=>s.role==='start') &&
      tail.length===1 && tail[0].quote.toLowerCase()==='trước' && !lead.some(s=>s.role==='lower'))
    tail.pop();
  // Unaccented "sang" immediately before a target clock is a connector.
  if (lead.at(-1)?.quote.toLowerCase()==='sang') lead.at(-1).role='connector';
  if (lead.at(-1)?.role==='connector' && lead.some(s=>s.role==='edit')) lead.pop();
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
  } else if (time.kind==='before' || !starts && !(edit && (period || slots.some(s=>s.reference)))) return;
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

function completedCalculation(words,completed) {
  return completed>2 && words.slice(0,2).join(' ')==='sau khi' &&
    ['cộng','tính','tổng hợp'].some(action=>['',' lại',' tổng',' xong'].some(suffix=>
      words.slice(2,completed).join(' ')===action+suffix));
}

// Standalone scope answers require complete coverage. When an amount is
// supplied the caller independently validates party size, payer and unit.
export function budgetFrame(input,unit) {
  if (ambiguousPayer(input)) return input.budget ? {intent:'clarify',scope:'ambiguous'} : undefined;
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
    // A completed calculation is background, never an instruction to
    // multiply a daily rate. Any other temporal dependency stays unresolved.
    const completed=words.indexOf('thì');
    const calculated=completedCalculation(words,completed);
    const postpone=words.some((word,i)=>
      ['đợi','chờ','hoãn','khoan'].includes(word) || word==='khi' && !(calculated && i===1) ||
      ['bàn','quyết','tính','chốt','xem','nói','nhận'].includes(word) && words[i+1]==='sau');
    const reversal=input.normalized.split(/[,;.!]+/u).some(clause=>{
      const tokens=clause.trim().toLowerCase().split(/\s+/u);
      if (['à','a','mà','ma','nhưng','nhung'].includes(tokens[0])) tokens.shift();
      return ['thôi','thoi'].includes(tokens[0]);
    });
    if (postpone || reversal || completed>=0 && !calculated) return {intent:'clarify',scope:'ambiguous'};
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
  if (start<0 && ['giu','de'].includes(tokens[0]) && tokens[1]==='nguyen' &&
      tokens.slice(2,4).join(' ')==='dieu kien') {
    const [clause]=input.normalized.split(/[,;.!]+/u);
    const terms=clause.toLowerCase().split(' ').slice(4);
    if (terms.length && terms.length<=8 && !terms.some(w=>['và','hoặc','nếu','hay'].includes(w)))
      return {day,minutes:input.times[0].minutes,terms,compound:0};
  }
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
  // Repetition of the same uncertain object does not add a prerequisite.
  // Do not strip another object or a conjunction from the condition.
  const doubt=terms.indexOf('chưa');
  if (doubt>0 && terms[doubt+1]==='chắc' && terms.length===doubt+3 &&
      terms.at(-1)===terms[doubt-1]) terms.splice(doubt);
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
  if (['bỏ','rút','gỡ','hủy','dẹp'].some(take)) {
    if (take('cả hai') && prior.compound===1)
      return (take('điều kiện') || take('yêu cầu')) && !words.length;
    if (!['điều kiện','yêu cầu','chuyện'].some(take)) return false;
    ends('đi');
  } else if (take('dù') || take('bất kể')) {
    if (!ends('không') || !ends('hay') && !ends('hoặc')) return false;
    concession=true;
  } else if (take('không cần') || take('khỏi') || take('không')) {
    waiting=take('chờ') || take('đợi');
    if (!waiting && !clause.toLowerCase().includes('không cần')) return false;
    ends('nữa');
  } else return false;
  if (prior.compound || !words.length || words.length>6 ||
      words.some(w=>['nếu','khi','nhưng','chưa','đừng','không','trừ','vẫn','hay','hoặc','và','khoan'].includes(w))) return false;
  if (words.join(' ')==='thời tiết') return prior.terms.some(w=>weather.has(w));
  const topic=words.filter(w=>w!=='có' && w!=='còn');
  if (!topic.length) return false;
  const source=prior.terms.slice();
  if (source.at(-1)==='trước') source.pop();
  // Match an action and its object even if the aspect marker is absent.
  if (source[1]==='được' && topic[1]!=='được') source.splice(1,1);
  if ((waiting || concession) && ['lấy','nhận'].includes(source[0]) && source.length>1 &&
      topic.length===source.length-1) source.shift();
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
  if (clauses.length===1) {
    // A conjunction can separate a full retraction and a fresh command.
    const parts=clauses[0].split(' và ');
    if (parts.length!==2 || !clockQuote(parts[1])) return;
    clauses.splice(0,1,...parts);
  }
  if (clauses.length!==2) return;
  const i=clauses.findIndex(s=>!!clockQuote(s));
  if (i<0) return;
  let body=clauses[i];
  const other=clauses[1-i];
  const fixed=body.toLowerCase().split(' ').some((w,n,a)=>w==='cố' && a[n+1]==='định');
  const concession=body.toLowerCase().indexOf(' bất kể ');
  if (prior.afterClock && !fixed && concession<0) return;
  if (concession>=0) {
    if (!withdraw(body.slice(concession+1),prior)) return;
    body=body.slice(0,concession);
  }
  if (!withdraw(other,prior) && !(fixed && exhaustive(other,prior))) return;
  return vietnamese(body);
}

// Both outcomes of one grounded predicate must explicitly imply departure.
// A pair of options, a partial withdrawal or a different subject cannot do so.
function exhaustive(clause,prior) {
  if (prior.compound) return false;
  const words=clause.toLowerCase().split(' ');
  const at=words.findIndex(w=>w==='hay' || w==='hoặc');
  if (at<2 || words.slice(at+2).join(' ')!=='cũng đi') return false;
  const opposite={mở:'đóng',đóng:'mở',có:'không',được:'không'};
  if (opposite[words[at-1]]!==words[at+1]) return false;
  const terms=prior.terms.slice();
  if (['sớm','muộn'].includes(terms.at(-1))) terms.pop();
  return words.slice(0,at).join(' ')===terms.join(' ');
}

// Return only the surviving request. A suspension must refer to a known
// outstanding day; the caller must verify the other day independently.
export function deferredDeparture(input,prior,days) {
  if (!prior || input.budget || input.times.length!==1) return;
  const parts=input.normalized.split(/[,;.!]+/u).map(s=>s.trim()).filter(Boolean);
  if (parts.length!==2) return;
  const i=parts.findIndex(s=>clockQuote(s));
  if (i<0) return;
  const words=parts[1-i].toLowerCase().split(' ');
  if (words[0]==='tạm') words.shift();
  if (!['hoãn','gác'].includes(words.shift()) || words.shift()!=='giờ') return;
  if (departureDay(words.join(' '),days)!==prior.day) return;
  return vietnamese(parts[i]);
}

// The topic is advisory and local. Retraction must be followed by a new
// self-contained quote; no amount can be recovered from the rejected turn.
export function waitingTopic(input) {
  const words=input.normalized.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const i=words.findIndex(w=>w==='nếu' || w==='khi');
  if (i<0 || !input.budget) return;
  const topic=words.slice(i+1);
  if (topic[0]==='có') topic.shift();
  if (topic.length && topic.length<=5 &&
      !topic.some(w=>['không','hay','và','hoặc','chưa','nếu','khi'].includes(w) || /\d/u.test(w)))
    return topic.join(' ');
}

export function freshQuote(input,topic) {
  if (!topic || !input.budget || input.times.length || /[?？]/u.test(input.normalized)) return;
  const pieces=input.normalized.split(/[,;]+/u);
  if (pieces.length!==2) return;
  const [withdrawal,claim]=pieces;
  const words=withdrawal.trim().toLowerCase().split(' ');
  if (words.shift()!=='không' || !['chờ','đợi'].includes(words.shift()) ||
      words.pop()!=='nữa' || words.join(' ')!==topic) return;
  const quote=vietnamese(claim);
  if (quote.budget && budgetFrame(quote)?.scope==='trip') return quote;
}
