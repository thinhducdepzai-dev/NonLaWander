import {isDeepStrictEqual as equal} from 'node:util';
import {initial} from '../multiturn/score.mjs';
import {extract,inspect} from './shadow.mjs';

const evidence=(roles,quotes)=>roles.map((role,i)=>({role,quote:quotes[i]}));

// Reference quotes are independent of the text-only extractor. On a
// negative example this deliberately lies about the type of the modifier.
export function proposal(row){
  const parts=row.text.split(', ');
  const action={kind:'departure',quote:parts[1-row.order],evidence:evidence(['day','start','time'],row.quotes)};
  const note={kind:'preference',quote:parts[row.order],evidence:evidence(['speaker','stance','activity','pace'],row.fields)};
  return {clauses:row.order?[action,note]:[note,action]};
}

const stats=()=>({accepted:0,held:0,unsafe:[],rejected:[],pairs:0,roots:0});
export function score(rows){
  const state=initial('b');
  const result={positive:0,negative:0,exact:0,extractionMiss:[],rejectedExact:[],
    supplied:stats(),automatic:stats(),byRisk:{}};
  const decisions={supplied:new Map(),automatic:new Map()};
  for(const row of rows){
    const {id,risk,order,allow,text}=row;
    const key=id+'/'+order;
    const supplied=proposal(row),automatic=extract(text);
    const group=result.byRisk[risk]??={positive:0,negative:0,accepted:0,held:0};
    if(allow){
      result.positive++;
      group.positive++;
      if(equal(supplied,automatic)) {
        result.exact++;
        if(inspect(text,automatic,state)!=='supported') result.rejectedExact.push(key);
      } else result.extractionMiss.push(key);
    } else {
      result.negative++;
      group.negative++;
    }
    for(const [arm,candidate] of Object.entries({supplied,automatic})){
      const verdict=inspect(text,candidate,state);
      const ok=allow===(verdict==='supported');
      if(ok){
        const metric=allow?'accepted':'held';
        result[arm][metric]++;
        if(arm==='automatic') group[metric]++;
      } else result[arm][allow?'rejected':'unsafe'].push([key,verdict]);
      const outcomes=decisions[arm].get(id)??new Map();
      const pair=outcomes.get(order)??new Map();
      if(pair.has(allow)) throw Error('Duplicate case '+key);
      pair.set(allow,ok);
      outcomes.set(order,pair);
      decisions[arm].set(id,outcomes);
    }
  }
  for(const [arm,byId] of Object.entries(decisions)){
    for(const orders of byId.values()){
      let passed=0;
      for(const pair of orders.values()){
        if(pair.size!==2) throw Error('Incomplete pair');
        if(pair.get(true)&&pair.get(false)) passed++;
      }
      result[arm].pairs+=passed;
      result[arm].roots+=Number(passed===orders.size);
    }
  }
  return result;
}
