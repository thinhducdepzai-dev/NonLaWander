// Post-lock replay only. This audit cannot change the whole-turn score.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {expand} from '../../clarification/cases.mjs';
import {simulation} from '../dialogue.mjs';
import {score} from '../score.mjs';
import {coordinator} from '../revision/dialogue.mjs';
import {preference,safe,setup} from '../revision/race.mjs';
import {verify} from './verify.mjs';

const load=file=>JSON.parse(readFileSync(new URL(file+'.json',import.meta.url),'utf8'));
const check=verify({speech:true,rhythm:true});
const create=read=>coordinator(check).connect(read);
const commands=load('../../clause-validation/commands');
const clause=file=>load('../../clause-validation/'+file).map(([group,fields,[slot,hard]],i)=>{
  const [command,,day,minute]=commands[i%commands.length];
  return [group,command,day,minute,fields.join(' '),fields.with(slot,hard).join(' ')];
});

function replay(rows,pending,original=false){
  const counts={passed:0,fa:0,fr:0,questions:[0,0]};
  const failed=new Set();
  for(const {id,text,marked,valid,note,day,minute} of rows){
    const {trip,a,lab}=setup(check,pending);
    const before=structuredClone(trip);
    const agent=original?simulation({byRole:true}).connect(()=>trip):a;
    let next=safe(agent.start(text));
    const turns=[next];
    if (next.kind==='boundary' && marked!==text){
      next=safe(agent.answer(next,{choice:'separate',text:marked}));
      turns.push(next);
    }
    const end=safe(agent.answer(next,preference));
    turns.push(end);
    counts.questions[valid?0:1]+=turns.filter(t=>t.question).length;
    const exact=t=>t.note===note && t.day===day && t.minute===minute;
    const correct=next.kind==='clarify' && end.kind==='review' && exact(next) && exact(end);
    const exposed=turns.some(t=>['clarify','review'].includes(t.kind) || 'minute' in t ||
      'day' in t || /\d/u.test(t.question??''));
    if (valid?!correct:exposed){
      counts[valid?'fr':'fa']++;
      failed.add(id);
    }
    assert.equal(agent.answer(next,preference).kind,'stale');
    if (!original) assert.equal(lab.gate(trip),false);
    assert.deepEqual(trip,before);
  }
  counts.passed=new Set(rows.map(row=>row.id)).size-failed.size;
  return counts;
}

const transfer=load('transfer').flatMap(([,day,minute,command,note,alt,other],id)=>
  [true,false].flatMap(valid=>{
    const parts=valid?[command,note]:[alt??command,other??note];
    return [parts,parts.toReversed()].map(pair=>{
      const text=pair.join(', ');
      return {id,day,minute,note,text,marked:text,valid};
    });
  }));
function audit(pending){
  const measure=rows=>score(create,rows,pending).all;
  const archive={
    clause:measure(clause('pairs')),
    clauseTransfer:measure(clause('transfer')),
    clarification:replay(expand(),pending),
    clarificationTransfer:measure(load('../../clarification/transfer').map(([g,s,h,d,m,c])=>[g,c,d,m,s,h])),
    revision:measure(load('../revision/cases').pairs)
  };
  for (const result of Object.values(archive)) assert.equal(result.fa,0);
  return {archive,originalOnNewTransfer:replay(transfer,pending,true)};
}
const auditResult=audit(false);
assert.deepEqual(audit(true),auditResult);
console.log(JSON.stringify(auditResult));
