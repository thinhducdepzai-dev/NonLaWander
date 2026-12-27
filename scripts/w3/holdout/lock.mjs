import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../../../',import.meta.url);
const files = path => readdirSync(new URL(path,root),{recursive:true}).map(file=>path+file);
export const read = file=>readFileSync(new URL(file,import.meta.url),'utf8');
export const digest = data=>createHash('sha256').update(data).digest('hex');
export function runtime() {
  const filesToHash = [
    ...files('public/').filter(f=>/\.(js|html|css)$/.test(f)),
    ...readdirSync(root).filter(f=>f.endsWith('.mjs')),
    'package-lock.json','scripts/current-explore.mjs','scripts/explore.mjs','scripts/explore-health.mjs'
  ];
  return digest(filesToHash.sort().map(name=>name+' '+digest(readFileSync(new URL(name,root)))).join('\n'));
}

export function verify() {
  const lock=read('locked.sha256');
  for (const line of lock.trim().split('\n')) {
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
  const cases=JSON.parse(read('cases.json'));
  const ids=cases.map(([id])=>id);
  assert.equal(new Set(ids).size,20);
  assert.equal(ids.length,20);
  for (const tier of 'EMHX') assert.equal(ids.filter(id=>id.startsWith(tier)).length,5);
  return {cases,lock:digest(lock),baseline:read('runtime.sha256').trim()};
}

// Compare entire normalized utterances, also masking changed digits and punctuation.
export function checkOverlap(cases) {
  const key = text=>text.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replaceAll('đ','d')
    .replace(/\d+/g,'#').replace(/[^a-z#]+/g,' ').trim();
  const prior = ['public/','test/','scripts/','docs/'].flatMap(files)
    .filter(f=>/\.(js|mjs|json|md|py|txt)$/.test(f) && !f.startsWith('scripts/w3/holdout/') &&
      !f.startsWith('scripts/release/') && !f.includes('/assets/'));
  const corpus = prior.map(name=>' '+key(readFileSync(new URL(name,root),'utf8'))+' ').join('\n');
  const seen = new Set();
  for (const [id,,steps] of cases) for (const [text] of steps) {
    const normalized=key(text);
    assert.ok(normalized && !seen.has(normalized) && !corpus.includes(' '+normalized+' '),id+' duplicate '+text);
    seen.add(normalized);
  }
  return {utterances:seen.size,files:prior.length};
}
