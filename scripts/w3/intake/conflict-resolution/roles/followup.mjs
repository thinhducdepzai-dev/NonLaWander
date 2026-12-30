// Exploratory replay after scoring. Feed the observed reason (including
// coordinator precedence) to A. No inferred withdrawal and no new examples.
import assert from 'node:assert/strict';
import {initial} from '../../multiturn/score.mjs';
import {usableIntake} from '../../../../../public/intake-policy.js';
import {advance,replay} from '../recovery/dialogue.mjs';
import cases from '../recovery/cases.json' with {type:'json'};
import {scope} from '../recovery/scope.mjs';
import {samples} from './evaluate.mjs';
import rows from './transfer.json' with {type:'json'};
import report from './results.json' with {type:'json'};

const negatives=samples(rows).filter(s=>s.negative);
const observations=report.current.routing.cases.filter(s=>s.negative);
assert.equal(negatives.length,44);
assert.equal(observations.length,negatives.length);

function run(key,pending){
  const counts={};
  for (const {id,group,reverse,text} of negatives){
    const {reasons}=observations.find(row=>row.id===id && row.reverse===reverse);
    const reason=reasons[key];
    assert.ok(reason && reason!=='clarify' && reason!=='review');
    const state={...initial('b'),budget:cases.price};
    if (pending) state.pendingBudget=cases.pending;
    let intake={revision:1,ready:true,state:structuredClone(state)};
    function act(type,data={}){
      const next=advance(intake,{type,...data});
      if (!next) return;
      intake=JSON.parse(JSON.stringify(next));
      assert.equal(usableIntake(intake),undefined);
      assert.deepEqual(intake.state,state);
      return replay(intake);
    }
    function fresh(){
      act('start',{text:cases.fresh});
      const {point,note}=scope(cases.fresh,intake.state);
      return act('checked',{result:{...point,note}});
    }
    act('start',{text});
    const stopped=act('checked',{result:{reason}});
    assert.equal(act('preference'),undefined);
    const step=fresh();
    const count=counts[group]??={immediate:0,afterWithdrawal:0};
    if (step.phase==='blocked'){
      assert.equal(act('preference'),undefined);
      assert.deepEqual(step.holds,stopped.holds);
      for (const target of step.holds) act('withdraw',{target});
      assert.equal(fresh().phase,'clarify');
      count.afterWithdrawal++;
    } else {
      assert.equal(step.phase,'clarify');
      count.immediate++;
    }
    assert.deepEqual(act('preference').point,cases.expected);
    assert.equal(act('preference'),undefined);
  }
  return counts;
}
const result={};
for (const key of ['base','mock','search','hand']){
  result[key]=run(key,false);
  assert.deepEqual(run(key,true),result[key]);
}
console.log(JSON.stringify(result,null,2));
