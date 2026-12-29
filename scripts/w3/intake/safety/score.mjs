// Run the frozen P0.5 evaluation via stdin from this directory. Only the
// runtime under evaluation varies. Verify every archived file as published.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';
export {cases,setup,initial,expected,grade,summarize} from '../multiturn/score.mjs';

export function verify() {
  const read=file=>readFileSync(new URL('../multiturn/'+file,import.meta.url),'utf8');
  const lock=read('locked.sha256');
  assert.equal(digest(lock),'3bc062b96b629bd8c6afdd996f5c764ae41c193b0d4231fe25b53e777475794b');
  for(const line of lock.trim().split('\n')) {
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  return {lock:digest(lock),build:runtime()};
}
