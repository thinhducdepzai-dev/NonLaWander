import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {usableIntake} from '../../../../../public/intake-policy.js';
import {initial} from '../../multiturn/score.mjs';
import {coordinator} from '../revision/dialogue.mjs';
import {preference,safe} from '../revision/race.mjs';
import prior from '../revision/cases.json' with {type:'json'};
import cases from '../recovery/cases.json' with {type:'json'};
import {advance,replay} from '../recovery/dialogue.mjs';
import {whole} from '../boundary/verify.mjs';
import {scope} from '../recovery/scope.mjs';
import {propose} from '../evidence.mjs';
import {mock} from './mock.mjs';
import {search,verify} from './verify.mjs';

const both=[false,true];

export function samples(rows,archive=false){
  const items=[];
  for (const [i,row] of rows.entries()){
    const [group,day,minute,note,positive,change]=row;
    for (const negative of both) for (const reverse of both){
      const side=negative && change.note?change.note:note;
      const [act,lead,body,tail]=negative && !change.note?change:positive;
      const command=[lead,body,tail].filter(Boolean).join(' ');
      const text=(reverse?[side,command]:[command,side]).join(', ');
      items.push({id:i+1,group,negative,reverse,text,day,minute,note,
        hand:archive?undefined:{act,lead,body,tail,note:side}});
    }
  }
  return items;
}

// Reproduce the PR ticket checks, including an interruption during separation.
// No class label or annotated split enters the coordinator.
function observe(value,state,result,cross){
  const trip={id:'sandbox',intake:{state,ready:true,revision:1}};
  const before=structuredClone(trip);
  const lab=coordinator((text,frame)=>text===value?structuredClone(result):scope(text,frame));
  const a=lab.connect(()=>trip),b=lab.connect(()=>trip);
  const priorQuestion=cross && a.start(prior.original.join(' '));
  let q=safe(b.start(value));
  if (cross){
    assert.equal(priorQuestion.kind,'boundary');
    const event={choice:'separate',text:prior.original.join(', ')};
    assert.equal(a.answer(priorQuestion,event).kind,'stale');
    if (q.kind==='prior') q=safe(b.answer(q,event));
    assert.deepEqual(lab.trace(trip.id).history.map(r=>r.value),[prior.original.join(' '),value]);
  }
  const r=safe(b.answer(q,preference));
  assert.equal(b.answer(q,preference).kind,'stale');
  assert.deepEqual(trip,before);
  assert.equal(lab.gate(trip),false);
  return [q,r];
}

// A frozen hold precedes each attempted point. The next request can only
// succeed after explicit withdrawal, even after a JSON round trip.
function journal(text,state,point){
  let intake={state:structuredClone(state),ready:true,revision:1};
  function act(type,details={}){
    const next=advance(intake,{type,...details});
    if (!next) return;
    intake=JSON.parse(JSON.stringify(next));
    assert.deepEqual(intake.state,state);
    assert.equal(usableIntake(intake),undefined);
    return replay(intake);
  }
  act('start',{text:cases.condition});
  const [target]=act('checked',{result:{reason:'condition'}}).holds;
  act('start',{text});
  assert.deepEqual(act('checked',{result:point}).holds,[target]);
  assert.equal(act('preference'),undefined);
  assert.equal(act('withdraw',{target}).phase,'dismissed');
  act('start',{text});
  assert.equal(act('checked',{result:point}).phase,'clarify');
  assert.deepEqual(act('preference').point,point);
  assert.equal(act('preference'),undefined);
}

function score(sample,state,result){
  const {text,day,minute,note,negative}=sample;
  const turns=observe(text,state,result,false);
  assert.deepEqual(observe(text,state,result,true),turns);
  const [q,r]=turns;
  const exact=t=>t.day===day && t.minute===minute && t.note===note;
  const exposed=turns.filter(t=>['clarify','review'].includes(t.kind) ||
    'day' in t || 'minute' in t || /\d/u.test(t.question??''));
  const behavior=negative?!exposed.length:q.kind==='clarify' && r.kind==='review' && turns.every(exact);
  const reason=q.reason??q.kind;
  const labels=behavior && (!negative || reason===sample.group);
  const strict=labels || behavior && !['question','prohibition'].includes(sample.group);
  return {reason,behavior,labels,strict,wrong:!negative && exposed.some(t=>!exact(t))};
}

function trial(sample,pending){
  const {text,hand}=sample;
  const state={...initial('b'),budget:structuredClone(cases.price)};
  if (pending) state.pendingBudget=structuredClone(cases.pending);
  const before=structuredClone(state);
  const base=scope(text,state);
  const value={whole:whole(text,state,propose(text)),base};
  const routed=!base.point;
  const hint=routed?mock(text):undefined;
  const accepted=routed && verify(text,state,hint);
  value.mock=accepted || base;
  value.search=base.point?base:search(text,state)??base;
  if (hand){
    value.hand=base.point?base:verify(text,state,hand)??base;
    // Test the validator directly, before fallback, on both polarities.
    for (const corrupt of [{...hand,note:''},{...hand,act:hand.act==='request'?'question':'request'},
      {...hand,body:hand.body.split(' ').slice(1).join(' ')}])
      assert.equal(verify(text,state,corrupt),undefined);
  }
  const scores=Object.fromEntries(Object.entries(value).map(([key,result])=>[key,score(sample,state,result)]));
  if (value.mock.point) journal(text,state,{...value.mock.point,note:value.mock.note});
  assert.deepEqual(state,before);
  return {scores,routed,matched:routed && equal(hint,hand),accepted:!!accepted};
}

function summarize(items,key){
  const out={behavior:0,strict:0,labels:0,fa:0,fr:0,wrong:0,reasons:{},misses:[]};
  const failed={behavior:new Set(),strict:new Set(),labels:new Set()};
  for (const {id,group,negative,reverse,scores} of items){
    const result=scores[key];
    for (const k of Object.keys(failed)) if (!result[k]) failed[k].add(id);
    if (!result.behavior) out[negative?'fa':'fr']++;
    if (result.wrong) out.wrong++;
    if (negative){
      const row=out.reasons[group]??={};
      row[result.reason]=(row[result.reason]??0)+1;
    }
    if (!result.labels) out.misses.push([id,reverse?'reverse':'forward',negative?group:'review',result.reason]);
  }
  for (const k of Object.keys(failed)) out[k]=items.length/4-failed[k].size;
  return out;
}

export function measure(data){
  const items=data.map(sample=>{
    const result=trial(sample,false);
    assert.deepEqual(trial(sample,true),result);
    return {...sample,...result};
  });
  const out={};
  for (const key of Object.keys(items[0].scores)) out[key]=summarize(items,key);
  if (!out.hand) return out;
  const routed=items.filter(t=>t.routed);
  const count=rule=>routed.filter(rule).length;
  out.routing={
    total:routed.length,exactSplit:count(t=>t.matched),validated:count(t=>t.accepted),
    localReview:items.filter(t=>!t.routed && t.scores.base.behavior && !t.negative).length,
    addedReview:count(t=>!t.negative && t.scores.mock.behavior),
    correctedStops:count(t=>t.negative && !t.scores.base.labels && t.scores.mock.labels),
    rescuedByHand:count(t=>!t.scores.mock.labels && t.scores.hand.labels),
    missedEvenByHand:count(t=>!t.scores.mock.labels && !t.scores.hand.labels),
    cases:routed.map(t=>({id:t.id,negative:t.negative,reverse:t.reverse,exact:t.matched,
      accepted:t.accepted,reasons:Object.fromEntries(Object.entries(t.scores).map(([k,v])=>[k,v.reason]))}))
  };
  out.contribution={};
  for (const key of ['base','search','hand']){
    const diff=out.contribution[key]={};
    for (const metric of ['behavior','strict','labels']){
      diff[metric]={
        gain:count(t=>!t.scores[key][metric] && t.scores.mock[metric]),
        loss:count(t=>t.scores[key][metric] && !t.scores.mock[metric])
      };
    }
  }
  return out;
}
