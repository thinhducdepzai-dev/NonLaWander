// Separate offline entry point. No connection to a provider or trip store.
// Collect only anonymous text in memory. Print counts without utterances.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { check } from '../../budget.mjs';
import { cases, observe } from './evaluate.mjs';
import { topicKey } from '../../../../public/library-topics.js';

const tasks=[
  ['hours',[2,'10:20','exact']],['fund','trip'],
  ['hours',[4,'09:45','minimum']],['fund','day'],
  ['hours',[3,'11:15','exact']],['fund','clarify'],
  ['hours','clarify'],['hours',[1,'09:25','approximate']],
];
export function readerReport(samples) {
  check(Array.isArray(samples) && samples.length===5,'Five independent sets required');
  const prior=new Set(cases.map(([, ,text])=>topicKey(text)));
  const rows=[];
  for (const set of samples) {
    check(Array.isArray(set) && set.length===tasks.length,'Incomplete response set');
    tasks.forEach(([kind,label],i)=>{
      const text=set[i];
      check(typeof text==='string' && text.length<=400 && topicKey(text) &&
        !prior.has(topicKey(text)),'Missing or repeated utterance');
      prior.add(topicKey(text));
      rows.push(observe([i,kind,text],label));
    });
  }
  return {passed:rows.filter(r=>r.pass).length,total:rows.length,unexpected:rows.filter(r=>r.unexpected).length,
    passedByTask:tasks.map((_,i)=>rows.filter(r=>r.id===i && r.pass).length)};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  try {
    check(process.argv.length===2,'No flags');
    console.log(JSON.stringify(readerReport(JSON.parse(readFileSync(0,'utf8')))));
  } catch {
    console.error('Invalid anonymized input. No results released.');
    process.exitCode=1;
  }
}
