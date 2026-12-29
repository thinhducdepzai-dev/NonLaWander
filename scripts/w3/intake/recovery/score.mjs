// Run the frozen P0.3 evaluation via stdin from this directory. Only the
// runtime under evaluation varies. Verify every archived file as published.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
export {cases,setup,initial,expected,grade,summarize} from '../contrast/score.mjs';

export function verify() {
  const read=file=>readFileSync(new URL('../contrast/'+file,import.meta.url),'utf8');
  const lock=read('locked.sha256');
  assert.equal(digest(lock),'8d7cc3c11df7a2ba3c87fa6d73938f95a8c1210c2615365ef1301d6fd141e69a');
  for(const line of lock.trim().split('\n')) {
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  return {lock:digest(lock),build:runtime()};
}
