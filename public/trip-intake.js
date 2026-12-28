import { dateOf, dayCount, dayMinutes, timeOf, validCalendarRange, wallMinute } from './calendar.js';
import { vietnamese } from './chat-routing.js';
import { budgetFrame, dayFrame, hasStartRequest, resolveStart } from './intake-frame.js';
import { featureSlots } from './semantic-slots.js';
import { openingHours } from './planner.js';
import { matchesTopic, topicKey } from './library-topics.js';

const pad = n=>String(n).padStart(2,'0');
const date = (d,m,y)=>y+'-'+pad(m)+'-'+pad(d);
const personWords = ['mot','hai','ba','bon','nam','sau','bay','tam','chin','muoi'];
const count = word=>Number(word) || personWords.indexOf(word)+1;

// Explicit dates only. Never silently choose which weekend or year was intended.
function dates(input) {
  // Bind punctuation before topicKey drops signs and range separators.
  const interval=input.parsed.replace(/(\b\d+h\d*)\s*[-–—]\s*(?=\d+h)/gu,'$1 den ');
  if (/[+−–—-]\s*\d+h/u.test(interval)) return;
  const shared = /\b(\d{1,2}) (?:va|den|toi) (\d{1,2}) thang (\d{1,2}) nam (\d{4})\b/.exec(input.search);
  if (shared) return shared.slice(1,3).map(d=>date(d,shared[3],shared[4]));
  const full = [...input.normalized.matchAll(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/g)];
  if (full.length===2) return full.map(([,d,m,y])=>date(d,m,y));
  const single=full[0] ?? /\b(\d{1,2}) thang (\d{1,2}) nam (\d{4})\b/.exec(input.search);
  if (full.length>1 || !single || input.times.length!==2) return;
  const [,d,m,y]=single;
  // A partial range, an overnight stay or an arrival date alone is not
  // evidence of a same-day return. Require a bounded daily interval.
  const [before,after,extra]=topicKey(interval).split(topicKey(single[0]));
  if (after===undefined || extra!==undefined || /\btu(?: ngay)? $/.test(before) ||
      /\d[/-]\d/.test(interval.replace(single[0],''))) return;
  const context=(before+' '+after).replace(/\bkhong gian\b/g,' ');
  if (!/\b\d+h\d* (?:den|toi) \d+h\d*\b/.test(context) ||
      /\b(?:hom sau|dem|khong|chua|dung|mai|den ngay|toi ngay|tuan|thang|moi ngay)\b/.test(context) ||
      /\b(?:\d+|hai|ba|bon|nam|sau|bay|tam|chin|muoi) (?:ngay|hom)\b/.test(context)) return;
  return [date(d,m,y),date(d,m,y)];
}

export function intakeTurn(previous, message, places) {
  const input = vietnamese(message);
  const {search,times,budget} = input;
  let state = structuredClone(previous ?? {});
  let suggestion='';
  const say = (reply,ready=false)=>({state,reply:suggestion+reply,ready});
  if (search==='huy' || search==='bat dau lai') return {state:{},reply:'Đã bỏ phương án. Bạn muốn đi ngày nào?'};

  // A replacement invalidates the old quote even on an early return for
  // conflicting party size or an unsupported compound change.
  if (budget) delete state.pendingBudget;
  const pair = dates(input);
  const party = /\b(\w+) (?:nguoi|dua)\b/.exec(search);
  if (pair) {
    if (times.length!==2 || times.some(t=>t.kind!=='start') || times[0].minutes>=times[1].minutes)
      return say('Bạn nhập lại ngày đi và giờ bắt đầu, kết thúc trong ngày nhé.');
    const start = wallMinute(pair[0],timeOf(times[0].minutes));
    const end = wallMinute(pair[1],timeOf(times[1].minutes));
    if (!validCalendarRange(start,end) || dayCount({start,end})>31)
      return say('Kiểm tra lại ngày và thứ tự. Mình có thể xem thử tối đa 31 ngày.');
    state = {start,end,starts:Array(dayCount({start,end})).fill(times[0].minutes)};
  } else if (!state.starts) {
    return say('Bạn đi ngày nào, từ mấy giờ đến mấy giờ? Nếu đi nhiều ngày, cho mình cả ngày đến và ngày về nhé.');
  } else if (hasStartRequest(input)) {
    const frame=dayFrame(input);
    const change=resolveStart(frame,state);
    if (!change) return say('Bạn muốn bắt đầu ngày thứ mấy, lúc mấy giờ trong khung chuyến?');
    state.starts[change.index]=change.minute;
    if (frame.relation==='approximate')
      suggestion='Mình đề xuất '+timeOf(change.minute)+' cho ngày '+(change.index+1)+'. Bạn kiểm tra giờ trước khi dùng khung nhé.\n';
  }
  if (party && !['moi','tung'].includes(party[1])) {
    const n=count(party[1]);
    if (!Number.isSafeInteger(n) || n<1 || state.people && n!==state.people && budget)
      return say('Bạn xác nhận lại số người trong nhóm nhé.');
    state.people=n;
  }
  // Who pays and how long the amount covers are independent slots. Only
  // a confirmed trip total is consumable by the planning form.
  const scope=budgetFrame(input)?.scope;
  if (budget) {
    if (budget.amounts.length!==1 || budget.minimum!=null || !['person','group'].includes(budget.unit))
      return say('Ngân sách này cho mỗi người hay cả nhóm? Bạn ghi lại số tiền và phạm vi nhé.');
    const daily=scope==='day';
    const whole = scope==='trip' || matchesTopic(search,'ca '+personWords[state.starts.length-1]+' ngay') ||
      matchesTopic(search,'ca '+state.starts.length+' ngay');
    if (scope==='ambiguous' || budget.scope==='item' ||
        daily && whole) return say('Bạn ghi lại mức chi cho toàn chuyến nhé.');
    const money={amount:budget.amounts[0],unit:budget.unit};
    if (whole) state.budget=money;
    else state.pendingBudget=daily ? {...money,daily:true} : money;
  } else if (state.pendingBudget) {
    if (scope==='day') state.pendingBudget.daily=true;
    else if (!state.pendingBudget.daily && scope==='trip') {
      state.budget=state.pendingBudget;
      delete state.pendingBudget;
    } else if (['bo ngan sach','khong dat ngan sach'].includes(search)) {
      delete state.pendingBudget;
      delete state.budget;
    }
  }
  const {features,rest} = featureSlots(search,places);
  if (features.length) {
    const goals = new Map(state.goals);
    const remove = ['bo so thich','bo uu tien'].includes(rest.join(' '));
    const replace = search.startsWith('thay bang ') || search.startsWith('doi sang ');
    const ambiguous = rest.some(word=>['khong','dung','tru','bo','ghet','tranh','phai','cam'].includes(word)) ||
      matchesTopic(search,'bat buoc') || matchesTopic(search,'chi khi') ||
      (!replace && (rest.includes('doi') || rest.includes('thay')));
    if (!remove && ambiguous) {
      return say('Mình chỉ chuyển sở thích để ưu tiên khi xếp lịch. Bạn muốn giữ sở thích nào?');
    }
    if (replace) goals.clear();
    for (const {id,label} of features) {
      if (remove) goals.delete(id);
      else goals.set(id,label);
    }
    state.goals=[...goals];
  }
  if (!state.people) return say('Có bao nhiêu người đi cùng nhau?');
  const datesLabel=state.starts.length===1 ? dateOf(state.start) : dateOf(state.start)+' đến '+dateOf(state.end);
  const summary = datesLabel+' · '+timeOf(state.start)+'–'+timeOf(state.end)+' · '+state.people+' người.';
  const moneyLabel=money=>money.amount.toLocaleString('vi-VN')+' ₫ '+(money.unit==='group'?'cả nhóm':'mỗi người');
  const exceptions=state.starts.flatMap((m,i)=>m===state.start%dayMinutes ? [] : ['Ngày '+(i+1)+' bắt đầu lúc '+timeOf(m)+'.']);
  if (state.pendingBudget) {
    const amount=moneyLabel(state.pendingBudget);
    const ask=state.pendingBudget.daily ? amount+' mỗi ngày. Mình chỉ hỗ trợ trần toàn chuyến. Tổng ngân sách cho cả chuyến là bao nhiêu? Bạn ghi rõ mức đó cho cả nhóm hay mỗi người nhé.' :
      amount+' tính cho toàn chuyến hay từng ngày?';
    return say([summary,...exceptions,...(state.goals ?? []).map(([,label])=>'Ưu tiên '+label+'.'),ask].join('\n'));
  }
  const cost = state.budget ? moneyLabel(state.budget)+
    ' cho toàn chuyến. Chưa kiểm tra giá trọn lượt, chưa xác nhận đủ ngân sách.' : 'Chưa đặt ngân sách.';
  if (!state.goals?.length) return say([summary,...exceptions,cost,'Bạn muốn trải nghiệm gì ở Hà Nội?'].join('\n'),true);
  const days=state.starts.map((minute,i)=>{
    const [id,label]=state.goals[i%state.goals.length];
    const day=dateOf(state.start+i*dayMinutes);
    const from=wallMinute(day,timeOf(minute));
    const to=wallMinute(day,timeOf(state.end));
    // Display only. Do not turn an unknown price into an affordable visit.
    const option=places.find(place=>!place.unavailable &&
      place.explore?.features.some(f=>f.id===id && f.kind!=='suggestion') &&
      openingHours(place,day).some(h=>Math.max(from,wallMinute(day,h.start))+place.duration<=
        Math.min(to,h.end==='24:00'?to:wallMinute(day,h.end))));
    const note=option ? 'Có thể xem '+option.name+' (giờ tham khảo).' : 'Chưa tìm được nơi đủ căn cứ về giờ.';
    return 'Ngày '+(i+1)+' ('+day+') · '+timeOf(minute)+'–'+timeOf(state.end)+' · '+label+'. '+note;
  });
  return say([summary+' '+cost,...days,
    'Chưa xếp địa điểm hay ghi lịch. Dùng khung chuyến chỉ chuyển ngày, giờ đến và về cùng số người.'].join('\n'),true);
}
