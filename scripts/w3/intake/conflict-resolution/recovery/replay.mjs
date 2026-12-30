// Post-measurement diagnostic only. Replay the new validator on the recovery
// journal, including a reload before every answer. No independent samples.
import assert from 'node:assert/strict';
import {initial} from '../../multiturn/score.mjs';
import {usableIntake} from '../../../../../public/intake-policy.js';
import {advance,replay} from './dialogue.mjs';
import {scope} from './scope.mjs';
import cases from './cases.json' with {type:'json'};
import rows from './transfer.json' with {type:'json'};
import results from './results.json' with {type:'json'};

const both=[true,false];
function run(pending){
  const counts={review:0,stopped:0,afterWithdrawal:0};
  for (const [,command,day,minute,note,side,other] of rows){
    for (const positive of both) for (const reverse of both){
      const state={...initial('b'),budget:cases.price};
      if (pending) state.pendingBudget=cases.pending;
      let intake={state:structuredClone(state),ready:true,revision:1};
      function act(type,fields={}){
        const next=advance(intake,{type,...fields});
        if (!next) return;
        intake=JSON.parse(JSON.stringify(next));
        assert.deepEqual(intake.state,state);
        assert.equal(usableIntake(intake),undefined);
        return replay(intake);
      }
      function send(text){
        act('start',{text});
        const {point,note,reason}=scope(text,intake.state);
        return act('checked',{result:point?{...point,note}:{reason}});
      }
      const parts=[!positive && side==='command'?other:command,!positive && side==='note'?other:note];
      const q=send((reverse?parts.toReversed():parts).join(', '));
      const answer=act('preference');
      if (answer){
        assert.ok(positive);
        assert.equal(answer.phase,'review');
        assert.deepEqual(answer.point,{day,minute,note});
        assert.equal(act('preference'),undefined);
        counts.review++;
        act('cancel');
      } else {
        assert.equal(q.point,undefined);
        if (!positive) counts.stopped++;
        if (q.holds.length){
          assert.equal(send(cases.fresh).phase,'blocked');
          for (const target of q.holds) act('withdraw',{target});
          counts.afterWithdrawal++;
        }
      }
      assert.equal(send(cases.fresh).phase,'clarify');
      assert.deepEqual(act('preference').point,cases.expected);
    }
  }
  assert.equal(counts.review,rows.length*2-results.local.fr);
  assert.equal(counts.stopped,rows.length*2);
  return counts;
}
const counts=run(false);
assert.deepEqual(run(true),counts);
console.log(JSON.stringify(counts));
