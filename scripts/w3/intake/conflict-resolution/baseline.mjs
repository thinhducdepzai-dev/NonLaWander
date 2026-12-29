import assert from 'node:assert/strict';
import {runtime} from '../../holdout/lock.mjs';
import {dialogue} from '../clarification/dialogue.mjs';
import {distinct,score} from './score.mjs';
import pairs from './pairs.json' with {type:'json'};

assert.equal(process.argv.length,2);
assert.equal(pairs.length,22);
assert.equal(distinct(pairs),88);
const legacy=score(dialogue,pairs);
assert.deepEqual(score(dialogue,pairs,true),legacy);
console.log(JSON.stringify({build:runtime(),legacy}));
