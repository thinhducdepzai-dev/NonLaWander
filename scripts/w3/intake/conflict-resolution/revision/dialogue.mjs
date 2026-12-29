import {isDeepStrictEqual as equal} from 'node:util';
import {timeOf} from '../../../../../public/calendar.js';
import {vietnamese} from '../../../../../public/chat-routing.js';
import {simulation} from '../dialogue.mjs';
import {clauses,inspect,propose} from '../evidence.mjs';

const stale=Object.freeze({kind:'stale'});
const preference={choice:'preference'};
const normalize=s=>typeof s==='string' && s.length<=600 && vietnamese(s).normalized;
const original=(text,state,proposal)=>inspect(text,state,proposal,true);
const restate=reason=>Object.freeze({kind:'restate',reason,
  question:'Bạn nêu lại ý định khởi hành cho ai, ngày nào và còn điều kiện gì nhé?'});

// A synchronous shared store. A navigation event must call clear before leaving.
export function coordinator(check=original){
  const trips=new Map();
  function gate(trip){
    return !trips.has(trip?.id) && simulation().gate(trip);
  }
  function connect(read){
    let ticket;
    function clear(){
      ticket=undefined;
    }
    function ask(log,record,turn){
      ticket={log,revision:log.revision,snapshot:structuredClone(record),turn:Object.freeze(turn)};
      return ticket.turn;
    }
    function stop(log,reason){
      log.blocked??=reason;
      return restate(log.blocked);
    }
    function clarify(log,record){
      const {point,note,reason}=record.result;
      if (!point) return stop(log,reason);
      const label='ngày '+point.day+' lúc '+timeOf(point.minute);
      return ask(log,record,{kind:'clarify',...point,note,
        question:'Với giờ khởi hành '+label+', “'+note+'” là sở thích hay điều kiện bắt buộc?'});
    }
    function start(value,proposal){
      clear();
      const base=structuredClone(read());
      if (typeof base?.id!=='string' || !base.id.trim()) return restate('context');
      const log=trips.get(base.id)??{revision:0,history:[]};
      trips.set(base.id,log);
      const record={revision:++log.revision,base,value,proposal:structuredClone(proposal)};
      log.history.push(record);

      // Reuse the locked context guard, including its pending-money validation.
      const text=normalize(value);
      const guard=simulation({byRole:true}).connect(()=>base).start(value,proposal);
      if (guard.reason==='context') return stop(log,'context');
      if (!text) return stop(log,'unknown');
      if (proposal===undefined) record.proposal=propose(text);
      record.result=check(text,base.intake.state,record.proposal);
      if (record.result.risks?.some(r=>r.kind==='condition')) record.result.reason='condition';
      if (record.result.reason==='coverage' && clauses(text).length===1 && !vietnamese(text).times.length)
        record.result.reason='unknown';
      if (log.blocked) return restate(log.blocked);
      if (log.boundary){
        if (!equal(log.boundary.base,base)) return stop(log,'context');
        if (!record.result.point) return stop(log,record.result.reason);
        return ask(log,record,{kind:'prior',question:'Bạn thêm dấu phẩy tách hai ý của tin trước, giữ nguyên các từ nhé?'});
      }
      if (clauses(text).length===1 && record.result.reason==='coverage' &&
          equal(record.proposal,propose(text)) && vietnamese(text).times.length===1){
        log.boundary=record;
        return ask(log,record,{kind:'boundary',question:'Bạn thêm dấu phẩy tách hai ý, giữ nguyên các từ nhé?'});
      }
      return clarify(log,record);
    }
    function answer(turn,event){
      if (!ticket || ticket.turn!==turn) return stale;
      const {log,revision,snapshot}=ticket;
      clear();
      const record=log.history.at(-1);
      if (revision!==log.revision || !equal(record,snapshot) || !equal(read(),record.base)) return stale;
      ++log.revision;
      (record.answers??=[]).push(structuredClone(event));
      if (turn.kind==='clarify' && equal(event,preference)){
        const {point,note}=record.result;
        return Object.freeze({kind:'review',...point,note});
      }
      if (log.boundary && event?.choice==='separate' && equal(event,{choice:'separate',text:event.text})){
        const marked=normalize(event.text);
        const prior=log.boundary;
        if (!marked || clauses(marked).length!==2 || clauses(marked).join(' ')!==normalize(prior.value))
          return stop(log,'coverage');
        prior.separated=check(marked,prior.base.intake.state,propose(marked));
        if (!prior.separated.point) return stop(log,prior.separated.reason);
        delete log.boundary;
        if (prior===record) record.result=prior.separated;
        return clarify(log,record);
      }
      const reasons=new Map([['cancel','cancellation'],['condition','condition'],['pause','deferral'],['correct','correction']]);
      return stop(log,reasons.get(event?.choice)??'unknown');
    }
    return {start,answer,clear};
  }
  return {connect,gate,trace:id=>structuredClone(trips.get(id))};
}
