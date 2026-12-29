// Offline regression on the pinned candidate. Verify the archived inputs
// first, then redirect only the runtime pin in memory. Never run a pilot.
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
function verify(path,expected) {
  const archive=read(path);
  assert.equal(digest(archive),expected,path);
  for (const row of archive.trim().split('\n')) {
    const [hash,file]=row.split('  ');
    assert.equal(digest(read(new URL(file,new URL(path,import.meta.url)))),hash,file);
  }
}
assert.equal(process.argv.length,2);
const build=runtime();
assert.equal(build,read('runtime.sha256').trim());
verify('baseline.sha256','b935c1fde2918932f76576a83d55199151812977f21467c9f8d7849841cfab62');
verify('cases.sha256',JSON.parse(read('before.json')).lock);
verify('../boundary/report.sha256','e4812994dcd09cd08995fa4626666752c4d8b3b68054b3fe2d22a2c18d71da05');
verify('../boundary/baseline.sha256','ccc0fc28e08ce75c71c466a6777b90c79c62e17919075fb63bf394b5f11bfa76');
function replay(file) {
  const source=read(file);
  const pin='../routing/runtime.sha256';
  assert.equal(source.split(pin).length,2);
  const input=source.replace(pin,'../shared/runtime.sha256')
    .replace("new URL('runtime.sha256',","new URL('../shared/runtime.sha256',");
  const cwd=new URL('.',new URL(file,import.meta.url));
  const report=JSON.parse(execFileSync(process.execPath,['--input-type=module','-'],{cwd,input,encoding:'utf8'}));
  assert.equal(report.build,build);
  return report;
}
const current=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('check.mjs',import.meta.url))],{encoding:'utf8'}));
assert.equal(current.build,build);
assert.deepEqual(current.failures,[]);
const pairs=replay('../routing/replay.mjs');
const journeys=replay('../boundary/journeys.mjs');
console.log(JSON.stringify({current,pairs,journeys},null,2));
