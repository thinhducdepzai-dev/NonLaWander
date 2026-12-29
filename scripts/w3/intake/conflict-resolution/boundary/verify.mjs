import {isDeepStrictEqual as equal} from 'node:util';
import {vietnamese} from '../../../../../public/chat-routing.js';
import {collectiveSpeaker,dayFrame,departureAction,departureDay,resolveStart} from '../../../../../public/intake-frame.js';
import {resolveIntake} from '../../../../../public/intake-parser.js';
import {inspect,propose} from '../evidence.mjs';
import {verify} from '../whole-turn/verify.mjs';

export const whole=verify({speech:true,rhythm:true});
const verbs=['xếp','sắp xếp'];
const polite=['hãy','xin','vui lòng','nhờ bạn'];
const people=['tôi','mình','tớ','ta'];
const stances=['thích','khoái','chuộng','mê','ưu tiên','hay','thường','quen','có thói quen','có xu hướng'];
const actions=['đi','đi chơi','dậy','ngủ','ra ngoài'];
const pace=['sớm','muộn','trễ','chậm'];
const lower=s=>s.toLowerCase();
const speaker=s=>people.includes(lower(s)) || collectiveSpeaker(lower(s));

// A pronoun must belong to the beneficiary phrase, not to a different traveller.
function request(quote){
  const source=lower(quote);
  const head=polite.find(p=>source.startsWith(p+' '));
  const start=head?head.length+1:0;
  const verb=verbs.find(v=>source.startsWith(v+' ',start));
  if (verb){
    const end=start+verb.length;
    const rest=quote.slice(end+1).split(' ');
    if (['giúp','giùm','hộ'].includes(lower(rest[0]))){
      for (let i=4;i>=1;i--){
        const beneficiary=rest.slice(1,i+1).join(' ');
        if (i+1>=rest.length || !speaker(beneficiary)) continue;
        const prefix=quote.slice(0,end+1)+rest.slice(0,i+1).join(' ');
        return {prefix,beneficiary,body:rest.slice(i+1).join(' ')};
      }
    }
    if (head) return {prefix:quote.slice(0,end),body:quote.slice(end+1)};
  }
  return {body:quote};
}

// Resolve only the exact proposition. Reported speech and extra vetoes cannot be skipped.
function anchor(body,state){
  const input=vietnamese(body);
  const frame=dayFrame(input);
  if (frame?.relation!=='exact' || frame.evidence.length!==3) return;
  const {evidence}=frame;
  const roles=Object.fromEntries(evidence.map(e=>[e.role,e.quote]));
  if (!roles.day || !roles.time || !roles.start || !departureAction(roles.start)) return;
  if (![false,true].some(prep=>evidence.map(e=>prep && e.role==='time'?'lúc '+e.quote:e.quote).join(' ')===body))
    return;
  const day=departureDay(roles.day,state.starts.length);
  const local=resolveStart(frame,state);
  const checked=resolveIntake(input,state,{intent:'day_start',dayIndex:String(day),evidence});
  if (local && local.index===day-1 && equal(local,resolveStart(checked,state)))
    return {point:{day,minute:local.minute},evidence};
}

// Only a complete comparison in the note can own the otherwise conditional "khi".
function comparison(note){
  const words=note.split(' ');
  if (words.length>18) return;
  const span=(a,b)=>words.slice(a,b).join(' ');
  if (lower(span(-3))!=='hơn mọi khi' || !pace.includes(lower(span(-4,-3)))) return;
  let roles;
  for (let i=1;i<=4;i++){
    if (!speaker(span(0,i))) continue;
    for (let j=i+1;j<=i+3 && j<words.length-4;j++){
      const stance=span(i,j),activity=span(j,-4);
      if (!stances.includes(lower(stance)) ||
          !(actions.includes(lower(activity)) || departureAction(activity)===activity)) continue;
      if (roles) return;
      roles={speaker:span(0,i),stance,activity,pace:span(-4)};
    }
  }
  return roles;
}

const tags=['phải','đúng','được','ổn'].flatMap(word=>['không','chứ'].map(t=>word+' '+t))
  .concat(['à','ư','hả','nhỉ','chứ']);
function question(quote,state){
  const marked=['?','？'].includes(quote.at(-1));
  const words=(marked?quote.slice(0,-1).trimEnd():quote).split(' ');
  if (lower(words.at(-1))==='ạ') words.pop();
  const source=lower(words.join(' '));
  const tag=tags.find(t=>source.endsWith(' '+t));
  const frame=['có phải','có'].find(p=>source.startsWith(p+' ') && source.endsWith(' không'));
  if (!tag && !frame && !marked) return;
  const left=frame?frame.split(' ').length:0;
  const right=tag?tag.split(' ').length:Number(Boolean(frame));
  const proposition=words.slice(left,words.length-right).join(' ');
  if (proposition && anchor(request(proposition).body,state))
    return {reason:'question',quote,proposition};
}

export function classify({questions=false,help=false,habit=false}={}){
  return (text,state,proposal)=>{
    const original=whole(text,state,proposal);
    if (!equal(proposal,propose(text)) || proposal.length!==2) return original;
    const command=proposal.find(p=>p.kind==='departure');
    const note=proposal.find(p=>p.kind==='preference')?.quote;
    if (!command || !note) return original;
    const roles=habit && comparison(note);
    const side=inspect(note,state,propose(note),true);
    const {risks}=side;
    const comparative=roles && equal(risks,[{kind:'condition',quote:'khi'}]);
    if (questions){
      const refusal=question(command.quote,state);
      if (refusal) return risks && !comparative?{...side,note,question:refusal}:refusal;
    }
    if (original.point) return original;
    if (comparative){
      const veto=inspect(command.quote,state,[command],true);
      if (veto.risks) return {...veto,roles,note};
    }
    const op=request(command.quote);
    if (op.beneficiary && !help) return original;
    if (!comparative && !op.beneficiary) return original;
    if (original.risks && !(comparative && equal(original.risks,risks))) return original;
    const source=vietnamese(text);
    if (source.budget || source.times.length!==1 || source.times[0].kind!=='start' ||
        /[?!？。.+−–—-]/u.test(text)) return original;
    const proof=anchor(op.body,state);
    if (!proof) return original;
    const evidence={quote:command.quote,...op,evidence:proof.evidence};
    if (comparative) return {point:proof.point,command:evidence,note,roles};
    const embedded=proposal.map(p=>p===command?op.body:p.quote).join(', ');
    const verified=whole(embedded,state,propose(embedded));
    if (!equal(verified.point,proof.point) || verified.note!==note) return original;
    return {...verified,command:evidence};
  };
}
