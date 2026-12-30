import {vietnamese} from '../../../../../public/chat-routing.js';
import {collectiveSpeaker} from '../../../../../public/intake-frame.js';
import {assess as direct} from '../selection/intent.mjs';

const speaker=words=>['mình','tớ','tôi','ta'].includes(words.join(' ')) || collectiveSpeaker(words.join(' '));
const verbs=new Set(['bỏ','rút','hủy','huỷ','gỡ']);
const helpers=new Set(['giúp','hộ','giùm']);
const request=['nhờ','yêu cầu','đề nghị'];
const objects=['yêu cầu','đề nghị','lời nhờ'];
const edits=['thay đổi','đổi','sửa','dời','thay'];
const times=['giờ khởi hành','giờ đi','giờ'];
const refs=['đấy','này','ấy','kia','đó','trên','vừa nhắc','vừa nêu','vừa gửi','vừa nói','vừa rồi'];

function take(words,phrases){
  for (const phrase of phrases){
    const tokens=phrase.split(' ');
    if (!tokens.every((t,i)=>words[i]===t)) continue;
    words.splice(0,tokens.length);
    return true;
  }
  return false;
}

// Negative scope must end at the act of asking. Negating the edit itself
// or quoting a different speaker is not permission to dismiss anything.
function negatedRequest(words){
  const at=words.indexOf('không');
  if (at<1 || !speaker(words.splice(0,at))) return false;
  words.shift();
  take(words,['còn']);
  return take(words,request) && take(words,edits) && take(words,times) &&
    take(words,['nữa']) && !words.length;
}

function object(words){
  take(words,['thôi']);
  take(words,['xin']);
  const permission=take(words,['cho']);
  const at=words.findIndex(w=>verbs.has(w));
  if (at<0) return;
  const subject=words.splice(0,at);
  if (subject.at(-1)==='xin') subject.pop();
  if ((permission || subject.length) && !speaker(subject)) return;
  const verb=words.shift();
  if (verb==='rút') take(words,['lại']);
  if (helpers.has(words[0])){
    words.shift();
    const end=words.findIndex(w=>['cái','điều','yêu','lời','đề'].includes(w));
    if (end<1 || !speaker(words.splice(0,end))) return;
  }
  const classifier=take(words,['cái']);
  const condition=take(words,['điều kiện']);
  const current=!condition && take(words,objects);
  if (!classifier && !condition && !current) return;
  if (!take(words,refs)) return;
  take(words,['đi']);
  if (helpers.has(words[0])){
    if (!speaker(words.slice(1))) return;
  } else if (words.length) return;
  return condition?['condition']:current?['cancel']:['cancel','condition'];
}

// No invented topic or day. Only a complete, unscoped control can open
// the action question. Existing grounded withdrawals keep their filters.
export function assess(text,state){
  const base=direct(text,state);
  if (!base.reason || base.reason==='context' || base.scope || base.retention==='turn') return base;
  const input=vietnamese(text);
  if (input.budget || input.times.length || input.normalized.length>600) return base;
  const source=input.normalized.toLowerCase().replace(/[.!]$/u,'');
  const words=source.split(' ');
  if (!words.every(w=>/^\p{L}+$/u.test(w))) return base;
  if (['ạ','nhé','nha'].includes(words.at(-1))) words.pop();
  if (words.at(-1)==='với') words.pop();
  const actions=negatedRequest([...words])?['cancel']:object(words);
  if (!actions) return base;
  if (base.query && !Object.keys(base.query).length) return base;
  return {reason:'action',actions};
}
