import {isDeepStrictEqual as equal} from 'node:util';
import {collectiveSpeaker,dayFrame} from '../../../../../public/intake-frame.js';
import {vietnamese} from '../../../../../public/chat-routing.js';
import {inspect,propose} from '../evidence.mjs';
import {classify} from '../boundary/verify.mjs';

export const boundary=classify({questions:true,help:true,habit:true});
const speaker=who=>['tôi','mình','ta','tớ'].includes(who) || collectiveSpeaker(who);
const helpers=['giúp','giùm','hộ','cho'];
const verbs=['sắp xếp','xếp'];
const address=['nhờ bạn','vui lòng','hãy','xin','nhờ','bạn'];
const reports=['báo','bảo','nói','thông báo','nhắn','cho biết'];
const polar=['phải','đúng','ổn','được'];
const particles=['ạ','nhỉ','à','ư','hả','vậy','chứ'];
const lower=s=>s.toLowerCase();

// Peel a polar frame and sentence-final particles as one unit. It can only
// explain a refusal. A veto inside the proposition still applies.
function mood(quote){
  const marked=['?','？'].includes(quote.at(-1));
  const words=(marked?quote.slice(0,-1).trimEnd():quote).split(' ');
  const last=()=>lower(words.at(-1)??'');
  let question=marked;
  while (particles.includes(last())){
    if (!['ạ','vậy'].includes(last())) question=true;
    words.pop();
  }
  const head=lower(words[0]??'');
  if (last()==='không'){
    words.pop();
    question=true;
    if (['có','liệu'].includes(head)){
      words.shift();
      if (polar.includes(lower(words[0]??''))){
        words.shift();
        if (lower(words[0]??'')==='là') words.shift();
      }
    } else if (polar.includes(last())) words.pop();
    else return {body:quote};
  } else if (question && polar.includes(last())) words.pop();
  return question?{body:words.join(' '),question}:{body:quote};
}

// Consume the complete operator and beneficiary. Never search for a familiar
// pronoun inside an unknown noun phrase or discard unmatched prefix words.
function operator(prefix){
  if (!prefix) return {kind:'direct'};
  const source=lower(prefix);
  const lead=address.find(p=>source.startsWith(p+' '));
  const rest=lead?source.slice(lead.length+1):source;
  const verb=verbs.find(v=>rest===v || rest.startsWith(v+' '));
  if (verb){
    const tail=rest.slice(verb.length).trim();
    if (!tail && lead) return {kind:'request',prefix};
    const [marker,...people]=tail.split(' ');
    if (helpers.includes(marker)){
      const beneficiary=people.join(' ');
      if (speaker(beneficiary)) return {kind:'request',prefix,beneficiary};
      return {kind:'subject'};
    }
  }
  if (reports.some(v=>source.endsWith(' '+v) || source.endsWith(' '+v+' là'))) return {kind:'report'};
}

// Keep the locked parser responsible for day, time, departure, and the full
// preference. Split only on word boundaries, with a bounded operator length.
export function scope(text,state,proposal){
  const source=propose(text);
  if (proposal!==undefined && !equal(proposal,source)) return {reason:'coverage'};
  const original=boundary(text,state,source);
  if (original.point || source.length!==2) return original;
  const command=source.find(c=>c.kind==='departure');
  const note=source.find(c=>c.kind==='preference')?.quote;
  if (!command || !note || vietnamese(text).budget) return original;
  const {body,question}=mood(command.quote);
  const risks=inspect(body,state,propose(body),true).risks;
  if (risks) return {reason:risks[0].kind,risks};
  const side=inspect(note,state,propose(note),true).risks??[];
  // A comparison can narrow the explanation of an existing refusal only.
  // Acceptance still requires the full note proof from the locked validator.
  const tokens=lower(note).split(' ');
  const comparative=tokens.at(-2)==='mọi' && tokens.at(-1)==='khi' &&
    tokens.at(-3)==='hơn' && tokens.indexOf('khi')===tokens.length-1;
  const active=side.filter(r=>!comparative || r.quote!=='khi');
  if (active.length) return {reason:active[0].kind,risks:active};
  const words=body.split(' ');
  let match;
  for (let i=0;i<=Math.min(10,words.length-3);i++){
    const op=operator(words.slice(0,i).join(' '));
    if (!op) continue;
    const embedded=words.slice(i).join(' ');
    // A subject cannot simultaneously belong to a beneficiary and a command.
    const frame=dayFrame(vietnamese(embedded));
    if (frame?.relation!=='exact' || frame.evidence.length!==3 ||
        ![false,true].some(prep=>frame.evidence.map(e=>
          prep && e.role==='time'?'lúc '+e.quote:e.quote).join(' ')===embedded)) continue;
    const inner=source.map(c=>c===command?embedded:c.quote).join(', ');
    const checked=boundary(inner,state,propose(inner));
    if (!checked.point) continue;
    if (match) return {reason:'scope'};
    if (op.kind==='subject' || op.kind==='report') match={reason:op.kind};
    else if (question) match={reason:'question'};
    else match={...checked,command:{quote:command.quote,op,embedded,evidence:checked.command}};
  }
  return match??original;
}
