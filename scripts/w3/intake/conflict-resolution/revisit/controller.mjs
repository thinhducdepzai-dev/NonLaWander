import {session} from '../recovery/session.mjs';
import {inspect} from './review.mjs';

// Wire session to the isolated journal only in the offline harness.
// A caller can never submit a composite withdrawal via ordinary choose().
export function controller(storage,locks,validate){
  const lab=session(storage,locks,validate);
  const issued=new WeakMap();
  let visible;
  async function issue(pending){
    const ticket=await pending;
    issued.set(ticket,JSON.stringify(ticket));
    return ticket;
  }
  const current=ticket=>issued.has(ticket) && issued.get(ticket)===JSON.stringify(ticket);
  const stale=()=>Promise.resolve({phase:'stale'});
  function open(ticket,source,hint){
    if (!current(ticket)) return;
    const view={};
    visible=view;
    return inspect(ticket,source,(saved,record)=>{
      if (visible!==view || !current(saved)) return stale();
      visible=undefined;
      return issue(lab.choose(saved,'withdraw',record));
    },hint);
  }
  function choose(ticket,type,target){
    if (!current(ticket)) return stale();
    if (type==='withdraw' && !ticket.candidates?.includes(target)) return stale();
    visible=undefined;
    return issue(lab.choose(ticket,type,target));
  }
  return {open,choose,select(id){visible=undefined;lab.select(id);},
    read:()=>issue(lab.read()),send(...args){visible=undefined;return issue(lab.send(...args));}};
}
