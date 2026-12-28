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
  particle:['rieng','minh','toi','to','bon minh','tui minh','cho','giup','nhe','nha','luc','vao',
    'cu','moi','mot ti','mot chut','chut','muon'],
};
const moneyTerms = {
  trip:['ca chuyen','toan chuyen','suot chuyen','toan bo chuyen','tong chuyen','tron chuyen'],
  day:['moi ngay','tung ngay','mot ngay'],
  veto:['khong','dung','tru','chua','neu','hay','hoac','bua','an trua','an toi'],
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
function relativeDay(tokens,i) {
  if (!['ngay','hom'].includes(tokens[i])) return;
  const ordinal=tokens[i+1]==='thu';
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
    if (role==='veto' && raw==='trù') role='unknown';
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

// A standalone answer must be wholly explained. With a new amount, the
// caller also parses the unit, party and preferences from the same message.
export function budgetFrame(input) {
  const slots=scan(input.normalized,scopes);
  const found=slots.filter(s=>s.role!=='unknown');
  if (/[?？]/u.test(input.normalized) || found.length>1 || found[0]?.role==='veto')
    return {intent:'clarify',scope:'ambiguous'};
  if (!input.budget && slots.length!==found.length) return;
  if (found.length) return {intent:'budget_scope',scope:found[0].role,evidence:found};
}
