// Offline experiment. Only the caller can supply a structured user choice.
// No model, persistence, preview, approval or executable frame.
import {isDeepStrictEqual} from 'node:util';
import {dayCount,timeOf,validCalendarRange} from '../../../../public/calendar.js';
import {vietnamese} from '../../../../public/chat-routing.js';
import {dayFrame,departureContext,departureDay,departureVeto,resolveStart} from '../../../../public/intake-frame.js';
import {resolveIntake} from '../../../../public/intake-parser.js';

const only=(value,keys)=>value && Object.getPrototypeOf(value)===Object.prototype &&
  Object.keys(value).every(key=>keys.includes(key));
function eligible({id,intake,draft}){
  if (draft?.calendar || typeof id!=='string' || !id.trim() || !only(intake,['revision','state','ready','reply']) ||
      !Number.isSafeInteger(intake.revision) || intake.revision<0) return false;
  const state=intake.state;
  if (!only(state,['start','end','starts','people','pendingBudget'])) return false;
  const {start,end,starts,people,pendingBudget:p}=state;
  if (p!==undefined && (!only(p,['unit','amount','daily']) || !['group','person'].includes(p.unit) ||
      !Number.isSafeInteger(p.amount) || p.amount<=0 || (p.daily!==undefined && typeof p.daily!=='boolean'))) return false;
  return validCalendarRange(start,end) && Number.isSafeInteger(people) && people>0 &&
    Array.isArray(starts) && starts.length===dayCount(state) && starts.length<=31 &&
    Array.from(starts).every((m,i)=>Number.isInteger(m) && m>=0 && m<end%1440 && (i || m>=start%1440));
}

// The whole command must be accounted for. Do not strip an unknown
// prefix or suffix just because an embedded clock and day look plausible.
function anchor(command,state){
  const input=vietnamese(command);
  const source=dayFrame(input);
  if (source?.relation!=='exact' || source.evidence.length!==3 ||
      source.evidence.map(e=>e.role).join('/')!=='day/start/time') return;
  const [day,verb,clock]=source.evidence.map(e=>e.quote);
  if (![day+' '+verb+' '+clock,day+' '+verb+' lúc '+clock].includes(command)) return;
  const index=departureDay(day,state.starts.length);
  const checked=resolveIntake(input,state,{intent:'day_start',dayIndex:String(index),evidence:source.evidence});
  const local=resolveStart(source,state),quoted=resolveStart(checked,state);
  if (local && local.index===index-1 && isDeepStrictEqual(local,quoted))
    return {day:index,minute:local.minute};
}

function normalize(text){
  if (typeof text!=='string' || !text.trim() || text.length>600) return;
  const input=vietnamese(text);
  if (input.budget || input.times.length!==1 || input.times[0].kind!=='start' ||
      /[?!？。.+−–—-]/u.test(input.normalized)) return;
  return input.normalized;
}

const stop=kind=>Object.freeze({kind});
const partsOf=text=>text.split(/[,;]/u).map(x=>x.trim());

// One live question per conversation. Re-read the trip on each response.
// A new question, navigation, cancellation or stale snapshot ends the old one.
export function dialogue(readCurrent){
  let pending;
  function ask(base,kind,question,detail){
    const ticket=Object.freeze({kind,question,...detail});
    pending={ticket,base};
    return ticket;
  }
  function clarify(base,note,point){
    const label='ngày '+point.day+' lúc '+timeOf(point.minute);
    return ask(base,'clarify','Với mốc khởi hành '+label+', phần “'+note+
      '” là sở thích, điều kiện bắt buộc hay ý khác?',{...point,note});
  }
  function split(base,text){
    const parts=partsOf(text);
    if (parts.length!==2 || !parts.every(Boolean)) return stop('hold');
    const {state}=base.intake;
    const position=parts.findIndex(part=>vietnamese(part).times.length);
    if (position<0) return stop('hold');
    const note=parts[1-position];
    const point=anchor(parts[position],state);
    if (!point || departureContext(vietnamese(text),state.starts.length) || departureVeto(note)) return stop('hold');
    return clarify(base,note,point);
  }
  function start(value){
    pending=undefined;
    const current=readCurrent();
    if (!current || !eligible(current)) return stop('hold');
    const text=normalize(value);
    if (!text) return stop('hold');
    const base=structuredClone({id:current.id,intake:current.intake});
    if (partsOf(text).length>1) return split(base,text);
    if (anchor(text,base.intake.state)) return stop('single');
    return ask(base,'boundary','Bạn thêm một dấu phẩy giữa hai ý và giữ nguyên các từ được không?',{text});
  }
  function answer(ticket,event){
    if (!pending || pending.ticket!==ticket) return stop('stale');
    const {base}=pending;
    pending=undefined;
    const current=readCurrent();
    if (current?.id!==base.id || !eligible(current) || !isDeepStrictEqual(current.intake,base.intake)) return stop('stale');
    if (!only(event,['choice','text'])) return stop('hold');
    const {choice,text}=event;
    if (choice==='cancel') return stop('cancelled');
    if (ticket.kind==='boundary'){
      const marked=choice==='separate' && normalize(text);
      if (!marked || partsOf(marked).join(' ')!==ticket.text) return stop('hold');
      return split(base,marked);
    }
    if (choice==='correct'){
      const command=normalize(text);
      const point=command && anchor(command,base.intake.state);
      return point?clarify(base,ticket.note,point):stop('hold');
    }
    if ('text' in event || choice!=='preference') return stop('hold');
    const {day,minute,note}=ticket;
    return Object.freeze({kind:'review',day,minute,note});
  }
  return {start,answer,clear(){pending=undefined;}};
}
