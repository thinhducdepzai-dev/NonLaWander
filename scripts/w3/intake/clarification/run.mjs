import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
import {expand} from './cases.mjs';
import {score} from './score.mjs';

assert.equal(process.argv.length,2);
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
for (const name of ['design','baseline','candidate']){
  for (const line of read(name+'.sha256').trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
}
const build=runtime();
assert.equal(build,JSON.parse(read('before.json')).build);
const candidate=digest(read('candidate.sha256'));
const fresh=score(expand()),pending=score(expand(),true);
console.log(JSON.stringify({build,candidate,fresh,pending},null,2));
if ([fresh,pending].some(r=>r.roots<11 || r.failures.some(f=>f.issue!=='miss'))) process.exitCode=1;
