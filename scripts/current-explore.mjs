// Reproducible, offline D13 snapshot. No production credentials or sibling checkout.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createWanderServer} from '../server.mjs';
import {openExplore} from './explore.mjs';

const load=name=>JSON.parse(readFileSync(new URL('./release/'+name+'.json',import.meta.url)));
export function currentExplore(clock=Date.now){
  const health=load('health');
  if(!health?.signature)throw Error('Missing D13 health signature');
  return openExplore(load('signed'),load('hanoi'),clock,health);
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  createWanderServer({explore:currentExplore()}).listen(4311,'127.0.0.1',()=>console.log('Explore · http://127.0.0.1:4311/#library'));
}
