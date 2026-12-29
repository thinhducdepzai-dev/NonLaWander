// Reuse the archived evaluator unchanged except for the expected runtime.
// Its original files (including the original build stamp) stay immutable.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';

const cwd=new URL('../context/',import.meta.url);
const read=file=>readFileSync(new URL(file,cwd),'utf8');
const lock=read('probes.sha256');
assert.equal(digest(lock),'89cd888a7a17346be345b828817f53ba0ea8444ca1519ca80ab12606cbb4ec3b');
for (const line of lock.trim().split('\n')) {
  const [hash,file]=line.split('  ');
  assert.equal(digest(read(file)),hash,file);
}
const build=read('../validation/runtime.sha256').trim();
assert.equal(runtime(),build);
const source=read('probe.mjs');
const pin="assert.equal(build,read('runtime.sha256').trim());";
assert.equal(source.split(pin).length,2);
const input=source.replace(pin,"assert.equal(build,read('../validation/runtime.sha256').trim());");
const result=execFileSync(process.execPath,['--input-type=module','-'],{input,cwd,encoding:'utf8'});
const report=JSON.parse(result);
assert.equal(report.build,build);
assert.equal(report.lock,digest(lock));
process.stdout.write(result);
