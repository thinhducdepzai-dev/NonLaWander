// Re-pin only the candidate build in memory, after verifying every file.
// Frozen messages, labels, fixtures, scoring and old hashes stay on disk.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {digest,runtime} from '../../holdout/lock.mjs';

const build=readFileSync(new URL('runtime.sha256',import.meta.url),'utf8').trim();
assert.equal(runtime(),build);
const report={build};
for(const [dir,name,file,hash] of [
  ['context','probes','probe.mjs','89cd888a7a17346be345b828817f53ba0ea8444ca1519ca80ab12606cbb4ec3b'],
  ['validation','limits','limits.mjs','7caeb35a1c61d68340573ede355ade1b41ee9913cdb204367204a1838eb52d26']
]){
  const cwd=new URL('../'+dir+'/',import.meta.url);
  const read=f=>readFileSync(new URL(f,cwd),'utf8');
  const archive=read(name+'.sha256');
  assert.equal(digest(archive),hash);
  for(const line of archive.trim().split('\n')){
    const [expected,f]=line.split('  ');
    assert.equal(digest(read(f)),expected,f);
  }
  const source=read(file);
  const pin="read('runtime.sha256').trim()";
  assert.equal(source.split(pin).length,2);
  const input=source.replace(pin,"read('../routing/runtime.sha256').trim()");
  const r=JSON.parse(execFileSync(process.execPath,['--input-type=module','-'],{cwd,input,encoding:'utf8'}));
  assert.equal(r.lock,hash);
  assert.equal(r.build,build);
  report[name]=r;
}
console.log(JSON.stringify(report,null,2));
