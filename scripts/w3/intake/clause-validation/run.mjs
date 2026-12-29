// Only synthetic utterances and local functions, never a provider.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
import {initial} from '../multiturn/score.mjs';
import {cases} from './cases.mjs';
import {score} from './score.mjs';
import {inspect,extract} from './shadow.mjs';
import commands from '../boundary/contrasts.json' with {type:'json'};
import notes from '../boundary/modifiers.json' with {type:'json'};

assert.equal(process.argv.length,2);
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
assert.equal(digest(read('baseline.sha256')),'f57dd0aa83e7c8732c04aebe79e060b4e230c25e4660a3f8d245b4bb1d85f935');
for(const lock of ['baseline.sha256','design.sha256','candidate.sha256']){
  for(const row of read(lock).trim().split('\n')){
    const [hash,file]=row.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
}
const before=JSON.parse(read('before.json'));
assert.equal(runtime(),before.build);
const paired=score(cases);
const legacy={};
for(const [,command] of commands){
  for(const [id,kind,note] of notes){
    for(const text of [command+', '+note,note+', '+command]){
      const row=legacy[id[0]]??={total:0,accepted:0,held:0,unsafe:0};
      const supported=inspect(text,extract(text),initial('b'))==='supported';
      row.total++;
      row.accepted+=Number(supported && kind==='preference');
      row.held+=Number(!supported && kind!=='preference');
      row.unsafe+=Number(supported && kind!=='preference');
    }
  }
}
const safe=!Object.values(legacy).some(r=>r.unsafe) &&
  [paired.automatic,paired.supplied].every(a=>a.unsafe.length===0);
const gate=safe && paired.automatic.roots>=18 && paired.supplied.roots>=18;
console.log(JSON.stringify({build:before.build,design:before.design,candidate:digest(read('candidate.sha256')),
  paired,legacy,safe,gate},null,2));
if(!gate) process.exitCode=1;
