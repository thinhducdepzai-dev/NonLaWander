// Run the frozen P0.1 scripts via stdin from this directory. Only the
// runtime under evaluation varies. Verify every archived file as published.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
export {cases,setup,initial,expected,grade,summarize} from '../e2e/score.mjs';

export function verify() {
  const read=file=>readFileSync(new URL('../e2e/'+file,import.meta.url),'utf8');
  const lock=read('locked.sha256');
  assert.equal(digest(lock),'948775906d85d3d1612fdd38731195b97b6b0cc33a659a5422cf5f1bd2dcefb1');
  for(const line of lock.trim().split('\n')) {
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  return {lock:digest(lock),build:runtime()};
}
