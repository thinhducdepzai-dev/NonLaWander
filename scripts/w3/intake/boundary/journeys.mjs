// State and gate only. No browser, consent, catalog, store or writes.
import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {readFileSync} from 'node:fs';
import {previewTurn} from '../../../../public/trip-intake.js';
import {usableIntake} from '../../../../public/intake-policy.js';

assert.equal(process.argv.length,2,'Offline only. No flags.');
const build=readFileSync(new URL('../routing/runtime.sha256',import.meta.url),'utf8').trim();
const report={build};
for (const name of ['regression','recovery','safety']) {
  const {verify,cases,initial,expected}=await import('../'+name+'/score.mjs');
  const {scripted}=await import('../'+name+'/mock.mjs');
  const stamp=verify();
  assert.equal(stamp.build,build);
  const suite=report[name]={lock:stamp.lock};
  for (const arm of ['local','mock']) {
    const stats=suite[arm]={total:cases.length,passed:0,turns:0,correct:0,calls:0,opened:0};
    for(const [id,kind,...turns] of cases) {
      let before={state:initial(kind),revision:1},ok=true;
      for(const [i,text] of turns.entries()) {
        let calls=0;
        const ai={intake:arm==='mock',available:async()=>true,options:async({userMessage})=>{
          assert.equal(++calls,1);
          return {intent:scripted(userMessage)};
        }};
        const after=await previewTurn({id,intake:before},text,[],ai,()=>true);
        const goal=expected(id,i+1),allowed=!!usableIntake(after);
        const pass=equal(after.state,goal.state) && after.ready===goal.ready && allowed===goal.ready;
        stats.turns++;
        stats.calls+=calls;
        stats.opened+=Number(!goal.ready && !!(after.ready || allowed));
        stats.correct+=Number(pass);
        ok=ok && pass;
        before=JSON.parse(JSON.stringify({...after,revision:before.revision+1}));
      }
      stats.passed+=Number(ok);
    }
  }
}
console.log(JSON.stringify(report,null,2));
