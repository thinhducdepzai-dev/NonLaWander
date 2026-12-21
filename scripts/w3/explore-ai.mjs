import { createWanderServer } from '../../server.mjs';
import { currentExplore } from '../current-explore.mjs';
import { openRun, localConfig, balance, check } from './budget.mjs';
import { maxCallCost } from '../../wander-ai.mjs';

const flags = process.argv.slice(2).join(' ');
check(!flags || flags==='--live --confirm=w3-manual','Use --live --confirm=w3-manual only after separate approval');
const explore=currentExplore();
let exploreAi;
if(flags){
  const config=localConfig();
  check(balance(config.path).remaining>=maxCallCost,'Insufficient shared budget');
  exploreAi=openRun({...config,manual:true,manifest:'interactive-v1',fetcher:globalThis.fetch});
}
createWanderServer({explore,exploreAi}).listen(4313,'127.0.0.1',()=>{
  console.log(exploreAi?'OpenAI live · 6 requests / USD 1 cumulative · chat + planning · Ctrl-C to stop':'Offline mock · No provider');
  console.log('http://127.0.0.1:4313/#library');
});
