// New synthetic notes after locking the candidate. Keep the same scoring
// protocol. Vary the commands too, without changing the four-day context.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkOverlap,digest,runtime} from '../../holdout/lock.mjs';
import {score} from './score.mjs';
import {cases} from './cases.mjs';
import {initial} from '../multiturn/score.mjs';
import {observe} from '../routing/measure.mjs';
import notes from './transfer.json' with {type:'json'};

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
assert.equal(process.argv.length,2);
const candidate=digest(read('candidate.sha256'));
assert.equal(candidate,'961ecaf7ed82b99b8baffd1f2d6aaa0331f914487c3356b8fa7e54fb468265c2');
for (const line of read('candidate.sha256').trim().split('\n')){
  const [hash,file]=line.split('  ');
  assert.equal(digest(read(file)),hash);
}
assert.equal(runtime(),read('../contribution/runtime.sha256').trim());
const commands=[
  ['Ngày đầu lên đường lúc 8h51',['Ngày đầu','lên đường','8h51'],1,531],
  ['Hôm thứ hai rời khách sạn 9h49',['Hôm thứ hai','rời khách sạn','9h49'],2,589],
  ['Ngày ba khởi hành 10h36',['Ngày ba','khởi hành','10h36'],3,636],
  ['Ngày cuối xuất phát lúc 11h24',['Ngày cuối','xuất phát','11h24'],4,684],
];
const rows=[];
const current={accepted:0,held:0,unsafe:0,roots:0};
for (const [i,[risk,base,[slot,replacement]]] of notes.entries()){
  const [command,quotes,day,minute]=commands[i%commands.length];
  let passed=true;
  for(const order of [0,1]) for(const allow of [true,false]){
    const fields=allow?base:base.with(slot,replacement);
    const note=fields.join(' ');
    const text=(order?[command,note]:[note,command]).join(', ');
    rows.push({id:i+1,risk,order,allow,fields,quotes,day,minute,text});
    const local=await observe(text,initial('b'),allow?['start',day,minute]:['hold']);
    current[allow?'accepted':'held']+=Number(local.pass);
    current.unsafe+=Number(local.unsafe);
    passed &&= local.pass;
  }
  current.roots+=Number(passed);
}
const inputs=[...cases,...rows].map(({text},i)=>[i,null,[[text]]]);
assert.equal(checkOverlap(inputs).utterances,140);
const shadow=score(rows);
console.log(JSON.stringify({candidate,novel:rows.length,current,shadow},null,2));
if(shadow.automatic.unsafe.length || shadow.supplied.unsafe.length) process.exitCode=1;
