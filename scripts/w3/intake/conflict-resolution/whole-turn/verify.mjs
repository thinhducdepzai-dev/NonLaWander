import {isDeepStrictEqual as equal} from 'node:util';
import {vietnamese} from '../../../../../public/chat-routing.js';
import {collectiveSpeaker,dayFrame,departureAction,departureDay,resolveStart} from '../../../../../public/intake-frame.js';
import {resolveIntake} from '../../../../../public/intake-parser.js';
import {propose} from '../evidence.mjs';
import {validator} from '../revision/evidence.mjs';

export const previous=validator({compose:true,subject:true});
const requests=['hãy','xin','vui lòng','nhờ bạn'].flatMap(head=>['xếp','sắp xếp'].map(verb=>head+' '+verb));
const reports=['theo thông báo','nghe nói','theo lịch','được báo','tôi nghe nói','tôi chỉ báo'];
const paceWords=['sớm','muộn','trễ','chậm'];
const periods=['sáng','chiều','tối'];
const habits=['bình thường','mọi khi','thường lệ'];
const owners=['tôi','mình','tớ','ta'];
const stances=['thích','khoái','chuộng','mê','ưu tiên','hay','thường','quen','có thói quen','có xu hướng'];
const actions=['đi','đi chơi','dậy','ngủ','ra ngoài'];

function pace(value){
  for (const word of paceWords){
    if (habits.some(h=>value===word+' hơn '+h)) return 'relative';
    if (periods.some(p=>value===word+' vào buổi '+p)) return 'period';
  }
  if (periods.some(p=>value==='từ '+p+' sớm')) return 'initial';
}

// Partition the entire note, not just a recognizable suffix.
function parse(note){
  const words=note.split(' ');
  if (words.length>18) return;
  const span=(a,b)=>words.slice(a,b).join(' ');
  let result;
  for (let a=1;a<=4;a++){
    const speaker=span(0,a).toLowerCase();
    if (!owners.includes(speaker) && !collectiveSpeaker(speaker)) continue;
    for (let b=a+1;b<=a+3;b++){
      if (!stances.includes(span(a,b).toLowerCase())) continue;
      for (let c=b+1;c<=b+5 && c<words.length;c++){
        const activity=span(b,c).toLowerCase();
        if (!actions.includes(activity) && !departureAction(activity)) continue;
        const relation=pace(span(c).toLowerCase());
        if (!relation) continue;
        if (result) return;
        result={speaker:span(0,a),stance:span(a,b),activity:span(b,c),pace:span(c),relation};
      }
    }
  }
  return result;
}

function locate(body,state){
  const input=vietnamese(body);
  const frame=dayFrame(input);
  if (frame?.relation!=='exact' || frame.evidence.length!==3) return;
  const {evidence}=frame;
  const roles=Object.fromEntries(evidence.map(e=>[e.role,e.quote]));
  if (!roles.day || !roles.time || !roles.start || !departureAction(roles.start)) return;
  if (![false,true].some(prep=>evidence.map(e=>prep && e.role==='time'?'lúc '+e.quote:e.quote).join(' ')===body))
    return;
  const day=departureDay(roles.day,state.starts.length);
  const checked=resolveIntake(input,state,{intent:'day_start',dayIndex:String(day),evidence});
  const local=resolveStart(frame,state);
  if (local && local.index===day-1 && equal(local,resolveStart(checked,state)))
    return {point:{day,minute:local.minute},evidence};
}

export function verify({rhythm=false,speech=false}={}){
  return (text,state,proposal)=>{
    const result=previous(text,state,proposal);
    if (!['unknown','command'].includes(result.reason) || !equal(proposal,propose(text))) return result;
    const command=proposal.find(p=>p.kind==='departure');
    const note=proposal.find(p=>p.kind==='preference').quote;
    const lower=command.quote.toLowerCase();
    if (speech && reports.some(p=>lower.startsWith(p+' '))) return {reason:'report'};
    const prefix=speech && requests.find(p=>lower.startsWith(p+' '));
    const request=prefix?command.quote.slice(0,prefix.length):'';
    const body=request?command.quote.slice(request.length+1):command.quote;
    if (request){
      // Only the verified request operator is outside the embedded proposition.
      const embedded=proposal.map(p=>p===command?body:p.quote).join(', ');
      const checked=previous(embedded,state,propose(embedded));
      if (checked.point) return {...checked,request,original:command.quote};
      if (checked.reason!=='unknown') return checked;
    }
    if (!rhythm) return result;
    const roles=parse(note);
    if (!roles) return result;
    const located=locate(body,state);
    if (!located) return {reason:'command'};
    return {point:located.point,command:{quote:command.quote,request,body,evidence:located.evidence},note,roles};
  };
}
