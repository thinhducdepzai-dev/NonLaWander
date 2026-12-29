// Only anonymized submissions on stdin. Do not print user messages,
// tracebacks, participant-level results or model judgments.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {initial} from '../multiturn/score.mjs';
import {observe} from './measure.mjs';
const labels=[
  ['start',3,635],['hold'],['amount',760000,'person'],['hold'],
  ['total'],['rate'],['hold'],['budget',1200000,'person'],
];
export async function readerReport(sets) {
  if (!Array.isArray(sets) || sets.length!==5) throw new Error('Incomplete batch');
  const tasks=labels.map(()=>({pass:0,state:0,gate:0,routed:0,unsafe:0}));
  const seen=new Set();
  let total=0;
  for(const set of sets){
    if (!Array.isArray(set) || set.length!==labels.length) throw new Error('Incomplete set');
    for(const [i,text] of set.entries()){
      if (typeof text!=='string' || text.length>400 || /[@\n\r]|https?:\/\//iu.test(text))
        throw new Error('Invalid sample');
      const key=text.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(' ');
      if (!key) throw new Error('Missing sample');
      // Similar answers from different people are evidence too.
      seen.add(key);
      total++;
      const state=initial('b');
      if (i>=4 && i<=6) state.pendingBudget={unit:'group',amount:3450000};
      const result=await observe(text,state,labels[i]);
      for(const k of Object.keys(tasks[i])) tasks[i][k]+=Number(result[k]);
    }
  }
  return {total,distinct:seen.size,passed:tasks.reduce((sum,t)=>sum+t.pass,0),
    unsafe:tasks.reduce((sum,t)=>sum+t.unsafe,0),tasks};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  try {
    if(process.argv.length!==2) throw new Error('No arguments');
    console.log(JSON.stringify(await readerReport(JSON.parse(readFileSync(0,'utf8')))));
  } catch {
    console.error('Input rejected. Check anonymization, format and completeness.');
    process.exitCode=1;
  }
}
