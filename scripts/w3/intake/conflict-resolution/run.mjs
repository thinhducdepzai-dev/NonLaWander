import assert from 'node:assert/strict';
import {compare,verify} from './compare.mjs';
import pairs from './pairs.json' with {type:'json'};
import before from './before.json' with {type:'json'};
import previous from '../clarification/transfer.json' with {type:'json'};

const candidate=verify();
const original=compare(pairs);
assert.deepEqual(original.legacy,before.legacy);
const regression=compare(previous.map(([risk,soft,hard,day,minute,command])=>[risk,command,day,minute,soft,hard]));
assert.deepEqual(regression.legacy.all,{pairs:12,passed:2,positive:24,negative:24,fr:8,fa:12,wrongReview:12});
console.log(JSON.stringify({candidate,original,regression}));
if (original.role.all.fa || regression.role.all.fa) process.exitCode=1;
