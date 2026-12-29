import { dateOf, dayCount, dayMinutes, timeOf, validCalendarRange, wallMinute } from './calendar.js';
import { vietnamese } from './chat-routing.js';
import { ambiguousPayer, budgetFrame, dayFrame, directDeparture, departurePreference, departureContext, hasStartRequest, resolveStart, unconditionalDeparture, validQuote, waitingTopic, freshQuote } from './intake-frame.js';
import { collectiveAllocation, resolveIntake, sharedPeriod } from './intake-parser.js';
import { featureSlots } from './semantic-slots.js';
import { openingHours } from './planner.js';
import { matchesTopic, topicKey } from './library-topics.js';

const pad = n=>String(n).padStart(2,'0');
const date = (d,m,y)=>y+'-'+pad(m)+'-'+pad(d);
const personWords = ['mot','hai','ba','bon','nam','sau','bay','tam','chin','muoi'];
const count = word=>Number(word) || personWords.indexOf(word)+1;

// A correction may introduce a new quote or explicitly preserve the clock.
// Match the complete speech act. An unknown premise before the amount is
// just as significant as a qualification after it.
function quoteIntroduction(part) {
  const words=part.normalized.toLowerCase().split(' ');
  if (['mình','tôi','tớ'].includes(words[0])) words.shift();
  const verb=words.shift();
  if (verb==='giữ') {
    if (words[0]==='nguyên') words.shift();
    return ['giờ','giờ đi','giờ đó','giờ cũ','giờ khởi hành'].includes(words.join(' '));
  }
  if (verb==='bỏ' && words.shift()==='qua') {
    if (['vừa rồi','trước đó'].includes(words.slice(-2).join(' '))) words.splice(-2);
    return ['thay đổi','điều chỉnh','mức cũ'].includes(words.join(' '));
  }
  if (verb==='đính' && words.shift()==='chính') return !words.length;
  if (!['sửa','chốt','tính','đổi'].includes(verb) || words.shift()!=='lại') return false;
  if (words[0]==='về') words.shift();
  if (words.at(-1)==='thôi') words.pop();
  return ['','tiền','ngân sách','mức chi'].includes(words.join(' '));
}

function supportedContext(input,places,range,deferred) {
  const clauses=input.normalized.split(/[,;!]+|\.(?!\d)|\s+(?:nhưng|nhung)\s+/iu).map(s=>s.trim()).filter(Boolean);
  const at=clauses.findIndex(s=>vietnamese(s).budget);
  if (at<0) return false;
  return clauses.every((text,i)=>{
    if (i===at || deferred && i>at) return true;
    const part=vietnamese(text);
    if (i<at) {
      if (quoteIntroduction(part)) return true;
      // Date/time fragments belong to a separately validated range.
      const words=part.search.split(' ');
      if (words[0]==='nhom') words.shift();
      if (count(words[0])>0 && ['nguoi','dua'].includes(words[1])) {
        words.splice(0,2);
        if (!words.length) return true;
      }
      if (range && (part.times.length || dates(part)) && words.every(word=>
        /^\d+(?:h\d*)?$/.test(word) || ['tu','den','toi','ngay','thang','nam','luc','vao'].includes(word))) return true;
    }
    if (budgetFrame(part,input.budget.unit)?.intent==='budget_scope') return true;
    if (input.budget.unit==='group' && ['minh','bon minh','tui minh','ca nhom','chung toi'].some(subject=>
        ['gop chung','chung tien'].some(action=>part.search===subject+' '+action))) return true;
    const {features,rest}=featureSlots(part.search,places);
    const filler=['a','nhe','nha','ban','oi','giup','minh','voi'];
    if (features.length) filler.push('thich','me','uu','tien','bon','tui','va','muon');
    if (features.length && part.normalized.toLowerCase().split(' ').includes('quán')) filler.push('quan');
    return rest.every(word=>filler.includes(word));
  });
}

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
  const input=vietnamese(message);
  const result=localPreview(previous,input,places);
  // State-only consumers do not persist the pause. Never leave a conflicting
  // or ambiguous quote available for a later bare scope in that interface.
  const {budget,times}=input;
  if (budget && result.budgetPaused && result.state.pendingBudget &&
      (budget.unit!==result.state.pendingBudget.unit || budget.amounts.length!==1 ||
       times.length || budget.people && budget.people!==result.state.people))
    delete result.state.pendingBudget;
  return result;
}

function localPreview(previous,input,places,dialogue,resolved={}) {
  const {search,times,budget} = input;
  let state = structuredClone(previous ?? {});
  let suggestion='';
  // Rejected money proposals roll back the entire compound turn.
  const say = reply=>budget ? {state:structuredClone(previous ?? {}),ready:false,budgetPaused:true,reply}
    : {state,reply:suggestion+reply,ready:false};
  if (search==='huy' || search==='bat dau lai') return {state:{},reply:'Đã bỏ phương án. Bạn muốn đi ngày nào?'};

  const pair = dates(input);
  const unit=state.pendingBudget?.unit;
  const allocation=unit && collectiveAllocation(input);
  if (allocation && (unit!=='group' || allocation.scope!=='trip'))
    return say('Bạn xác nhận lại khoản này cho cả nhóm hay mỗi người và dùng trong bao lâu nhé?');
  const scope=allocation?.scope ?? budgetFrame(input,unit)?.scope ?? sharedPeriod(input,unit,state.starts?.length)?.scope;
  const removeBudget=clearsBudget(search);
  if (!pair && !budget && !times.length && pausesDeparture(input))
    return {...say('Mình tạm dừng. Khi sẵn sàng, bạn muốn khởi hành ngày nào, lúc mấy giờ?'),departurePaused:true};
  if (!pair && !budget && !times.length && state.budget && !state.pendingBudget && !removeBudget &&
      scope==='ambiguous' && /\b(quy|tien|ngan sach|chuyen|moi ngay|tung ngay|khoan|chua|tam dung)\b/.test(search)) {
    return {...say('Mình giữ mức cũ và tạm dừng. Bạn muốn tính cho toàn chuyến hay nhập lại ngân sách?'),budgetPaused:true};
  }
  const party = /\b(\w+) (?:nguoi|dua)\b/.exec(search);
  if (pair) {
    if (times.length!==2 || times.some(t=>t.kind!=='start') || times[0].minutes>=times[1].minutes)
      return say('Bạn nhập lại ngày đi và giờ bắt đầu, kết thúc trong ngày nhé.');
    const start = wallMinute(pair[0],timeOf(times[0].minutes));
    const end = wallMinute(pair[1],timeOf(times[1].minutes));
    if (!validCalendarRange(start,end) || dayCount({start,end})>31)
      return say('Kiểm tra lại ngày và thứ tự. Mình có thể xem thử tối đa 31 ngày.');
    resolved.range=true;
    state = {start,end,starts:Array(dayCount({start,end})).fill(times[0].minutes)};
  } else if (!state.starts) {
    return say('Bạn đi ngày nào, từ mấy giờ đến mấy giờ? Nếu đi nhiều ngày, cho mình cả ngày đến và ngày về nhé.');
  } else if (hasStartRequest(input) && (times.length || !state.pendingBudget)) {
    const command=unconditionalDeparture(input,resolved.condition);
    const preference=departurePreference(input);
    const frame=dayFrame(command ?? preference?.command ?? input,resolved.focus);
    const change=resolveStart(frame,state);
    if (!change || preference && frame.relation!=='exact' || command && (change.index+1!==resolved.condition.day ||
        change.minute!==resolved.condition.minutes || frame.relation!=='exact'))
      return say('Bạn muốn bắt đầu ngày thứ mấy, lúc mấy giờ trong khung chuyến?');
    // Restating a time or preference does not retract a prerequisite.
    // Keep the original time and terms until explicitly withdrawn.
    if (!command && resolved.condition?.day===change.index+1)
      return {...say('Điều kiện cho ngày này vẫn còn. Bạn muốn giữ hay bỏ điều kiện đó?'),
        pendingDeparture:structuredClone(resolved.condition)};
    resolved.departure=change.index+1;
    state.starts[change.index]=change.minute;
    if (command) return describe(state,places);
    if (preference) return describe(state,places,paceNote(preference));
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
  if (budget) {
    if (budget.amounts.length!==1 || budget.minimum!=null || !['person','group'].includes(budget.unit))
      return say('Ngân sách này cho mỗi người hay cả nhóm? Bạn ghi lại số tiền và phạm vi nhé.');
    const daily=scope==='day';
    const whole = scope==='trip' || matchesTopic(search,'ca '+personWords[state.starts.length-1]+' ngay') ||
      matchesTopic(search,'ca '+state.starts.length+' ngay');
    if (scope==='ambiguous' || budget.scope==='item' || daily && whole ||
        !validQuote(input,state.starts.length,scope==='pending') || !supportedContext(input,places,pair,scope==='pending'))
      return say('Mình chưa thay ngân sách. Khi sẵn sàng, bạn muốn đặt tổng bao nhiêu cho cả nhóm hay mỗi người?');
    const money={amount:budget.amounts[0],unit:budget.unit};
    delete state.pendingBudget;
    if (scope==='pending') state.pendingBudget=money;
    else if (whole) state.budget=money;
    else state.pendingBudget=daily ? {...money,daily:true} : money;
  } else if (removeBudget) {
    delete state.pendingBudget;
    delete state.budget;
  } else if (!dialogue?.budgetPaused && state.pendingBudget && (scope==='day' || scope==='trip')) applyScope(state,scope);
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
  if (!pair && !resolved.departure && !party && !budget && !removeBudget && !features.length &&
      !previous?.pendingBudget && !(dialogue?.budgetPaused && ['day','trip'].includes(scope)))
    return say('Mình chưa rõ yêu cầu. Bạn muốn thay đổi giờ khởi hành, số người hay ngân sách?');
  return describe(state,places,suggestion);
}

function paceNote(preference) {
  return 'Mình dùng giờ bạn nêu. Sở thích đi '+preference.pace+' không đổi giờ các ngày khác.\n';
}

function describe(state,places,suggestion='') {
  const say=(reply,ready=false)=>({state,reply:suggestion+reply,ready});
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

function applyScope(state,scope) {
  if (scope==='day') state.pendingBudget.daily=true;
  else if (!state.pendingBudget.daily && scope==='trip') {
    state.budget=state.pendingBudget;
    delete state.pendingBudget;
  }
}

// Only ask for a single unresolved follow-up. A new quote, cancellation,
// party change or local edit must never be reinterpreted against old state.
export async function previewTurn(trip,message,places,ai,isCurrent) {
  const before=trip.intake?.state;
  const original=vietnamese(message);
  const wait=trip.intake?.budgetWait;
  const topic=wait && trip.intake.needsQuote && wait.tripId===trip.id && wait.start===before?.start && wait.end===before?.end &&
    wait.revision===trip.intake.revision ? wait.topic : undefined;
  const input=freshQuote(original,topic) ?? original;
  const prior=trip.intake?.reference;
  const current=ref=>ref && ref.tripId===trip.id && ref.revision===trip.intake.revision &&
    ref.start===before?.start && ref.end===before?.end && before?.starts?.[ref.day-1]===ref.minute;
  const pending=trip.intake?.pendingDeparture;
  const suspended=trip.intake?.suspendedDeparture;
  // A saved context may survive one unrelated turn. It cannot supply a
  // missing target or clock, and it grants no permission to change a trip.
  const condition=pending && (!pending.binding || current(pending.binding)) ? pending :
    current(suspended?.binding) ? suspended : undefined;
  const resolved={focus:current(prior)?prior.day:undefined,condition};
  const local=localPreview(before,input,places,trip.intake,resolved);
  const proposal=await propose(trip,input,places,ai,isCurrent,local,resolved);
  if (!proposal || !before?.starts || !proposal.state.starts || resolved.range && !proposal.budgetPaused) return proposal;
  const next=dialoguePolicy(trip.intake,input,proposal,places,resolved);
  const day=resolved.departure;
  if (trip.id && Number.isSafeInteger(trip.intake.revision)) {
    const bind=day=>({tripId:trip.id,revision:trip.intake.revision+1,start:before.start,end:before.end,
      day,minute:next.state.starts[day-1]});
    if (day) next.reference=bind(day);
    if (next.needsQuote) {
      const waiting=waitingTopic(original);
      // At most one intervening departure edit and one deferral. Never
      // refresh an old topic indefinitely on unrelated messages.
      const sideTurn=day && !wait?.edited || original.budget && !wait?.deferred;
      if (waiting || topic && sideTurn) next.budgetWait={
        topic:waiting ?? topic,tripId:trip.id,revision:trip.intake.revision+1,start:before.start,end:before.end,
        edited:!waiting && !!(day || wait.edited),deferred:!waiting && !!(original.budget || wait.deferred),
      };
    }
    if (next.pendingDeparture) next.pendingDeparture.binding=bind(next.pendingDeparture.day);
    else if (pending && condition===pending && next.ready && before.people===next.state.people &&
        (day && day!==pending.day || input.budget && next.state.budget)) {
      next.suspendedDeparture={...pending,afterClock:!!day,binding:bind(pending.day)};
    }
  }
  return next;
}

const clearsBudget=search=>['bo ngan sach','khong dat ngan sach'].includes(search);
function pausesDeparture(input) {
  const words=input.search.split(' ');
  const time=words.includes('gio') || hasStartRequest(input);
  return time && (words.some(w=>['khoan','chua','hoan'].includes(w)) ||
    ['suy nghi','tam dung','tam gac'].some(p=>matchesTopic(input.search,p)) ||
    input.normalized.split(/[^\p{L}]+/u).some(w=>['đợi','chờ'].includes(w)));
}

// Resolve independent slots first, then decide whether transfer is safe.
// A successful clock proposal cannot acknowledge a suspended quote or vice versa.
function dialoguePolicy(previous,input,proposal,places,resolved) {
  const {state}=proposal;
  if (proposal.budgetPaused && input.budget) proposal.needsQuote=true;
  if (previous.budgetPaused && !input.budget && !clearsBudget(input.search)) {
    const scope=budgetFrame(input)?.scope;
    const explicit=!previous.needsQuote && state.budget && !state.pendingBudget && proposal.ready && !input.times.length;
    if (explicit && scope==='day') {
      const {budget,...rest}=state;
      proposal=describe({...rest,pendingBudget:{...budget,daily:true}},places);
    } else if (!explicit || scope!=='trip') {
      proposal={...proposal,budgetPaused:true,needsQuote:previous.needsQuote,ready:false,
        reply:'Ngân sách đang tạm dừng. Bạn nhập lại số tiền và phạm vi cho cả nhóm hay mỗi người nhé?'};
    }
  }
  if (previous.departurePaused && !resolved.departure) {
    proposal={...proposal,departurePaused:true,ready:false,
      reply:'Giờ khởi hành đang tạm dừng. Bạn muốn bắt đầu ngày nào, lúc mấy giờ?'};
  }
  return proposal;
}

async function propose(trip,input,places,ai,isCurrent,local,resolved) {
  const before=trip.intake?.state;
  if (resolved.departure || local.pendingDeparture || local.budgetPaused || local.departurePaused) return local;
  if (!before?.starts || local.ready || input.normalized.length>600 ||
      JSON.stringify(local.state)!==JSON.stringify(before)) return local;
  const hours=input.times.length===1 && input.times[0].kind==='start' && !dayFrame(input);
  if (hours) {
    const context=departureContext(input,before.starts.length);
    if (context && !unconditionalDeparture(input,resolved.condition)) {
      local.pendingDeparture=context;
      local.reply='Mình giữ giờ cũ. Bạn muốn giữ hay bỏ điều kiện khởi hành cho ngày '+context.day+'?';
      return local;
    }
    // When the three spans are unambiguous the provider cannot add a
    // missing role. Validate the whole utterance or stop for clarification.
    if (!resolved.condition && !departurePreference(input)) {
      const direct=directDeparture(input,before.starts.length);
      if (direct) {
        const change=resolveStart(resolveIntake(input,before,direct.candidate),before);
        if (!change) return local;
        if (direct.explicit) {
          resolved.departure=change.index+1;
          const state=structuredClone(before);
          state.starts[change.index]=change.minute;
          return describe(state,places);
        }
      }
    }
  }
  const scope=!trip.intake?.budgetPaused && !input.times.length && before.pendingBudget && !before.pendingBudget.daily &&
    !ambiguousPayer(input) && !budgetFrame(input);
  if (scope && collectiveAllocation(input)) return local;
  if (input.budget || (!hours && !scope) || !ai || !await ai.available() || !ai.intake || !isCurrent()) return local;
  const requestId=crypto.randomUUID();
  const response=await ai.options({task:'intake',agent:{tripId:trip.id,requestId,turnId:requestId,level:'simple'},
    userMessage:input.normalized,days:before.starts.length,pendingUnit:scope?before.pendingBudget.unit:null});
  if (!isCurrent()) return;
  const frame=resolveIntake(input,before,response.intent,resolved.condition);
  if (!frame) return local;
  const state=structuredClone(before);
  if (frame.intent==='day_start' && hours) {
    const change=resolveStart(frame,state);
    if (!change) return local;
    resolved.departure=change.index+1;
    state.starts[change.index]=change.minute;
  } else if (frame.intent==='budget_scope' && scope) applyScope(state,frame.scope);
  else return local;
  const preference=departurePreference(input);
  return describe(state,places,(preference?paceNote(preference):'')+'Đề xuất từ AI. Kiểm tra lại trước khi dùng khung chuyến.\n');
}
