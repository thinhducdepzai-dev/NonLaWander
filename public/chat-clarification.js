import { calendarBudget, calendarLegs, dayStart, momentLabel, orderedEvents, timeOf } from './calendar.js';
import { agentTry } from './agent-schedule.js';
import { executionIssue } from './agent-execution.js';
import { searchLibraryPlaces } from './data.js';
import { topicKey } from './library-topics.js';
import { clockQuote, ordinalMatches, vietnamese } from './chat-routing.js';

// Navigation only returns data. In particular, answering the final question
// is never equivalent to accepting a calendar change.
export function startQuestion(snapshot, steps, pending = null) {
  return { snapshot, steps: steps.slice(0, 3), index: 0, answers: [], pending };
}

export function exploreQuestions(snapshot) {
  return startQuestion(snapshot, [
    { label:'Bạn muốn làm gì vào buổi chiều?', choices:['Xem nghệ thuật','Uống cà phê','Chụp ảnh','Khám phá văn hóa'] },
    { label:'Bạn thích không gian thế nào?', choices:['Trong nhà','Ngoài trời','Yên tĩnh'], optional:true },
  ]);
}

export function walkingQuestion(input, calendar) {
  if (!/\b(?:thay|doi) (?:doan|chang) di bo\b/.test(input.search)) return;
  const hasLeg = calendar.events.some(e=>e.category==='travel') || calendarLegs(calendar.events).length > 0;
  const indoor = /\btrong nha\b/.test(input.search) && !/\b(?:khong|tru|dung)\b/.test(input.search);
  const preference = /(?:ưu tiên|uu tien) ([\p{L} ]{1,60})[.!]?$/iu.exec(input.normalized);
  const goal = 'hoạt động' + (indoor ? ' trong nhà' : '') + (preference ? ', ưu tiên ' + preference[1] : '');
  const note = hasLeg ? '' : 'Nháp chưa có chặng đi bộ để thay. ';
  return note + 'Bạn muốn thay chặng đi bộ nào bằng ' + goal + '?';
}

// Keep the exact activity requested, without turning a walk into a visit.
// The clarification is only valid for the next turn in the same draft.
export function walkingGoal(input) {
  const match = /\b(?:doan|chang) di bo (?:sang|bang) (.+)$/.exec(input.search);
  if (match && !input.times.length && !input.budget && !/\b(?:dung|khong|tru|neu|chua)\b/.test(input.search))
    return match[1];
}

export function gapRequest(input) {
  if (input.times.length || input.budget) return;
  const pair = /^(?:(?:y (?:minh|toi) la|thu|xem truoc) )?(?:them|chen|xep) (.+?) (?:vao )?giua (?:hai|2) (?:quan|diem|luot ghe) (dau|cuoi)(?: tien)?$/.exec(input.search);
  if (pair) return {query:pair[1],end:pair[2]};
}

export function gapPreview({query,end},trip,places) {
  const calendar=trip.draft.calendar;
  const visits=orderedEvents(calendar.events.filter(e=>e.placeId));
  const [left,right]=end==='dau' ? visits.slice(0,2) : visits.slice(-2);
  if (!right || left.end>=right.start || dayStart(left.start)!==dayStart(right.start))
    return 'Cần hai lượt ghé cùng ngày với khoảng trống ở giữa. Bạn muốn thử chặng nào?';
  const anchors='Giữ nguyên ' + left.title + ' và ' + right.title + '. ';
  const candidates=searchLibraryPlaces(query,'',places)
    .filter(p=>!p.unavailable && p.id!==left.placeId && p.id!==right.placeId);
  if (!candidates.length)
    return anchors + 'Chưa tìm được nơi đủ căn cứ cho hoạt động này, nên chưa thể tính hai chặng đi bộ.';
  const catalog=Object.fromEntries(places.map(p=>[p.id,p]));
  const budget=calendarBudget(trip.draft);
  const trial=agentTry({calendar,catalog,candidates,budget,criteria:{exactIds:[]},
    window:{start:left.end,end:right.start},repair:false});
  for (const {result} of trial.valid ?? []) {
    if (executionIssue({...result,budget})) continue;
    const {event,afterLegs}=result;
    const incoming=afterLegs.find(l=>l.from.id===left.id && l.to.id===event.id);
    const outgoing=afterLegs.find(l=>l.from.id===event.id && l.to.id===right.id);
    if (![incoming,outgoing].every(l=>Number.isFinite(l?.minutes) && !l.unknown && !l.explicit)) continue;
    return anchors + 'Đi bộ khoảng ' + incoming.minutes + ' phút đến ' + event.title +
      ', ghé ' + momentLabel(event.start) + '–' + timeOf(event.end) + ', rồi đi bộ khoảng ' +
      outgoing.minutes + ' phút đến ' + right.title + '. ' +
      (result.costs.missingCostCount ? 'Chưa đủ giá để tính tổng. ' : '') + 'Chỉ xem trước, chưa đổi nháp.';
  }
  return anchors + 'Chưa xác nhận được phương án vừa khung giờ, ngân sách và cả hai chặng đi bộ.';
}

// The composer and the step form accept the same exact clock. A question
// or a second instruction must never be consumed as a confirmation.
// Negating approximation is safe only when a separate clause explicitly
// supplies an exact clock. Preserve accents to distinguish đúng from đừng.
function exactClockPrefix(prefix) {
  const parts=prefix.trim().toLowerCase().split(/[,;]/u).map(s=>s.trim());
  const exact=parts.pop();
  if (!['đúng','chính xác','chính xác lúc'].includes(exact)) return false;
  if (!parts.length) return true;
  if (parts.length!==1) return false;
  const correction=topicKey(parts[0]);
  return ['tam','khoang'].some(word=>correction===word+' thi khong' || correction==='khong phai '+word);
}

export function timeReply(form, text) {
  if (!form?.steps[form.index]?.move || /[?？]/u.test(text)) return;
  const input = vietnamese(text);
  const clock = clockQuote(input.normalized);
  if (!clock || input.budget || /:(?!\d{2})|[+\-/]/u.test(input.normalized)) return;
  const [before,after] = input.normalized.split(clock);
  if ((!['','luc','vao','de','de luc','vao luc','sang','cho sang','cho vao','cho luc'].includes(topicKey(before)) && !exactClockPrefix(before)) ||
      !['','nhe','nha','duoc day','la vua','giup minh','giup toi'].includes(topicKey(after))) return;
  // A period attached to a 24-hour clock must agree with it.
  const period = / (sáng|chiều|tối)$/iu.exec(clock)?.[1]?.toLowerCase();
  const raw = vietnamese(clock.split(/ (?:sáng|chiều|tối)$/iu)[0]).times[0];
  if (!raw || period && (raw.minutes<60 || period==='sáng' && raw.minutes>=720 ||
      period==='chiều' && raw.minutes>=1080 || period==='tối' && raw.minutes>=720 && raw.minutes<1080)) return;
  const minute = input.times[0]?.kind==='start' ? input.times[0].minutes :
    period && raw.minutes>=780 ? raw.minutes : undefined;
  if (minute!=null) return advanceQuestion(form,'next',timeOf(minute)).selection;
}

export function missingTimeQuestion(snapshot, input) {
  if (/[?？]/u.test(input.original)) return;
  let request = input.normalized.replace(/[.!]+$/, '').replace(/(?: (?:với|voi|nhé|nhe|nha))+$/iu,'')
    .replace(/ (?:giúp|giup|hộ|ho|giùm|gium) (?:tôi|toi|mình|minh|tớ|to)$/iu, '');
  const lead=topicKey(request).split(' ');
  if (['minh','toi','to'].includes(lead[0]) && ['muon','can'].includes(lead[1]))
    request=request.split(' ').slice(2).join(' ');
  const prefix = topicKey(request).split(' ');
  const changeClock = prefix[0]==='doi' && prefix[1]==='gio';
  const move = changeClock ? 'Dời '+request.split(' ').slice(prefix[2]==='ghe' ? 3 : 2).join(' ') : request;
  const key = topicKey(move);
  const target = key.slice(key.indexOf(' ')+1);
  if (!/^(?:doi|chuyen|lui) /.test(key) || move===request && !/^(?:move|chuyen|lui) /.test(input.intentKey) ||
      !/^(?:diem|luot ghe|quan)(?: (?:nay|do|vua them))?$/.test(target) &&
      (ordinalMatches(target)[0]?.[0]!==target || /^(?:muc|phuong an) /.test(target))) return;
  return startQuestion(snapshot, [
    {label:'Bạn muốn dời sang giờ nào?', choices:['09:00','14:00','17:00'], move},
  ]);
}

export function editQuestion(snapshot, pending, calendar) {
  const destination = pending.op === 'destination';
  const choices = pending.ids.map((id,i) => {
    const visit = calendar.events.find(e=>e.id===id);
    return pending.labels?.[i] ?? (visit && visit.title+' · '+momentLabel(visit.start)) ?? String(i+1);
  });
  return startQuestion(snapshot, [{label: destination ? 'Bạn chọn địa điểm thay thế nào?' : 'Bạn muốn chỉnh lượt ghé nào?', choices}],pending);
}

export function advanceQuestion(form, action, value) {
  const {index, steps, pending} = form;
  const step = steps[index];
  const answers = [...form.answers];
  const answer = action === 'skip' && step.optional ? '' : value.trim();
  answers[index] = answer;
  if (action === 'back') return { form:{...form,answers,index:Math.max(0,index-1)} };
  if (!answer && !step.optional) return { error:'Hãy chọn hoặc nhập câu trả lời.' };
  if (index+1 < steps.length) return { form:{...form,answers,index:index+1} };
  if (step.move) {
    const time = /^([01]?\d|2[0-3])(?::([0-5]\d)|h([0-5]\d)?)$/i.exec(answer);
    if (!time) return {error:'Nhập giờ theo dạng 14:30 hoặc 14h.'};
    return {selection:step.move + ' sang ' + time[1] + 'h' + (time[2] ?? time[3] ?? '00')};
  }
  if (pending) {
    const key = topicKey(answer).replace(/^chon /,'');
    const matches = step.choices.flatMap((label,i) => [topicKey(label),topicKey(label.split(' · ')[0]),String(i+1)].includes(key) ? [i+1] : []);
    if (matches.length !== 1) return { error:'Hãy chọn đúng một mục trong danh sách.' };
    return { selection:'Chọn '+matches[0] };
  }
  return { query:answers[0], preference:answers[1] || '' };
}

export function renderQuestion(root, form, submit) {
  root.hidden = !form;
  if (!form) { root.replaceChildren(); return; }
  const step = form.steps[form.index];
  const label = document.createElement('label');
  label.htmlFor = 'chat-step-answer';
  label.textContent = step.label;
  const field = document.createElement('input');
  field.id = label.htmlFor;
  field.value = form.answers[form.index] ?? '';
  field.placeholder = 'Nhập câu trả lời';
  field.maxLength = 160;
  const choices = document.createElement('div');
  choices.className = 'ai-pills';
  const actions = document.createElement('div');
  actions.className = 'calendar-buttons';
  const button = (title, fn, style='text-button') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = style;
    b.textContent = title;
    b.addEventListener('click',fn);
    return b;
  };
  const select = () => {
    for (const b of choices.children) b.setAttribute('aria-pressed',String(b.textContent === field.value));
  };
  for (const option of step.choices) choices.append(button(option,()=>{ field.value=option; select(); },'ai-pill'));
  field.addEventListener('input',select);
  select();
  const error = document.createElement('p');
  error.className = 'field-error';
  error.setAttribute('role','alert');
  let busy = false;
  async function run(action) {
    if (busy) return;
    const result = advanceQuestion(form,action,field.value);
    if (result.error) { error.textContent=result.error; field.focus(); return; }
    busy = true;
    try { await submit(result); } finally { busy=false; }
  }
  field.addEventListener('keydown', e=>{
    if (e.key==='Enter' && !e.isComposing) { e.preventDefault(); run('next'); }
  });
  if (form.index) actions.append(button('Quay lại',()=>run('back')));
  if (step.optional) actions.append(button('Bỏ qua',()=>run('skip')));
  actions.append(button('Tiếp theo',()=>run('next'),'primary-button'));
  root.replaceChildren(label,choices,field,error,actions);
}
