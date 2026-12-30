import {vietnamese} from '../../../../../public/chat-routing.js';
import {collectiveSpeaker,dayFrame,resolveStart} from '../../../../../public/intake-frame.js';
import {assess as prior} from '../action/intent.mjs';

const speaker=words=>['mình','tớ','tôi','ta'].includes(words.join(' ')) || collectiveSpeaker(words.join(' '));
const helpers=['hộ','giúp','giùm'];
const verbs=['bỏ','gỡ','rút','hủy','huỷ'];
const refs=['này','kia','đó','ấy','trên','đấy','vừa nêu','vừa nhắc','vừa nói','vừa gửi','vừa rồi','lúc nãy','hồi nãy'];
function take(words,choices){
  for (const phrase of choices){
    const tokens=phrase.split(' ');
    if (tokens.every((w,i)=>w===words[i])){
      words.splice(0,tokens.length);
      return phrase;
    }
  }
}

// Distinguish ending the request from prohibiting an edit. Verify the speaker,
// request predicate, addressee, edit, object, beneficiary and ending in order.
function stop(words){
  const at=words.findIndex(w=>w==='không' || w==='thôi');
  if (at<1 || !speaker(words.splice(0,at))) return;
  const negative=words.shift()==='không';
  if (negative) take(words,['còn']);
  if (!take(words,['nhờ','đề nghị','yêu cầu'])) return;
  take(words,['bạn']);
  if (!take(words,['thay đổi','điều chỉnh','dời','sửa','đổi','thay','chỉnh'])) return;
  if (!take(words,['giờ khởi hành','giờ đi','giờ'])) return;
  const end=words.pop();
  if (negative?end!=='nữa':!['nữa','rồi'].includes(end)) return;
  if (words.length && !(take(words,helpers) && speaker(words))) return;
  return ['cancel'];
}

function reference(words){
  const at=words.findIndex(w=>verbs.includes(w));
  if (at<0) return;
  const lead=words.splice(0,at);
  const permission=take(lead,['xin cho','cho']);
  if (['xin','muốn'].includes(lead.at(-1))) lead.pop();
  if ((permission || lead.length) && !speaker(lead)) return;
  if (words.shift()==='rút') take(words,['lại']);
  if (take(words,helpers)){
    const end=words.findIndex(w=>['vụ','việc','chuyện','điều','cái'].includes(w));
    if (end<1 || !speaker(words.splice(0,end))) return;
  }
  take(words,['cái']);
  const noun=take(words,['điều kiện','điều','chuyện','việc','vụ','ý']);
  if (!noun || !take(words,refs)) return;
  take(words,['đi']);
  if (words.length && !(take(words,helpers) && speaker(words))) return;
  return noun==='điều kiện'?['condition']:['cancel','condition'];
}

function exactClock(text,state){
  const frame=dayFrame(vietnamese(text));
  if (frame?.relation!=='exact' || frame.evidence.length!==3 ||
      !['start','time','day'].every(key=>frame.evidence.some(e=>e.role===key))) return false;
  return !!resolveStart(frame,state) && [false,true].some(prep=>frame.evidence.map(e=>
    prep && e.role==='time'?'lúc '+e.quote:e.quote).join(' ')===text);
}

export function assess(text,state){
  const base=prior(text,state);
  // Never broaden a stored filter, even after an unsuccessful lookup.
  if (!base.reason || base.reason==='context' || base.retention==='turn' ||
      base.scope || base.query || base.actions) return base;
  const input=vietnamese(text);
  if (input.budget || input.normalized.length>600 || input.times.length>1) return base;
  const parts=input.normalized.toLowerCase().replace(/[.!]$/u,'').split(/[,;]/u).map(s=>s.trim());
  if (parts.length>2 || parts.some(s=>!s)) return base;
  for (const [i,part] of parts.entries()){
    const words=part.split(' ');
    if (!words.every(w=>/^\p{L}+$/u.test(w))) continue;
    if (['ạ','nhé','nha','đâu'].includes(words.at(-1))) words.pop();
    const actions=stop([...words]) ?? reference(words);
    if (!actions) continue;
    if (parts.length===2 && (actions.length!==1 || actions[0]!=='cancel' ||
        !exactClock(parts[1-i],state))) continue;
    return {...base,revisit:actions};
  }
  return base;
}
