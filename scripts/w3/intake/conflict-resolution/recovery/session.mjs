import {createTripStore} from '../../../../../public/trips.js';
import {advance,replay} from './dialogue.mjs';

const stale=Object.freeze({phase:'stale'});
const failed=Object.freeze({phase:'unavailable'});

// Trip names are display metadata, independent of planning evidence.
function context({name,...rest}){
  return rest;
}

// Detect accidental changes to the persisted context or evidence on re-open.
// This checksum is not authentication. No copy of the trip goes in the journal.
async function checksum(trip){
  const copy=structuredClone(context(trip));
  delete copy.intake.dialogue.checksum;
  const bytes=new TextEncoder().encode(JSON.stringify(copy));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

// Only for the isolated research origin. Use the synchronous store inside the
// same Web Lock as createBrowserTripStore. Never wait for a parser in the lock.
export function session(storage,locks,validate){
  const store=createTripStore(storage);
  const tickets=new WeakMap();
  let selected;
  function select(id){
    selected={id};
  }
  function locked(work){
    if (!locks?.request) return Promise.resolve(failed);
    return locks.request('nonla-wander-trip-storage',work).catch(()=>failed);
  }
  async function issue(trip,owner){
    const log=trip.intake.dialogue;
    if (log && log.checksum!==await checksum(trip)) return stale;
    if (owner!==selected) return stale;
    const status=replay(trip.intake);
    if (!status) return failed;
    const ticket=Object.freeze({...status,revision:trip.intake.revision});
    tickets.set(ticket,{owner,snapshot:JSON.stringify(context(trip))});
    return ticket;
  }
  function read(){
    const owner=selected;
    return locked(()=>{
      if (!owner || owner!==selected) return stale;
      const trip=store.get(owner.id);
      if (!trip?.intake || trip.draft.calendar) return stale;
      return issue(trip,owner);
    });
  }
  function change(ticket,action){
    const saved=tickets.get(ticket);
    if (!saved) return Promise.resolve(stale);
    tickets.delete(ticket);
    return locked(async ()=>{
      if (selected!==saved.owner) return stale;
      const trip=store.get(selected.id);
      if (!trip || JSON.stringify(context(trip))!==saved.snapshot) return stale;
      const next=advance(trip.intake,action);
      if (!next) return stale;
      next.dialogue.checksum=await checksum({...trip,intake:next});
      if (selected!==saved.owner) return stale;
      const written=store.saveIntake(trip.id,trip.intake.revision,next);
      return written?issue(written,selected):failed;
    });
  }
  async function send(ticket,text,proposal){
    if (typeof text!=='string' || !text.trim() || text.length>600) return failed;
    const evidence=structuredClone(proposal);
    const processing=await change(ticket,{type:'start',text});
    if (processing.phase!=='processing') return processing;
    const {intake}=JSON.parse(tickets.get(processing).snapshot);
    let result;
    try {
      result=await validate(text,intake.state,evidence);
      if (!result.reason && (intake.pendingDeparture || intake.suspendedDeparture || intake.departurePaused))
        result={reason:'context'};
    } catch {
      result={reason:'unknown'};
    }
    return change(processing,{type:'checked',result});
  }
  function choose(ticket,type,target){
    if (type==='withdraw') return change(ticket,{type,target:structuredClone(target)});
    if (target!==undefined || !['preference','cancel','pause','reject','condition','keep'].includes(type))
      return Promise.resolve(stale);
    return change(ticket,{type});
  }
  return {select,read,send,choose};
}
