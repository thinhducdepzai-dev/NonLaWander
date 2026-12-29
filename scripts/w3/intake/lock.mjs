import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { digest } from '../holdout/lock.mjs';
import { verify as verifyPrevious } from '../round3/lock.mjs';
export { runtime } from '../holdout/lock.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
export function verify() {
  verifyPrevious();
  const lock=read('locked.sha256');
  for (const line of lock.trim().split('\n')) {
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  const cases=JSON.parse(read('cases.json'));
  assert.deepEqual(cases.map(([id])=>id),[...'EMHX'].flatMap(t=>[1,2,3].map(i=>t+i)));
  assert.equal(cases.flatMap(([,,steps])=>steps).length,22);
  return {cases,lock:digest(lock),baseline:read('runtime.sha256').trim()};
}
