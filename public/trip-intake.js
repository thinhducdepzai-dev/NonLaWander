import { dateOf, dayCount, dayMinutes, timeOf, validCalendarRange, wallMinute } from './calendar.js';
import { visitPosition, vietnamese } from './chat-routing.js';
import { featureSlots } from './semantic-slots.js';
import { openingHours } from './planner.js';
import { matchesTopic } from './library-topics.js';

const pad = n=>String(n).padStart(2,'0');
const date = (d,m,y)=>y+'-'+pad(m)+'-'+pad(d);
const personWords = ['mot','hai','ba','bon','nam','sau','bay','tam','chin','muoi'];
const count = word=>Number(word) || personWords.indexOf(word)+1;

// Explicit dates only. Never silently choose which weekend or year was intended.
function dates(input) {
  const shared = /\b(\d{1,2}) (?:va|den|toi) (\d{1,2}) thang (\d{1,2}) nam (\d{4})\b/.exec(input.search);
  if (shared) return shared.slice(1,3).map(d=>date(d,shared[3],shared[4]));
  const full = [...input.normalized.matchAll(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/g)];
  if (full.length===2) return full.map(([,d,m,y])=>date(d,m,y));
}

export function intakeTurn(previous, message, places) {
  const input = vietnamese(message);
  const {search,times,budget} = input;
  let state = structuredClone(previous ?? {});
  const say = (reply,ready=false)=>({state,reply,ready});
  if (search==='huy' || search==='bat dau lai') return {state:{},reply:'Đã bỏ phương án. Bạn muốn đi ngày nào?'};

  const pair = dates(input);
  const party = /\b(\w+) (?:nguoi|dua)\b/.exec(search);
  if (pair) {
    if (times.length!==2 || times.some(t=>t.kind!=='start') || times[0].minutes>=times[1].minutes)
      return say('Bạn nhập lại hai ngày với giờ bắt đầu và kết thúc trong ngày nhé.');
    const start = wallMinute(pair[0],timeOf(times[0].minutes));
    const end = wallMinute(pair[1],timeOf(times[1].minutes));
    if (!validCalendarRange(start,end) || dayCount({start,end})>31)
      return say('Kiểm tra lại ngày và thứ tự. Mình có thể xem thử tối đa 31 ngày.');
    state = {start,end,starts:Array(dayCount({start,end})).fill(times[0].minutes)};
  } else if (!state.starts) {
    return say('Bạn đến và rời Hà Nội ngày nào, lúc mấy giờ? Ví dụ 12/03/2027 đến 13/03/2027 từ 9h đến 18h.');
  } else if (times.length) {
    const index = visitPosition(/\bngay (?:thu )?(\w+)/.exec(search)?.[1] ?? '',state.starts.length)-1;
    const lower = times[0].kind==='before' && /\b(?:dung|khong) (?:bat dau )?truoc\b/.test(search);
    if (times.length!==1 || !Number.isInteger(index) || index<0 || index>=state.starts.length ||
        !lower && (times[0].kind!=='start' || !search.includes('bat dau') || /\b(?:dung|khong)\b/.test(search)) ||
        times[0].minutes>=state.end%dayMinutes || (index===0 && times[0].minutes<state.start%dayMinutes))
      return say('Bạn muốn bắt đầu ngày thứ mấy, lúc mấy giờ trong khung chuyến?');
    state.starts[index] = lower ? Math.max(state.starts[index],times[0].minutes) : times[0].minutes;
  }
  if (party && !['moi','tung'].includes(party[1])) {
    const n=count(party[1]);
    if (!Number.isSafeInteger(n) || n<1 || state.people && n!==state.people && budget)
      return say('Bạn xác nhận lại số người trong nhóm nhé.');
    state.people=n;
  }
  if (!state.people) return say('Có bao nhiêu người đi cùng nhau?');
  if (budget) {
    if (budget.amounts.length!==1 || budget.minimum!=null || !['person','group'].includes(budget.unit))
      return say('Ngân sách này cho mỗi người hay cả nhóm? Bạn ghi lại số tiền và phạm vi nhé.');
    const whole = budget.scope==='trip' || matchesTopic(search,'ca '+personWords[state.starts.length-1]+' ngay') ||
      matchesTopic(search,'ca '+state.starts.length+' ngay');
    if (!whole) return say('Bạn ghi lại ngân sách cho toàn chuyến hay từng ngày nhé.');
    state.budget={amount:budget.amounts[0],unit:budget.unit};
  }
  const {features} = featureSlots(search,places);
  if (features.length && /\b(?:khong|dung|tru|bo)\b/.test(search)) return say('Bạn muốn giữ hoạt động nào?');
  if (features.length) state.goals=features.map(({id,label})=>[id,label]);
  const summary = dateOf(state.start)+' đến '+dateOf(state.end)+' · '+timeOf(state.start)+'–'+timeOf(state.end)+' · '+state.people+' người.';
  if (!state.goals?.length) return say(summary+' Bạn muốn trải nghiệm gì ở Hà Nội?',true);
  const cost = state.budget ? state.budget.amount.toLocaleString('vi-VN')+' ₫ '+(state.budget.unit==='group'?'cả nhóm':'mỗi người')+
    ' cho toàn chuyến. Chưa kiểm tra giá trọn lượt, chưa xác nhận đủ ngân sách.' : 'Chưa đặt ngân sách.';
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
