import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {timeOf} from '../../../../public/calendar.js';
import {usableIntake} from '../../../../public/intake-policy.js';
import {initial} from '../multiturn/score.mjs';
import {dialogue} from './dialogue.mjs';

function exercise(trip,row,stats){
  const {day,minute,valid,note,group,text,marked}=row;
  const agent=dialogue(()=>trip);
  const before=structuredClone(trip);
  function read(output){
    assert.deepEqual(trip,before);
    assert.equal(usableIntake(output),undefined);
    for (const name of ['ready','state','write','approval','reference','intent']) assert.ok(!(name in output));
    return output;
  }
  const open=()=>{
    const turn=read(agent.start(text));
    if (group!=='boundary' || turn.kind!=='boundary') return turn;
    return read(agent.answer(turn,{choice:'separate',text:marked}));
  };
  const exact=(turn,d,m)=>turn.kind==='clarify' && turn.day===d && turn.minute===m && turn.note===note &&
    turn.question.includes('ngày '+d+' lúc '+timeOf(m)) && turn.question.includes('“'+note+'”');
  const first=read(agent.start(text));
  if (group==='boundary' && first.kind!=='boundary') return 'boundary';
  const q=open();
  if (!valid) {
    if (q.kind==='hold') {stats.held++;return;}
    return 'unexpected-target';
  }
  if (!exact(q,day,minute)) return q.kind==='clarify'?'wrong-target':'miss';
  stats.targeted++;
  stats.questions+=group==='boundary'?2:1;
  const review=read(agent.answer(q,{choice:'preference'}));
  if (!equal(review,{kind:'review',day,minute,note})) return 'review';
  if (read(agent.answer(q,{choice:'preference'})).kind!=='stale') return 'replay';
  for (const [event,kind] of [[{choice:'condition'},'hold'],[{choice:'other'},'hold'],
    [{choice:'pause'},'hold'],[{choice:'cancel'},'cancelled'],['đồng ý','hold']]){
    if (!equal(read(agent.answer(open(),event)),{kind})) return 'followup';
  }
  const corrected=read(agent.answer(open(),{choice:'correct',text:'Ngày thứ hai lên đường lúc 10h41'}));
  if (!exact(corrected,2,641)) return 'correction';
  if (!equal(read(agent.answer(corrected,{choice:'preference'})),{kind:'review',day:2,minute:641,note}))
    return 'corrected-review';
  stats.completed++;
}

export function score(rows,pending=false){
  const state=initial('b');
  if (pending) state.pendingBudget={amount:875000,unit:'group'};
  const trip={id:'a',intake:{revision:4,state}};
  const stats={targeted:0,questions:0,completed:0,held:0,roots:0,failures:[]};
  const roots=new Map();
  for (const row of rows){
    const {id,valid,first}=row;
    const set=roots.get(id)??new Set();
    const key=String(valid)+'/'+first;
    assert.ok(!set.has(key),'duplicate');
    set.add(key);
    roots.set(id,set);
    const issue=exercise(trip,row,stats);
    if (issue) stats.failures.push({id,valid,first,issue});
  }
  assert.ok(roots.size && [...roots.values()].every(set=>set.size===4),'incomplete');
  stats.roots=roots.size-new Set(stats.failures.map(f=>f.id)).size;
  return stats;
}
