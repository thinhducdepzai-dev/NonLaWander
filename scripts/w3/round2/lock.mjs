import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { digest,verify as verifyBase } from '../holdout/lock.mjs';
export { runtime } from '../holdout/lock.mjs';

const root=new URL('../../../',import.meta.url);
const files=path=>readdirSync(new URL(path,root),{recursive:true}).map(file=>path+file);
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');

export function verify() {
  verifyBase();
  const lock=read('locked.sha256');
  for (const line of lock.trim().split('\n')) {
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  const cases=JSON.parse(read('cases.json'));
  assert.equal(cases.length,40);
  assert.equal(new Set(cases.map(([id])=>id)).size,40);
  for (const tier of 'EMHX') assert.equal(cases.filter(([id])=>id.startsWith(tier)).length,10);
  return {cases,lock:digest(lock),baseline:read('runtime.sha256').trim()};
}
// Compare entire normalized utterances, also masking changed digits and punctuation.
export function checkOverlap(cases,extra=[]) {
  const key = text=>text.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replaceAll('đ','d')
    .replace(/\d+/g,'#').replace(/[^a-z#]+/g,' ').trim();
  const prior = ['public/','test/','scripts/','docs/'].flatMap(files).concat(readdirSync(root).filter(f=>f.endsWith('.md')))
    .filter(f=>/\.(js|mjs|json|md|py|txt)$/.test(f) && !f.startsWith('scripts/w3/round2/') &&
      !f.startsWith('scripts/release/') && !f.includes('/assets/'));
  const corpus = prior.map(name=>' '+key(readFileSync(new URL(name,root),'utf8'))+' ').join('\n');
  const seen = new Set(extra.map(key));
  const initial=seen.size;
  for (const [id,,steps] of cases) for (const [text] of steps) {
    const normalized=key(text);
    assert.ok(normalized && !seen.has(normalized) && !corpus.includes(' '+normalized+' '),id+' duplicate '+text);
    seen.add(normalized);
  }
  return {utterances:seen.size-initial,files:prior.length};
}
