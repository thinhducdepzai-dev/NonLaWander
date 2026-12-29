import assert from 'node:assert/strict';
import pairs from './pairs.json' with {type:'json'};
import replies from './replies.json' with {type:'json'};

const answers=new Map();
for (const [id,[,first,a,b]] of Object.entries(pairs)) {
  const [open,yes,no=yes]=replies[id];
  for(const [text,answer] of [[first,open],[a,yes],[b,no]]) {
    const hours=typeof answer?.[0]==='number';
    const roles=hours?['day','start','time']:answer?[answer[0]]:[];
    const evidence=roles.map((role,i)=>({role,quote:answer[i+1]}));
    for(const {quote} of evidence) assert.ok(text.includes(quote),id);
    assert.ok(!answers.has(text));
    answers.set(text,{intent:hours?'day_start':answer?'budget_scope':'clarify',
      dayIndex:hours?String(answer[0]):'none',evidence});
  }
}
export function scripted(text) {
  assert.ok(answers.has(text),'Unexpected provider input');
  return structuredClone(answers.get(text));
}
