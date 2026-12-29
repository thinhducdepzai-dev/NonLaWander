import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { digest } from '../holdout/lock.mjs';
import { verify as verifyPrevious } from '../round2/lock.mjs';
export { runtime } from '../holdout/lock.mjs';

const read = file=>readFileSync(new URL(file,import.meta.url),'utf8');
export function verify() {
  verifyPrevious();
  const lock=read('locked.sha256');
  for (const line of lock.trim().split('\n')) {
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  const cases=JSON.parse(read('cases.json'));
  const expected=[...'EMHX'].flatMap(t=>Array.from({length:10},(_,i)=>t+String(i+1).padStart(2,'0')));
  assert.deepEqual(cases.map(([id])=>id),expected);
  const turns=cases.flatMap(([,,steps])=>steps.map(([text])=>text));
  assert.equal(turns.length,67);
  assert.equal(new Set(turns).size,turns.length);
  return {cases,lock:digest(lock),baseline:read('runtime.sha256').trim()};
}
