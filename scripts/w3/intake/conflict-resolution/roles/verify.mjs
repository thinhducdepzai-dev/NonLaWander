import {vietnamese} from '../../../../../public/chat-routing.js';
import {collectiveSpeaker,dayFrame} from '../../../../../public/intake-frame.js';
import {scope} from '../recovery/scope.mjs';
import {inspect,propose} from '../evidence.mjs';

const roles=['act','body','lead','note','tail'];
const speak=s=>['mình','tôi','tớ','ta'].includes(s) || collectiveSpeaker(s);
const join=(...parts)=>parts.filter(Boolean).join(' ');
const oneOf=(s,list)=>list.find(p=>s===p || s.startsWith(p+' '));

function request(lead){
  const address=oneOf(lead,['nhờ bạn','vui lòng','phiền bạn','làm ơn','hãy','xin','nhờ','bạn']);
  const rest=address?lead.slice(address.length).trim():lead;
  const verb=oneOf(rest,['sắp xếp','xếp']);
  if (!verb) return;
  const object=rest.slice(verb.length).trim();
  if (!object) return address?'request':undefined;
  const marker=oneOf(object,['cho','giúp','giùm','hộ']);
  if (!marker || object===marker) return;
  return speak(object.slice(marker.length+1))?'request':'subject';
}

function question(lead,tail){
  // A polarity marker belongs to the question only outside the proposition.
  const marked=['?','？'].includes(tail.at(-1));
  const words=(marked?tail.slice(0,-1):tail).trim().split(' ');
  let particle=false;
  while (['ạ','nhỉ','vậy','thế','à','hả','ư'].includes(words.at(-1))){
    if (!['ạ','vậy','thế'].includes(words.pop())) particle=true;
  }
  const polarity=['không','chứ'].includes(words.at(-1));
  if (polarity) words.pop();
  if (['đúng','phải','được','ổn'].includes(words.at(-1))){
    words.pop();
    if (words.at(-1)==='có') words.pop();
  }
  if (words.join(' ') || !(polarity || marked || particle)) return false;
  if (!lead || request(lead)==='request') return true;
  const head=oneOf(lead,['liệu','có']);
  if (head) return ['','đúng','phải','đúng là','phải là'].includes(lead.slice(head.length).trim());
  const intro=oneOf(lead,['cho','xin','mình','tôi','tớ']);
  if (!intro) return false;
  const parts=lead.split(' ');
  if (parts.at(-1)==='là') parts.pop();
  if (parts.pop()!=='hỏi') return false;
  const who=parts.join(' ');
  return speak(who) || who==='xin' || (intro==='cho' && speak(who.slice(4)));
}

function reported(lead){
  const source=lead.endsWith(' là')?lead.slice(0,-3):lead;
  if (source.startsWith('theo ') && source.split(' ').length>=3) return true;
  return ['nói','báo','nhắn','thông báo','cho biết','bảo','xác nhận'].some(v=>source.endsWith(' '+v));
}

// Require a complete proposition. No cue in the framing can authorize an
// embedded clock on its own. Always revalidate the untouched second clause.
function proposition(body){
  const f=dayFrame(vietnamese(body));
  return f?.relation==='exact' && f.evidence.length===3 && [false,true].some(prep=>
    f.evidence.map(e=>prep && e.role==='time'?'lúc '+e.quote:e.quote).join(' ')===body);
}

function interpret(state,{lead,body,tail,note}){
  if (!proposition(body)) return;
  const proof=scope(body+', '+note,state);
  if (!proof.point || proof.note!==note) return;
  const head=lead.toLowerCase(),end=tail.toLowerCase();
  const risks=inspect(head,state,propose(head),true).risks??[];
  // Only diagnose an explicit prohibition. Never allow an annotation
  // to dismiss a compound or unresolved hold as a simple cancellation.
  if (risks.some(r=>r.kind!=='prohibition' && r.kind!=='requirement')) return;
  if (risks.some(r=>r.kind==='prohibition')) return {act:'veto',reason:'prohibition'};
  if (question(head,end)) return {act:'question',reason:'question'};
  if (!end && reported(head)) return {act:'report',reason:'report'};
  if (risks.length || !['','nhé','ạ','nhé ạ'].includes(end)) return;
  const op=head?request(head):!end && 'direct';
  if (op==='subject') return {act:'request',reason:'subject'};
  if (op) return {act:op,point:proof.point,note};
}

// Use only a closed set of literal fields. Do not trust missing words,
// reassembled quotations in a different order, or model-provided authority.
export function verify(text,state,hint){
  if (typeof text!=='string' || !hint || Object.getPrototypeOf(hint)!==Object.prototype ||
      Object.keys(hint).length!==roles.length ||
      !roles.every(k=>Object.hasOwn(hint,k) && typeof hint[k]==='string' && hint[k]===hint[k].trim())) return;
  const {act,lead,body,tail,note}=hint;
  const command=join(lead,body,tail);
  if (!body || !note || text.length>600 || text.split(', ').length!==2 ||
      ![command+', '+note,note+', '+command].includes(text) || vietnamese(text).budget) return;
  const result=interpret(state,hint);
  if (result?.act===act) return result;
}

// Matched ablation: try bounded splits, without access to labels or mock.
export function search(text,state){
  const parts=text.split(', ');
  if (parts.length!==2 || text.length>600 || vietnamese(text).budget) return;
  const commands=parts.filter(part=>vietnamese(part).times.length);
  if (commands.length!==1) return;
  const words=commands[0].split(' ');
  const note=parts.find(part=>part!==commands[0]);
  if (!note || words.length>36) return;
  let match;
  for (let start=0;start<=Math.min(words.length-3,12);start++){
    for (let end=words.length;end>=Math.max(start+3,words.length-8);end--){
      const hint={lead:words.slice(0,start).join(' '),body:words.slice(start,end).join(' '),
        tail:words.slice(end).join(' '),note};
      const result=interpret(state,hint);
      if (!result) continue;
      if (match) return;
      match=result;
    }
  }
  return match;
}
