import {isDeepStrictEqual as equal} from 'node:util';
import {dayCount,timeOf,validCalendarRange} from '../../../../public/calendar.js';
import {vietnamese} from '../../../../public/chat-routing.js';
import {usableIntake} from '../../../../public/intake-policy.js';
import {clauses,inspect,propose} from './evidence.mjs';

const only=(o,keys)=>o && Object.getPrototypeOf(o)===Object.prototype && Object.keys(o).every(k=>keys.includes(k));
const money=p=>p===undefined || (only(p,['amount','unit','daily']) && ['person','group'].includes(p.unit) &&
  Number.isSafeInteger(p.amount) && p.amount>0 && (p.daily===undefined || typeof p.daily==='boolean'));

function eligible(trip){
  const {id,intake,draft}=trip??{};
  if (typeof id!=='string' || !id.trim() || draft?.calendar ||
      !only(intake,['state','revision','ready','reply']) || !Number.isSafeInteger(intake.revision) ||
      intake.revision<0 || !only(intake.state,['start','end','starts','people','budget','pendingBudget'])) return false;
  const {start,end,starts,people,budget,pendingBudget}=intake.state;
  return validCalendarRange(start,end) && Number.isSafeInteger(people) && people>0 && money(budget) &&
    !budget?.daily && money(pendingBudget) && Array.isArray(starts) && starts.length===dayCount(intake.state) &&
    starts.length<=31 && Array.from(starts).every((m,i)=>Number.isInteger(m) && m>=0 &&
      m<end%1440 && (i || m>=start%1440));
}

const stale=Object.freeze({kind:'stale'});
const restate=reason=>Object.freeze({kind:'restate',reason,
  question:'Bạn nói lại ý định về giờ khởi hành, cho ai, ngày nào và còn điều kiện gì được không?'});
const normalize=value=>typeof value==='string' && value.length<=600 && vietnamese(value).normalized;

// One in-memory coordinator per simulation. All tabs consult this same gate.
// Even review is not consent to use an old ready frame.
export function simulation({byRole=false}={}){
  const ledger=new Map();
  function gate(trip){
    return eligible(trip) && !ledger.has(trip.id) && Boolean(usableIntake(trip.intake));
  }
  function connect(read){
    let ticket;
    function clear(){
      if (ticket) ticket.active=false;
      ticket=undefined;
    }
    function ask(entry,turn){
      ticket={entry,turn:Object.freeze(turn),active:true};
      return ticket.turn;
    }
    function block(entry,reason){
      entry.pending=reason;
      return restate(reason);
    }
    function check(entry,text,proposal){
      const result=inspect(text,entry.base.intake.state,proposal,byRole);
      entry.evidence=result;
      if (!result.point) return block(entry,result.reason);
      const {point,note}=result;
      const label='ngày '+point.day+' lúc '+timeOf(point.minute);
      return ask(entry,{kind:'clarify',...point,note,
        question:'Với giờ khởi hành '+label+', “'+note+'” là sở thích hay điều kiện bắt buộc?'});
    }
    function start(value,proposal){
      clear();
      const trip=read();
      if (!eligible(trip)) return restate('context');
      const prior=ledger.get(trip.id);
      if (prior?.pending) return restate(prior.pending);
      const entry={base:structuredClone(trip),original:value};
      ledger.set(trip.id,entry);
      const text=normalize(value);
      if (!text) return block(entry,'unknown');
      if (clauses(text).length===1){
        entry.pending='boundary';
        return ask(entry,{kind:'boundary',question:'Bạn thêm một dấu phẩy giữa hai ý và giữ nguyên các từ nhé?'});
      }
      return check(entry,text,proposal===undefined?propose(text):proposal);
    }
    function answer(turn,event){
      if (!ticket?.active || ticket.turn!==turn) return stale;
      const {entry}=ticket;
      clear();
      const current=read();
      if (ledger.get(entry.base.id)!==entry || !equal(current,entry.base)) return stale;
      if (!only(event,['choice','text'])) return block(entry,'unknown');
      if (event.choice==='cancel') return block(entry,'cancellation');
      if (turn.kind==='boundary'){
        const marked=event.choice==='separate' && normalize(event.text);
        if (!marked || clauses(marked).join(' ')!==normalize(entry.original)) return block(entry,'coverage');
        delete entry.pending;
        return check(entry,marked,propose(marked));
      }
      if (event.choice!=='preference' || 'text' in event){
        const reason={condition:'condition',pause:'deferral',correct:'correction'}[event.choice];
        return block(entry,typeof reason==='string'?reason:'unknown');
      }
      const {point,note}=entry.evidence;
      return Object.freeze({kind:'review',...point,note});
    }
    return {start,answer,clear};
  }
  return {connect,gate,trace:id=>structuredClone(ledger.get(id))};
}
