import {vietnamese} from '../../../../../public/chat-routing.js';
import {collectiveSpeaker} from '../../../../../public/intake-frame.js';
import {assess as previous} from '../cancellation/intent.mjs';

const speaker=words=>['mình','tôi','tớ','ta'].includes(words.join(' ')) || collectiveSpeaker(words.join(' '));
const verbs=new Set(['bỏ','hủy','huỷ','rút','gỡ','thôi']);
const helpers=new Set(['hộ','giúp','giùm']);
const demonstratives=new Set(['đó','ấy','này','kia','trên','cũ']);
const mentions=new Set(['nhắc','nói','gửi','nêu','rồi']);
const objects=new Set(['yêu cầu','đề nghị','lời nhờ','điều kiện']);

function changed(words){
  if (words.at(-1)==='rồi') words.pop();
  return words.splice(-2).join(' ')==='đổi ý' && speaker(words);
}

// Permission must be from the speaker's perspective. A reporting source,
// negation or unknown modal cannot be discarded as introductory material.
function lead(words){
  if (!words.length) return true;
  if (words[0]==='xin' && words[1]==='cho') words.shift();
  const permission=words[0]==='cho';
  if (permission) words.shift();
  if (words.at(-1)==='phép' && words.at(-2)==='xin') words.pop();
  if (words.at(-1)==='xin') words.pop();
  return (!permission && !words.length) || speaker(words) || (!permission && changed(words));
}

function reference(words){
  if (['ạ','nhé','nha'].includes(words.at(-1))) words.pop();
  const helper=words.findIndex(w=>helpers.has(w));
  if (helper>=0 && !speaker(words.splice(helper).slice(1))) return false;
  if (words.at(-1)==='đi') words.pop();
  return words.length===1 && demonstratives.has(words[0]) ||
    words.length===2 && words[0]==='vừa' && mentions.has(words[1]);
}

// Normalize only the control frame. The old validator must still prove
// the entire request object and any clock, including the other clause.
function control(clause){
  const words=clause.split(' ');
  const at=words.findIndex(w=>verbs.has(w));
  if (at<0 || !lead(words.splice(0,at))) return;
  const verb=words.shift();
  if (verb==='rút' && words[0]==='lại') words.shift();
  if (helpers.has(words[0])){
    const start=words.findIndex((w,i)=>objects.has(w+' '+words[i+1]));
    if (start<2 || !speaker(words.splice(0,start).slice(1))) return;
  }
  const object=words.splice(0,2).join(' ');
  if (!objects.has(object)) return;
  if (object==='điều kiện'){
    if (verb==='thôi') return;
    // Test only the WHOLE complement for deixis. "xe đi" and "phía kia"
    // are topics. Never turn a failed topic match into an unrestricted list.
    if (reference([...words])) words.length=0;
  }
  return ['rút',object,...words].join(' ');
}

export function assess(text,state){
  const base=previous(text,state);
  if (!base.reason || base.reason==='context' || base.scope) return base;
  const input=vietnamese(text);
  if (input.budget || input.times.length>1 || input.normalized.length>600) return base;
  const parts=input.normalized.toLowerCase().replace(/[.!]$/u,'').split(/[,;]/u).map(s=>s.trim());
  if (parts.length>3 || parts.some(s=>!s)) return base;
  // A change of mind qualifies the following control, never the opposite.
  const preface=parts.findIndex(s=>changed(s.split(' ')));
  if (preface>=0 && !control(parts[preface+1]??'')) return base;
  const clauses=preface<0?parts:parts.toSpliced(preface,1);
  if (clauses.length>2) return base;
  for (const [index,clause] of clauses.entries()){
    const normalized=control(clause);
    if (!normalized) continue;
    const result=previous(clauses.with(index,normalized).join(', '),state);
    if (result.query || (result.reason==='cancellation' && result.retention==='turn')) return result;
  }
  return base;
}
