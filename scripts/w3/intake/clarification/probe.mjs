// Post-hoc control, not a parser change. Only vary a command after both
// existing resolvers independently agree on the original spans and clock.
import assert from 'node:assert/strict';
import {vietnamese} from '../../../../public/chat-routing.js';
import {dayFrame,departureDay,resolveStart} from '../../../../public/intake-frame.js';
import {resolveIntake} from '../../../../public/intake-parser.js';
import {initial} from '../multiturn/score.mjs';
import {dialogue} from './dialogue.mjs';
import pairs from './transfer.json' with {type:'json'};
import locked from './transfer-results.json' with {type:'json'};

assert.equal(process.argv.length,2);
const state=initial('b');
const agent=dialogue(()=>({id:'offline',intake:{state,revision:1}}));
const counts=()=>({targeted:0,contradicted:0});
const result={original:counts(),reordered:counts(),neutral:counts()};
for (const [,pos,neg,day,minute,command] of pairs){
  const input=vietnamese(command);
  const {evidence}=dayFrame(input);
  const quotes=Object.fromEntries(evidence.map(e=>[e.role,e.quote]));
  const dayIndex=String(departureDay(quotes.day,state.starts.length));
  const checked=resolveIntake(input,state,{intent:'day_start',dayIndex,evidence});
  for (const frame of [dayFrame(input),checked]){
    assert.deepEqual(resolveStart(frame,state),{index:day-1,minute});
  }
  // Only the first control preserves all words, including the time marker.
  const words=evidence.map(e=>e.quote);
  const exact=[words.join(' '),words.map((w,i)=>evidence[i].role==='time'?'lúc '+w:w).join(' ')].includes(command);
  const canonical=[quotes.day,quotes.start,command.includes(' lúc ')?'lúc':'',quotes.time].filter(Boolean).join(' ');
  const versions={original:command,reordered:exact?canonical:command,neutral:canonical};
  for (const [arm,value] of Object.entries(versions)){
    for (const note of [pos,neg]) for (const first of [true,false]){
      const question=agent.start((first?[note,value]:[value,note]).join(', '));
      if (question.kind==='hold') continue;
      const review=agent.answer(question,{choice:'preference'});
      assert.deepEqual(review,{kind:'review',day,minute,note});
      result[arm][note===pos?'targeted':'contradicted']++;
    }
  }
}
for (const key of Object.keys(result.original)) assert.equal(result.original[key],locked.all[key]);
console.log(JSON.stringify(result,null,2));
