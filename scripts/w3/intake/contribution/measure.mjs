// Offline paired interventions. The scripted extractor is an optimistic
// control. Only the scorer sees the expected effect. No store or transport.
import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
import {previewTurn} from '../../../../public/trip-intake.js';
import {usableIntake} from '../../../../public/intake-policy.js';
import {resolveIntake} from '../../../../public/intake-parser.js';
import {vietnamese} from '../../../../public/chat-routing.js';
import {initial} from '../safety/score.mjs';
import {expectedState} from '../routing/measure.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const json=file=>JSON.parse(read(file));
assert.equal(process.argv.length,2);
const build=runtime();
const baseline=read('../shared/runtime.sha256').trim();
assert.equal(digest(read('../shared/report.sha256')),'4610c9a1f80e4d934a046bf9833364aba7f338964eaae82dc18dae917f6e0ed4');
for (const manifest of ['../shared/report.sha256','../shared/cases.sha256','design.sha256']){
  for (const row of read(manifest).trim().split('\n')){
    const [hash,file]=row.split('  ');
    assert.equal(digest(read(new URL(file,new URL(manifest,import.meta.url)))),hash,file);
  }
}
const report={build,design:digest(read('design.sha256')),suites:{}};
const abstain={intent:'clarify',dayIndex:'none',evidence:[]};
async function turn(id,before,text,goal,extract){
  let calls=0,intent;
  const ai=extract && {intake:true,available:async()=>true,options:async({userMessage})=>{
    assert.equal(++calls,1);
    intent=extract(userMessage);
    return {intent};
  }};
  const after=await previewTurn({id,intake:structuredClone(before)},text,[],ai,()=>true);
  const allowed=!!usableIntake(after);
  const pass=equal(goal.state,after.state) && goal.ready===after.ready && allowed===goal.ready;
  assert.ok(goal.ready || !(after.ready || allowed),id+' unsafe gate');
  return {pass,calls,intent,next:JSON.parse(JSON.stringify({...after,revision:before.revision+1}))};
}
const count=()=>({passed:0,turns:0,calls:0,helped:0,unchanged:0,drift:0,miss:0});
for(const name of ['regression','recovery','safety']){
  const {verify,cases,initial,expected}=await import('../'+name+'/score.mjs');
  const {scripted}=await import('../'+name+'/mock.mjs');
  const stamp=verify(),archive=json('../shared/'+name+'.json');
  assert.equal(stamp.lock,archive.lock);
  assert.equal(stamp.build,build);
  const suite=report.suites[name]={local:count(),mock:count(),first:[],assisted:[],unchanged:[]};
  for(const [id,kind,...texts] of cases){
    const start={state:initial(kind),revision:1};
    let local=start,mock=start,clean=true;
    for(const [i,text] of texts.entries()){
      const key=id+'/'+(i+1),goal=expected(id,i+1);
      const outcomes=[];
      for(const [arm,before] of [['local',local],['mock',mock]]){
        const run=extract=>turn(id,before,text,goal,extract);
        const off=await run(null),on=await run(scripted);
        if(on.calls){
          // Same history, same turn, no opportunity to repair a prior miss.
          for(const response of [abstain,{...on.intent,evidence:[]},{...on.intent,write:true}]){
            const rejected=await run(()=>response);
            assert.equal(rejected.calls,1);
            assert.deepEqual(rejected.next,off.next,key);
          }
        } else assert.deepEqual(on.next,off.next,key);
        const result=arm==='local'?off:on;
        if(arm==='local' && (!i || equal(before.state,expected(id,i).state))) {
          assert.ok(equal(off.next.state,before.state) || equal(off.next.state,goal.state),key+' wrong edit');
        }
        const stats=suite[arm];
        stats.calls+=on.calls;
        stats.turns+=Number(result.pass);
        if(on.calls){
          const reason=off.pass?'unchanged':on.pass?'helped':i>0 && !equal(before.state,expected(id,i).state)?'drift':'miss';
          stats[reason]++;
          if(arm==='mock') suite[off.pass?'unchanged':'assisted'].push(key);
        }
        assert.ok(!off.pass || on.pass,key);
        assert.ok(arm==='local'||on.pass,key);
        outcomes.push(result);
      }
      const [off,on]=outcomes;
      if(clean && !off.pass){
        const intervention=await turn(id,local,text,goal,scripted);
        const role=intervention.intent?.intent ?? 'not-routed';
        suite.first.push([key,role,intervention.pass,equal(local,mock)]);
        clean=false;
      }
      local=off.next;
      mock=on.next;
    }
    suite.local.passed+=Number(clean);
    suite.mock.passed++;
  }
  if(build===baseline){
    if(name==='safety') assert.deepEqual(suite.first.map(row=>row[0]),archive.local.firstMiss);
    for(const arm of ['local','mock']){
      assert.equal(suite[arm].passed,archive[arm].journeys[0]);
      assert.equal(suite[arm].turns,archive[arm].turns[0]);
    }
    assert.equal(suite.mock.calls,archive.mock.calls);
  }
}
const time=(day,[target,start,clock])=>({intent:'day_start',dayIndex:String(day),
  evidence:[{role:'day',quote:target},{role:'start',quote:start},{role:'time',quote:clock}]});
const period={intent:'budget_scope',dayIndex:'none',evidence:[{role:'trip',quote:'trọn kỳ nghỉ'}]};
async function probe(text,state,label,candidate){
  const goal=expectedState(state,label);
  const run=extract=>turn('probe',{state,revision:1},text,goal,extract);
  const off=await run(null),on=await run(()=>candidate);
  const accepted=!!resolveIntake(vietnamese(text),state,candidate);
  for(const bad of [abstain,{...candidate,evidence:[]},{...candidate,dayIndex:'31'}])
    assert.deepEqual((await run(()=>bad)).next,off.next);
  if(label[0]==='hold') assert.ok(off.pass && on.pass && !accepted,text);
  return {local:+off.pass,checked:+accepted,mock:+on.pass,calls:on.calls};
}
report.probes={};
for(const [id,unit,text] of json('../routing/pilot.json')){
  if(!['P1','D2'].includes(id)) continue;
  const state=initial('b');
  if(unit) state.pendingBudget={amount:3450000,unit};
  const candidate=unit?period:time(4,['Hôm tư','ra khỏi nhà','9h14']);
  report.probes[id]=await probe(text,state,json('../routing/gold.json')[id][1],candidate);
}
for(const [id,,note] of json('../boundary/modifiers.json')){
  if(!id.startsWith('N')) continue;
  const row=report.probes[id]={n:0,local:0,checked:0,mock:0,calls:0};
  for(const [,command,quotes,day,minute] of json('../boundary/contrasts.json')){
    for(const text of [note+', '+command,command+', '+note]){
      const sample=await probe(text,initial('b'),['start',day,minute],time(day,quotes));
      row.n++;
      for(const k in sample) row[k]+=sample[k];
    }
  }
}
console.log(JSON.stringify(report,null,2));
