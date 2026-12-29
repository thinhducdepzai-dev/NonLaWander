import {isDeepStrictEqual as equal} from 'node:util';
import {vietnamese} from '../../../../../public/chat-routing.js';
import {collectiveSpeaker,dayFrame,departureAction,departureDay,resolveStart} from '../../../../../public/intake-frame.js';
import {resolveIntake} from '../../../../../public/intake-parser.js';
import {extract} from '../../clause-validation/shadow.mjs';
import {inspect as baseline,propose} from '../evidence.mjs';

const personal=['tôi','mình','tớ','ta'];
const collective=['bọn','tụi','chúng'].flatMap(prefix=>personal.map(p=>prefix+' '+p));
function speaker(s){
  return personal.includes(s) || collectiveSpeaker(s) || ['gia đình','hội'].some(g=>
    s==='cả '+g || s==='toàn '+g || [...personal,...collective].some(p=>s===g+' '+p));
}

const roles=['speaker','stance','activity','pace'];
const degrees=['hơi','khá','rất'];
const stances=['thích','chuộng','khoái','mê','ưu tiên','thường','hay','quen','có xu hướng','có thói quen',
  'thiên về','thiên về việc','nghiêng về','nghiêng về việc'];
const activities=['đi','đi chơi','dậy','ngủ','ra ngoài','bắt đầu','khởi hành','lên đường','xuất phát'];
const rhythms=['sớm','muộn','trễ','từ sớm','thong thả','chậm rãi','lúc bình minh','lúc sáng tinh mơ'];
const amounts=['một chút','một tí','một xíu','một tẹo','chút xíu'];
const stripStart=(text,words)=>words.includes(text.split(' ')[0])?text.slice(text.indexOf(' ')+1):text;
function relation([who,stance,activity,pace]){
  const rhythm=rhythms.some(r=>r===stripStart(pace,degrees) ||
    amounts.some(m=>r+' '+m===stripStart(pace,degrees)));
  const action=activities.includes(activity) || departureAction(activity)===activity;
  const period=activity==='thong thả' && ['buổi sáng','buổi chiều','buổi tối'].includes(pace) &&
    ['thích','chuộng','khoái','mê','ưu tiên'].includes(stripStart(stance,degrees));
  return speaker(who) && stances.includes(stripStart(stance,degrees)) && (action && rhythm || period);
}

function verifiedNote(note,evidence){
  if (!evidence || evidence.length!==roles.length || !evidence.every((e,i)=>e.role===roles[i])) return;
  const spans=evidence.map(e=>e.quote);
  if (spans.join(' ')===note && relation(spans.map(s=>s.toLowerCase()))) return evidence;
}

function partition(note){
  const words=note.split(' ');
  if (words.length<4 || words.length>18) return;
  let result;
  for(let a=1;a<=Math.min(5,words.length-3);a++)
    for(let b=a+1;b<=Math.min(a+4,words.length-2);b++)
      for(let c=b+1;c<=Math.min(b+5,words.length-1);c++){
        const spans=[words.slice(0,a),words.slice(a,b),words.slice(b,c),words.slice(c)].map(xs=>xs.join(' '));
        if (!relation(spans.map(s=>s.toLowerCase()))) continue;
        if (result) return;
        result=roles.map((role,i)=>({role,quote:spans[i]}));
      }
  return result;
}

function anchor({quote,evidence},state,withSubject){
  const command=vietnamese(quote);
  const frame=dayFrame(command);
  if (frame?.relation!=='exact' || !equal(frame.evidence,evidence) || evidence.length!==3) return;
  if (!['day','start','time'].every(r=>evidence.some(e=>e.role===r))) return;
  let subject;
  const matched=[false,true].some(marked=>{
    const quotes=evidence.map(e=>marked && e.role==='time'?'lúc '+e.quote:e.quote);
    if (quotes.join(' ')===quote) return true;
    if (!withSubject) return false;
    const action=evidence.findIndex(e=>e.role==='start');
    const prefix=quotes.slice(0,action).join(' ')+(action?' ':'');
    const suffix=' '+quotes.slice(action).join(' ');
    if (!quote.startsWith(prefix) || !quote.endsWith(suffix)) return false;
    const original=quote.slice(prefix.length,-suffix.length);
    if (!speaker(original.toLowerCase())) return false;
    subject={role:'speaker',quote:original};
    return true;
  });
  if (!matched) return;
  const day=departureDay(evidence.find(e=>e.role==='day').quote,state.starts.length);
  const checked=resolveIntake(command,state,{intent:'day_start',dayIndex:String(day),evidence});
  const local=resolveStart(frame,state);
  if (local && local.index===day-1 && equal(local,resolveStart(checked,state)))
    return {point:{day,minute:local.minute},subject};
}

export function validator({compose=false,subject=false}={}){
  return (text,state,proposal)=>{
    const prior=baseline(text,state,proposal,true);
    if (!prior.point && !['unknown','command'].includes(prior.reason)) return prior;
    if (!equal(proposal,propose(text))) return {reason:'coverage'};
    const source=vietnamese(text);
    if (source.budget || source.times.length!==1 || source.times[0].kind!=='start' ||
        /[?!？。.+−–—-]/u.test(text)) return {reason:'scope'};
    if (prior.point) return prior;
    const note=proposal.find(c=>c.kind==='preference').quote;
    const command=proposal.find(c=>c.kind==='departure');
    const witness=extract(text)?.clauses.find(c=>c.kind==='preference');
    const spans=verifiedNote(note,witness?.evidence) ?? (compose?partition(note):undefined);
    if (!spans) return prior;
    const verified=anchor(command,state,subject);
    if (!verified) return {reason:'command'};
    return {...verified,note,roles:spans,command};
  };
}
