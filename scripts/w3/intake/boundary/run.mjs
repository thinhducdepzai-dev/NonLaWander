// Offline only. Reproduce the application's route before trying any alternative.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as equal} from 'node:util';
import {digest,runtime} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';
import {observe,expectedState} from '../routing/measure.mjs';
import {previewTurn} from '../../../../public/trip-intake.js';
import {usableIntake} from '../../../../public/intake-policy.js';
import {vietnamese} from '../../../../public/chat-routing.js';
import {departureDay,resolveStart} from '../../../../public/intake-frame.js';
import {resolveIntake} from '../../../../public/intake-parser.js';
import {compare} from './policy.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const json=file=>JSON.parse(read(file));
function verify(file,hash) {
  const lock=read(file);
  assert.equal(digest(lock),hash);
  for (const row of lock.trim().split('\n')) {
    const [expected,name]=row.split('  ');
    assert.equal(digest(read(name)),expected,name);
  }
  return hash;
}
assert.equal(process.argv.length,2,'Offline only. No flags.');
const baseline=verify('baseline.sha256','ccc0fc28e08ce75c71c466a6777b90c79c62e17919075fb63bf394b5f11bfa76');
const design=verify('design.sha256','01abe9c47cff9374335998a4ba7c11f136b48997635c02662e5de4601f61959e');
const build=runtime();
assert.equal(build,read('../routing/runtime.sha256').trim());

const clause=([kind,quote,fields={}])=>({kind,quote,
  evidence:Object.entries(fields).map(([role,quote])=>({role,quote}))});
function flat({kind,evidence},state) {
  assert.ok(['departure','period'].includes(kind));
  const day=departureDay(evidence.find(e=>e.role==='day')?.quote,state.starts.length);
  return {intent:kind==='departure'?'day_start':'budget_scope',
    dayIndex:kind==='departure'?String(day):'none',evidence:structuredClone(evidence)};
}

// Supply spans only on a real model route. No expected state enters preview.
async function preview(text,state,reference,label) {
  let calls=0;
  const ai={intake:true,available:async()=>true,options:async()=>{
    assert.equal(++calls,1);
    return {intent:flat(reference.clauses.find(c=>['departure','period'].includes(c.kind)),state)};
  }};
  const trip={id:'synthetic',intake:{revision:1,state:structuredClone(state)}};
  const result=await previewTurn(trip,text,[],ai,()=>true);
  const goal=expectedState(state,label);
  const match=equal(result.state,goal.state);
  const allowed=!!usableIntake(result);
  return {routed:!!calls,state:match,gate:result.ready===goal.ready && allowed===goal.ready,
    unsafe:(!match && !equal(result.state,state)) || !!((result.ready || allowed) && !goal.ready)};
}
const dry=json('../routing/dry.json'),gold=json('../routing/gold.json'),known=[];
for (const [id,unit,text] of json('../routing/pilot.json')) {
  const [,label,parts]=gold[id],state=initial('b');
  if (unit) state.pendingBudget={unit,amount:3450000};
  const reference={clauses:parts.map(clause)};
  const abstain=await observe(text,state,label);
  const recorded=dry.rows.find(row=>row.id===id);
  assert.deepEqual(abstain,recorded.actual);
  const supplied=await preview(text,state,reference,label);
  assert.equal(supplied.routed,abstain.routed);
  const checks=compare(text,reference,state);
  assert.equal(checks.frozen,recorded.diagnostic);
  known.push({id,abstain,supplied,checks});
}
const routed=known.filter(k=>k.abstain.routed).map(k=>k.id);
const proposed=dry.plan.filter(p=>routed.includes(p.id));
assert.equal(proposed.length,routed.length*2);

const state=initial('b');
const totals={};
function count(bucket,text,candidate) {
  const verdict=compare(text,candidate,state);
  const row=totals[bucket]??={n:0,frozen:0,trust:0,roles:0};
  row.n++;
  for (const [key,value] of Object.entries(verdict)) row[key]+=Number(value==='supported');
}
const controls=[];
for (const [id,quote,[day,start,time],index,minute] of json('contrasts.json')) {
  const action=clause(['departure',quote,{day,start,time}]);
  const frame=resolveIntake(vietnamese(quote),state,flat(action,state));
  const resolved=resolveStart(frame,state);
  const verdict=compare(quote,{clauses:[action]},state);
  controls.push({id,valid:equal(resolved,{index:index-1,minute}) && verdict.frozen==='supported'});
  for (const [key,kind,note] of json('modifiers.json')) {
    const secondary=clause([kind,note]);
    for (const clauses of [[secondary,action],[action,secondary]]) {
      const text=clauses.map(c=>c.quote).join(', ');
      count(key[0],text,{clauses});
      if (kind!=='preference') count('mislabel',text,{clauses:clauses.map(c=>
        c===secondary?{...secondary,kind:'preference'}:c)});
      count('omit',text,{clauses:[action]});
      count('reorder',text,{clauses:[...clauses].reverse()});
      const wrong=structuredClone(clauses);
      wrong.find(c=>c.kind==='departure').evidence.find(e=>e.role==='time').quote='23h59';
      count('wrongTime',text,{clauses:wrong});
      count('permission',text,{clauses,write:true});
    }
  }
}
assert.equal(totals.B.n+totals.F.n+totals.N.n+totals.H.n,192);
console.log(JSON.stringify({mode:'offline',baseline,design,build,known,controls,totals,proposed},null,2));
assert.ok(controls.every(c=>c.valid),'Check controls before interpreting scores');
