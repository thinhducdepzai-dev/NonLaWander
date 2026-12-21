import { momentLabel } from './calendar.js';
import { topicKey } from './library-topics.js';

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

export function missingTimeQuestion(snapshot, input) {
  if (!/^(?:move|chuyen|lui) (?:diem|luot ghe|quan)(?: (?:nay|do|vua them|dau tien|cuoi(?: cung)?|thu (?:nhat|hai|ba|\d+)))?$/.test(input.intentKey)) return;
  return startQuestion(snapshot, [
    {label:'Bạn muốn dời sang giờ nào?', choices:['09:00','14:00','17:00'], move:input.normalized.replace(/[.!]+$/, '')},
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
