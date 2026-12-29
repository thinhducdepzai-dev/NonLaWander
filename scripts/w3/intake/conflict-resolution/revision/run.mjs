import {development,transferReport} from './evaluate.mjs';
import {readFileSync} from 'node:fs';

const modes=['development','transfer'];
const [mode,...extra]=process.argv.slice(2);
if (!modes.includes(mode) || extra.length) throw new Error('Use development or transfer');
const report=mode==='development'?development():
  transferReport(JSON.parse(readFileSync(new URL('transfer.json',import.meta.url),'utf8')));
console.log(JSON.stringify(report));
if (mode==='transfer' && !report.gate) process.exitCode=1;
