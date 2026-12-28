import assert from 'node:assert/strict';
import inputs from './cases.json' with {type:'json'};
import replies from './replies.json' with {type:'json'};

// Scripted model output only. Neither the expected state nor the grader is imported.
const answers=new Map();
for(const [id,,...turns] of inputs){
  assert.equal(replies[id].length,turns.length);
  turns.forEach((text,i)=>{
    const answer=replies[id][i];
    const hours=typeof answer?.[0]==='number';
    const roles=hours?['day','start','time']:answer?[answer[0]]:[];
    const evidence=roles.map((role,j)=>({role,quote:answer[j+1]}));
    for(const {quote} of evidence) assert.ok(text.includes(quote),id);
    answers.set(text,{intent:hours?'day_start':answer?'budget_scope':'clarify',
      dayIndex:hours?String(answer[0]):'none',evidence});
  });
}

export function scripted(text) {
  assert.ok(answers.has(text),'Unexpected provider input');
  return structuredClone(answers.get(text));
}
