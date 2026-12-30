// In the browser harness the import map binds session to this journal.
// Only controls rendered for the current ticket may submit a target.
import {session} from '../recovery/session.mjs';

export function controller(storage,locks,validate){
  const lab=session(storage,locks,validate);
  const issued=new WeakMap();
  async function issue(pending){
    const ticket=await pending;
    const options=ticket.candidates??ticket.holds??[];
    issued.set(ticket,new Map(options.map(h=>[h,structuredClone(h)])));
    return ticket;
  }
  function choose(ticket,type,target){
    if (type==='withdraw'){
      const saved=issued.get(ticket)?.get(target);
      if (!saved || JSON.stringify(target)!==JSON.stringify(saved))
        return Promise.resolve({phase:'stale'});
    }
    return issue(lab.choose(ticket,type,target));
  }
  return {select:lab.select,read:()=>issue(lab.read()),send:(...args)=>issue(lab.send(...args)),choose};
}
