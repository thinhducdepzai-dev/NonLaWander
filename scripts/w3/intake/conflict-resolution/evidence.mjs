import {isDeepStrictEqual as equal} from 'node:util';
import {vietnamese} from '../../../../public/chat-routing.js';
import {collectiveSpeaker,dayFrame,departureAction,departureDay,resolveStart} from '../../../../public/intake-frame.js';
import {resolveIntake} from '../../../../public/intake-parser.js';

export function clauses(text){
  return text.split(/[,;]/u).map(s=>s.trim());
}

// Optimistic mock: even a withdrawal is proposed as a preference.
export function propose(text){
  return clauses(text).map(quote=>{
    const input=vietnamese(quote);
    return input.times.length?{kind:'departure',quote,evidence:dayFrame(input)?.evidence??[]}:
      {kind:'preference',quote};
  });
}

const markers={
  cancellation:['hủy','huỷ','rút lại','bỏ yêu cầu'],
  prohibition:['đừng','không','cấm','giữ nguyên'],
  deferral:['hoãn','khoan','chờ','đợi','để sau','chưa','tạm gác'],
  correction:['đổi ý','đổi sang','thay bằng','sửa lại'],
  condition:['nếu','miễn','khi','điều kiện','trừ','tùy','tuỳ'],
  requirement:['cần','bắt buộc','phải','nhất thiết'],
};

// These cues describe a refusal. Absence of a cue never licenses a review.
function conflicts(text){
  const words=' '+text.toLowerCase().replace(/[,;]/gu,' ')+' ';
  return Object.entries(markers).flatMap(([kind,terms])=>
    terms.filter(term=>words.includes(' '+term+' ')).map(quote=>({kind,quote})));
}

const attitudes=['thích','chuộng','khoái','mê','ưu tiên','thường','hay','quen','có xu hướng','có thói quen'];
const activities=['đi','đi chơi','dậy','ngủ','ra ngoài','bắt đầu','khởi hành','lên đường','xuất phát'];
const degrees=['rất','khá','hơi'];
const pace=['sớm','muộn','trễ','từ sớm','thong thả','chậm rãi'];
const owners=['mình','tôi','tớ','ta'];
function speaker(value){
  return owners.includes(value) || collectiveSpeaker(value);
}

function preference(quote){
  const words=quote.toLowerCase().split(' ');
  const n=words.length;
  // Bounded, contiguous spans; no substring search past an unknown word.
  if (n<4 || n>18) return;
  const take=(list,start)=>list.filter(v=>words.slice(start,start+v.split(' ').length).join(' ')===v)
    .map(v=>start+v.split(' ').length);
  const degree=i=>degrees.includes(words[i])?i+1:i;
  for(let a=1;a<=Math.min(n-3,4);a++){
    if (!speaker(words.slice(0,a).join(' '))) continue;
    for (const b of take(attitudes,degree(a))){
      for(let c=b+1;c<=Math.min(n-1,b+5);c++){
        const action=words.slice(b,c).join(' ');
        if (!activities.includes(action) && !departureAction(action)) continue;
        const end=words.slice(degree(c)).join(' ');
        if (pace.includes(end)) return {speaker:words.slice(0,a).join(' '),stance:words.slice(a,b).join(' '),
          activity:action,pace:words.slice(c).join(' ')};
      }
    }
  }
}

function covers(quote,evidence,byRole){
  if (!byRole && evidence.map(e=>e.role).join('/')!=='day/start/time') return false;
  // Recompose in source order, including the optional clock preposition.
  return [false,true].some(marked=>evidence.map(({role,quote})=>
    marked && role==='time'?'lúc '+quote:quote).join(' ')===quote);
}

function anchor({quote,evidence},state,byRole){
  const input=vietnamese(quote);
  const source=dayFrame(input);
  if (source?.relation!=='exact' || !equal(source.evidence,evidence) || evidence.length!==3) return;
  const {day,start,time}=Object.fromEntries(evidence.map(e=>[e.role,e.quote]));
  if (!day || !start || !time || !departureAction(start)) return;
  if (!covers(quote,evidence,byRole)) return;
  const index=departureDay(day,state.starts.length);
  const checked=resolveIntake(input,state,{intent:'day_start',dayIndex:String(index),evidence});
  const local=resolveStart(source,state);
  if (local && local.index===index-1 && equal(local,resolveStart(checked,state)))
    return {day:index,minute:local.minute};
}

export function inspect(text,state,proposal,byRole){
  const risks=conflicts(text);
  if (risks.length) return {reason:risks[0].kind,risks};
  const parts=clauses(text);
  if (parts.length!==2 || !parts.every(Boolean) || !equal(proposal,propose(text))) return {reason:'coverage'};
  const note=proposal.find(c=>c.kind==='preference')?.quote;
  const command=proposal.find(c=>c.kind==='departure');
  if (!note || !command) return {reason:'scope'};
  const roles=preference(note);
  if (!roles) return {reason:'unknown'};
  const point=anchor(command,state,byRole);
  if (!point) return {reason:'command'};
  return {point,note,roles,command};
}
