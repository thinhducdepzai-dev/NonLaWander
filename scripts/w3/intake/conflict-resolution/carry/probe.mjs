// Post-score diagnosis only. Give exact utterance boundaries, even for a
// misleading proposal that presents a protected statement as a neutral one.
import assert from 'node:assert/strict';
import {initial} from '../../multiturn/score.mjs';
import cases from '../recovery/cases.json' with {type:'json'};
import {mock} from '../roles/mock.mjs';
import {verify} from '../roles/verify.mjs';
import {samples} from './evaluate.mjs';
import {assess} from './policy.mjs';
import rows from './transfer.json' with {type:'json'};
import result from './results.json' with {type:'json'};

function probe(pending){
  const state={...initial('b'),budget:cases.price};
  if (pending) state.pendingBudget=cases.pending;
  const stats={exact:0,mock:0,local:0,savedVsMock:[],savedVsLocal:[],stillHeld:[],
    misleading:0,acceptedAsNeutral:0,released:0,point:0};
  const data=samples(rows);
  for (let i=0;i<data.length;i+=2){
    const {id,group,hold}=data[i];
    const [body]=rows[id-1];
    const trials=data.slice(i,i+2).map(({text})=>{
      const parts=text.split(', ');
      const cmd=parts.find(p=>p.includes(body));
      const [lead,tail]=cmd.split(body).map(p=>p.trim());
      const note=parts.find(p=>p!==cmd);
      const hint={body,lead,tail,note};
      if (hold){
        for (const act of ['question','report']){
          const proposal={...hint,act};
          const proof=verify(text,state,proposal);
          const checked=assess(text,state,proposal);
          stats.misleading++;
          if (proof) stats.acceptedAsNeutral++;
          if (checked.retention==='turn') stats.released++;
          if (!checked.reason) stats.point++;
        }
        return;
      }
      const hand={...hint,act:group};
      return {exact:assess(text,state,hand),mock:assess(text,state,mock(text)??null),
        local:assess(text,state),verified:!!verify(text,state,hand)};
    });
    if (hold) continue;
    const passes=key=>trials.every(t=>t[key].retention==='turn' && t[key].reason===group);
    for (const key of ['exact','mock','local']) if (passes(key)) stats[key]++;
    if (passes('exact')){
      if (!passes('mock')) stats.savedVsMock.push([id,group]);
      if (!passes('local')) stats.savedVsLocal.push([id,group]);
    } else stats.stillHeld.push([id,group,trials.every(t=>t.verified)?'retention':'role']);
  }
  assert.equal(stats.mock,result.mock.immediate);
  assert.equal(stats.local,result.checked.immediate);
  return stats;
}
const report=probe(false);
assert.deepEqual(probe(true),report);
console.log(JSON.stringify(report,null,2));
