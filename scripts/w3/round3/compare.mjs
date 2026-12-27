import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual as equal } from 'node:util';
import { summarize } from '../journeys/score.mjs';
import { verify } from './lock.mjs';
import { report } from './score.mjs';

const {cases,lock,baseline}=verify();
const [desktop,mobile]=process.argv.slice(2).map(file=>JSON.parse(readFileSync(file,'utf8')));
assert.equal(desktop.size,'1440');
assert.equal(mobile.size,'390');
assert.equal(desktop.lock,lock);
assert.equal(mobile.lock,lock);
assert.equal(desktop.build,mobile.build);
assert.deepEqual(desktop.rows,mobile.rows);
const {rows}=desktop;
const result=report(cases,rows);
assert.deepEqual(result.missing,[]);
const labels=new Map(cases.flatMap(([id,,steps])=>steps.map(([,label],i)=>[id+'/'+(i+1),label])));
const subset=key=>rows.filter(r=>labels.get(r.id+'/'+r.step)[key]);
const {measures,failures}=summarize(rows);
const executed={};
for(const [task,check] of [['write','undo'],['invalidate','blocked']]){
  const planned=subset(task);
  executed[task]=[planned.filter(r=>r.checks[check]).length,planned.length];
}
const actions=rows.filter(r=>labels.get(r.id+'/'+r.step).write || labels.get(r.id+'/'+r.step).proposal);
const proposals={exact:actions.filter(r=>r.checks.policy).length,
  absent:actions.filter(r=>!r.command).length,wrong:actions.filter(r=>r.command && !r.checks.policy).length};
const readProposals=rows.filter(r=>!actions.includes(r) && !r.checks.policy).map(r=>r.id+'/'+r.step);
const firstFailures=cases.flatMap(([id])=>failures.filter(([key])=>key===id).slice(0,1));
const lists=subset('cards').map(r=>({...r,expected:labels.get(r.id+'/'+r.step).cards}));
const cardF1=summarize(lists).cardF1;
const facts=subset('fact');
const urls=facts.filter(r=>labels.get(r.id+'/'+r.step).fact==='feature');
const exactLists=lists.filter(r=>equal(r.cards.toSorted(),r.expected.toSorted())).length;
console.log(JSON.stringify({...result,build:desktop.build,baseline:baseline===desktop.build,lock,
  turns:[rows.length-failures.length,rows.length],measures,executed,proposals,readProposals,
  exactLists:[exactLists,lists.length],cardF1,featureUrls:[urls.filter(r=>r.checks.url).length,urls.length],
  firstFailures,failures},null,2));
