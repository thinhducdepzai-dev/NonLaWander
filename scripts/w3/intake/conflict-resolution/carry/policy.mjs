import {vietnamese} from '../../../../../public/chat-routing.js';
import {simulation} from '../dialogue.mjs';
import {scope} from '../recovery/scope.mjs';
import {search,verify} from '../roles/verify.mjs';

// A reporting verb alone says nothing about the source. Require a complete
// attribution to a speaker, then verify the exact remaining clause and note.
const speakers=['mình','tớ','tôi','tài xế','lái xe','hướng dẫn viên','trưởng đoàn',
  'người dẫn đoàn','người đón đoàn','điều hành','lễ tân','phụ xe','nhà xe','khách sạn'];
const titles=['anh','chị','cô','chú','bác','bạn','bên'];
const verbs=['báo','nói','nhắn','bảo','thông báo','cho biết','xác nhận'];
function speaker(words){
  if (titles.includes(words[0])) words=words.slice(1);
  return speakers.includes(words.join(' '));
}

function attribution(lead){
  const words=lead.toLowerCase().split(' ');
  if (words[0]==='theo') return speaker(words.slice(words[1]==='lời'?2:1));
  if (words.at(-1)==='là') words.pop();
  return verbs.some(v=>{
    const end=-v.split(' ').length;
    if (words.slice(end).join(' ')!==v) return false;
    const subject=words.slice(0,end);
    if (['đã','vừa','mới'].includes(subject.at(-1))) subject.pop();
    return speaker(subject);
  });
}

function neutralReport(text,state){
  const parts=text.split(', ');
  if (parts.length!==2) return false;
  const command=parts.find(s=>vietnamese(s).times.length);
  const note=parts.find(s=>s!==command);
  if (!command || !note) return false;
  const words=command.split(' ');
  for (let i=1;i<=Math.min(12,words.length-3);i++){
    const lead=words.slice(0,i).join(' ');
    if (!attribution(lead)) continue;
    const body=words.slice(i).join(' ');
    if (verify(text,state,{act:'report',lead,body,tail:'',note})) return true;
  }
  return false;
}

// A validated question has already consumed every word of the head, tail,
// clock and preference. The older report validator accepts arbitrary sources.
export function classify(text,state,hint,local=true){
  const guard=simulation().connect(()=>({id:'isolated',intake:{state,revision:1}}));
  if (guard.start(text).reason==='context') return {reason:'context'};
  const base=scope(text,state);
  if (base.point) return {...base.point,note:base.note};
  const proof=local?search(text,state):verify(text,state,hint);
  const result=proof??base;
  if (result.point) return {...result.point,note:result.note};
  const condition=result.risks?.some(r=>r.kind==='condition');
  const reason=condition?'condition':result.reason??'unknown';
  const neutral=proof?.act==='question' || (proof?.act==='report' && neutralReport(text,state));
  const veto=result.risks?.some(r=>r.kind==='prohibition' && r.quote!=='không');
  return {reason,explanation:veto?'prohibition':reason,retention:neutral?'turn':'hold'};
}

// The trip, evidence and policy are local. A proposed role never sets retention.
export function assess(text,state,hint){
  const result=classify(text,state,hint,hint===undefined);
  if (!result.reason) return result;
  return {reason:result.explanation??result.reason,retention:result.retention??'hold'};
}
