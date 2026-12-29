import assert from 'node:assert/strict';
import {dayFrame,resolveStart} from '../../../../public/intake-frame.js';
import {vietnamese} from '../../../../public/chat-routing.js';
import {initial} from '../multiturn/score.mjs';
import {extract,inspect as previous} from '../clause-validation/shadow.mjs';
import {inspect,propose} from './evidence.mjs';
import {verify} from './compare.mjs';
import {distinct} from './score.mjs';
import original from './pairs.json' with {type:'json'};
import transfer from './transfer.json' with {type:'json'};
import rows from './witness.json' with {type:'json'};

function measure(pairs,pending){
  const state=initial('b');
  if (pending) state.pendingBudget={amount:930000,unit:'group',daily:true};
  const counts={perSide:0,unknownPositive:0,witnessed:0,contradicted:0};
  for (const [,command,day,minute,soft,hard] of pairs){
    for (const first of [true,false]) for (const note of [soft,hard]){
      const text=(first?[note,command]:[command,note]).join(', ');
      const proposal=propose(text);
      const result=inspect(text,state,proposal,true);
      if (note===soft) counts.perSide++;
      if (result.reason!=='unknown') continue;
      if (note===soft) counts.unknownPositive++;
      if (previous(text,extract(text),state)!=='supported') continue;
      const {evidence}=proposal.find(c=>c.kind==='departure');
      if (![true,false].some(marked=>evidence.map(({role,quote})=>
        marked && role==='time'?'lúc '+quote:quote).join(' ')===command)) continue;
      // Compare labels only after both checks. No dialogue or gate transition.
      const point=resolveStart(dayFrame(vietnamese(command)),state);
      if (note===hard || point.index!==day-1 || point.minute!==minute) counts.contradicted++;
      else counts.witnessed++;
    }
  }
  return counts;
}

const candidate=verify('transfer','witness-code','witness');
assert.equal(rows.length,12);
assert.equal(distinct([...original,...transfer,...rows]),200);
const known=transfer.filter(row=>row.length===6);
const both=pairs=>({fresh:measure(pairs,false),pending:measure(pairs,true)});
console.log(JSON.stringify({candidate,known:both(known),new:both(rows)}));
