import {vietnamese} from '../../../../../public/chat-routing.js';
import {collectiveSpeaker,dayFrame,resolveStart} from '../../../../../public/intake-frame.js';
import {assess as carry} from '../carry/policy.mjs';

// A control utterance has to consume every word. In particular, finding
// a verb inside quoted speech, a veto or a question grants no authority.
const speaker=s=>['tôi','tớ','mình','ta'].includes(s) || collectiveSpeaker(s);
const verbs=['rút lại','rút','hủy','huỷ','gỡ','bỏ'];
const references=['vừa nêu','vừa rồi','vừa gửi','vừa nói','này','đó','trên','cũ'];
const requests=['yêu cầu','đề nghị','lời nhờ'];
const edits=['thay đổi','thay','sửa','đổi','dời'];
function take(words,choices){
  for (const phrase of choices){
    const parts=phrase.split(' ');
    if (parts.every((w,i)=>words[i]===w)){
      words.splice(0,parts.length);
      return phrase;
    }
  }
}

function object(clause){
  const words=clause.split(' ');
  const index=words.findIndex(w=>verbs.includes(w));
  if (index<0) return;
  const subject=words.splice(0,index);
  if (subject.at(-1)==='xin') subject.pop();
  if (subject.length && !speaker(subject.join(' '))) return;
  take(words,verbs);
  if (take(words,['giúp','hộ','giùm'])){
    const end=words.findIndex(w=>['yêu','đề','lời','điều'].includes(w));
    if (end<1 || !speaker(words.splice(0,end).join(' '))) return;
  }
  if (['ạ','nhé','nha'].includes(words.at(-1))) words.pop();
  if (take(words,['điều kiện'])){
    if (!words.length || references.includes(words.join(' '))) return {kind:'withdraw'};
    if (simpleTopic(words)) return {kind:'withdraw',topic:words.join(' ')};
    return;
  }
  if (!take(words,requests)) return;
  const edit=take(words,edits);
  if (edit && !take(words,['giờ khởi hành','giờ đi','giờ'])) return;
  const reference=take(words,references);
  if (!words.length && (edit || reference) && !['trên','cũ','đó'].includes(reference))
    return {kind:'cancel'};
}

function simpleTopic(words){
  return words.length>0 && words.length<=10 && words.every(w=>/^\p{L}+$/u.test(w) &&
    !['và','hoặc','nhưng','nếu','khi','thì','trừ','đừng','phải','không','khoan','chưa','vẫn',
      'cấm','giữ','miễn','cần','chờ','tùy','hay',...verbs].includes(w));
}

// No prefix or tail may disappear when extracting the referenced departure.
function anchor(clause,state){
  const frame=dayFrame(vietnamese(clause));
  if (frame?.relation!=='exact' || frame.evidence.length!==3 ||
      !['day','time','start'].every(role=>frame.evidence.some(e=>e.role===role))) return;
  const full=[false,true].some(prep=>frame.evidence.map(e=>
    prep && e.role==='time'?'lúc '+e.quote:e.quote).join(' ')===clause);
  if (!full) return;
  const point=resolveStart(frame,state);
  if (point) return {day:point.index+1,minute:point.minute};
}

// Keep the frozen validator as the only source of points. Control metadata
// is derived locally from the original words, never from a model proposal.
export function assess(text,state){
  const base=carry(text,state);
  if (base.reason==='context' || !base.reason) return base;
  const input=vietnamese(text);
  if (input.budget || input.times.length>1 || input.normalized.length>600) return base;
  const source=input.normalized.toLowerCase().replace(/[.!]$/u,'');
  const parts=source.split(/[,;]/u).map(s=>s.trim());
  if (parts.length>2 || parts.some(s=>!s)) return base;
  if (base.reason==='condition' && parts.length===1){
    const terms=source.split(' nếu ');
    if (terms.length===2 && simpleTopic(terms[1].split(' '))){
      const point=anchor(terms[0],state);
      if (point) return {...base,scope:{...point,topic:terms[1]}};
    }
  }
  for (const [i,clause] of parts.entries()){
    const control=object(clause);
    if (!control) continue;
    const point=parts.length===2?anchor(parts[1-i],state):undefined;
    if (parts.length===2 && !point) return base;
    if (control.kind==='cancel') return {reason:'cancellation',retention:'turn'};
    const query={...point};
    if (control.topic) query.topic=control.topic;
    return {reason:'withdrawal',query};
  }
  return base;
}
