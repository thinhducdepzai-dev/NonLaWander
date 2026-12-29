import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
import {dialogue} from '../clarification/dialogue.mjs';
import {simulation} from './dialogue.mjs';
import {score} from './score.mjs';
import before from './before.json' with {type:'json'};

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
export function verify(...extra){
  assert.equal(process.argv.length,2);
  assert.equal(runtime(),before.build);
  for (const name of ['design','baseline','candidate',...extra]){
    for (const line of read(name+'.sha256').trim().split('\n')){
      const [hash,file]=line.split('  ');
      assert.equal(digest(read(file)),hash,file);
    }
  }
  return digest(read('candidate.sha256'));
}

export function compare(rows){
  const results={};
  for (const [name,create] of Object.entries({
    legacy:dialogue,
    conflict:read=>simulation().connect(read),
    role:read=>simulation({byRole:true}).connect(read)
  })){
    results[name]=score(create,rows);
    assert.deepEqual(score(create,rows,true),results[name],name+' pending');
  }
  return results;
}

export function passes({legacy,role}){
  const {passed,pairs,fa,fr}=role.all;
  return passed*10>=pairs*9 && !fa && fr<legacy.all.fr;
}
