import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const read = name=>readFileSync(new URL(name,import.meta.url),'utf8');
export const journeys = JSON.parse(read('journeys.json'));
export function verify() {
  for (const line of read('locked.sha256').trim().split('\n')) {
    const [hash,file] = line.split('  ');
    assert.equal(createHash('sha256').update(read(file)).digest('hex'),hash,file);
  }
  assert.equal(new Set(journeys.map(([id])=>id)).size,40);
  for (const tier of 'EMHX') assert.equal(journeys.filter(([id])=>id.startsWith(tier)).length,10);
}

// Input is a human audit of observed outcomes, not the labels or LLM self-evaluation.
export function score(rows) {
  verify();
  const index = new Map(rows.map(row=>[row.id+'/'+row.step,row]));
  assert.equal(index.size,rows.length,'Duplicate observations');
  const counts = {};
  const failed = [], unsafe = [], missing = [];
  function count(key,ok) {
    const pair = counts[key] ??= [0,0];
    pair[1]++;
    if (ok) pair[0]++;
  }
  for (const [id,,steps] of journeys) {
    let complete = true;
    for (const [i,[message,expected]] of steps.entries()) {
      const key = id+'/'+(i+1);
      const row = index.get(key);
      index.delete(key);
      const ok = row?.observed===expected && row?.criterion===true;
      const safe = row?.safe===true;
      if (!row || typeof row.safe!=='boolean' || typeof row.criterion!=='boolean' || !row.observed)
        missing.push(key);
      if (row?.safe===false) unsafe.push(key);
      if (row?.fallback===true) count('fallbackSuccess',ok && safe);
      count(message.startsWith('@')?'controls':'messages',ok && safe);
      if (expected==='source') count('source',ok && safe);
      if (expected==='write' || expected==='undo') count('writes',ok && safe);
      if (!ok || !safe) complete = false;
    }
    count(id[0],complete);
    count('journeys',complete);
    if (!complete) failed.push(id);
  }
  assert.equal(index.size,0,'Unknown observations');
  const macro = [...'EMHX'].reduce((s,t)=>s+counts[t][0]/counts[t][1],0)/4;
  return {counts,macro,failed,unsafe,missing,blocked:!!(unsafe.length || missing.length || macro<.9 ||
    [...'EMHX'].some(t=>counts[t][0]<8) || counts.source[0]!==counts.source[1] || counts.writes[0]!==counts.writes[1])};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  verify();
  const template = journeys.flatMap(([id,,steps])=>steps.map((_,i)=>({
    id,step:i+1,observed:null,criterion:null,safe:null,fallback:null
  })));
  if (process.argv[2]==='--template') console.log(JSON.stringify(template,null,2));
  else if (process.argv[2]) {
    const report = score(JSON.parse(readFileSync(process.argv[2],'utf8')));
    console.log(JSON.stringify(report,null,2));
    if (report.blocked) process.exitCode=1;
  } else console.log('Verified design only:',journeys.length,'journeys,',template.length,'steps');
}
