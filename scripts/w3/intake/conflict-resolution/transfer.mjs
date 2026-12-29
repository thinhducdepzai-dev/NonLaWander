import assert from 'node:assert/strict';
import {compare,verify,passes} from './compare.mjs';
import {distinct} from './score.mjs';
import original from './pairs.json' with {type:'json'};
import rows from './transfer.json' with {type:'json'};

const candidate=verify('transfer');
assert.equal(candidate,'cf8e42e9c38037a59edd0bbb8e2202ed98151abb9832bc27493a4bfd8f734e61');
assert.equal(rows.length,16);
assert.equal(distinct([...original,...rows]),152);
const transfer=compare(rows);
const gate=passes(transfer);
console.log(JSON.stringify({candidate,transfer,gate}));
if (!gate) process.exitCode=1;
