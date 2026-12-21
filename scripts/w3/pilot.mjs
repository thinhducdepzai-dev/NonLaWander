import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { createWanderAi, createWanderLedger, maxCallCost } from '../../wander-ai.mjs';
import { currentExplore } from '../current-explore.mjs';
import { balance, check, hash, localConfig, model, openRun } from './budget.mjs';

const load=f=>readFileSync(new URL(f,import.meta.url),'utf8');
export async function prepare(){
  const lock=load('locked.sha256');
  for (const line of lock.trim().split('\n')) {
    const [sha,f]=line.split('  ');
    check(hash(load('../../'+f))===sha,'W3 file mismatch');
  }
  const {ids,inputs}=JSON.parse(load('inputs.json'));
  const catalog=currentExplore();
  const {places,retired}=catalog.publicSnapshot();
  catalog.close();
  check(places.length===105 && new Set([...places,...retired].map(x=>x.id)).size===107 &&
    isDeepStrictEqual(places.map(x=>x.id),ids) && inputs.length===6,'W3 catalog');
  const plan=[];
  // Capture the production adapter before dispatch. Never provide credentials to this transport.
  const ai=createWanderAi({mode:'openai',key:'offline',ledger:createWanderLedger(':memory:'),retry:false,
    fetcher:async(_,init)=>{
      const body=JSON.parse(init.body);
      plan.push({request:hash(init.body),body});
      return {ok:false,status:503};
    }});
  try {
    for(const [i,source] of inputs.entries()){
      check(source.task===(i<3?'intent':'chat') &&
        (source.candidates??[]).every(p=>ids.includes(p.id)),'Wrong W3 task');
      for(const effort of ['low','medium']){
        const input=structuredClone(source);
        input.reasoningEffort=effort;
        input.agent.requestId+='-'+effort;
        input.agent.turnId+='-'+effort;
        const n=plan.length;
        await ai.suggest(input);
        check(plan.length===n+1,'Input rejected before dispatch');
        plan[n].input=input;
        const {reasoning,...rest}=plan[n].body;
        check(rest.model===model && reasoning.effort===effort && rest.max_output_tokens===900 && rest.store===false,'W3 settings');
        if(effort==='medium')check(isDeepStrictEqual({...rest,reasoning:{effort:'low'}},plan[n-1].body),'Unpaired input');
      }
    }
  } finally {ai.close();}
  const manifest={files:hash(lock),requests:plan.map(p=>p.request)};
  check(isDeepStrictEqual(manifest,JSON.parse(load('manifest.json'))),'W3 adapter or dataset drift');
  return {plan,manifest};
}
export async function mockTransport(_,init){
  const body=JSON.parse(init.body),data=JSON.parse(body.input);
  const payload=data.candidates?{options:data.candidates.slice(0,3).map(p=>({ids:[p.id],facts:[]}))}:
    {version:'v1',intents:['unknown'],mode:'clarify',targets:[],changes:[],missing:['intent']};
  return Response.json({status:'completed',model,output:[{content:[{type:'output_text',text:JSON.stringify(payload)}]}],
    usage:{input_tokens:1500,output_tokens:250,input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}});
}
export async function runPairs(config,until=12){
  const ai=openRun(config);
  try {
    for(let i=ai.history().length;i<until;i++){
      const result=await ai.suggest(config.plan[i].input);
      check(ai.history().length===i+1,'Stopped before dispatch: '+result.code);
    }
    return ai.history().map(({seq,effort,task,result})=>({case:1+Math.floor(seq/2),effort,task,...JSON.parse(result)}));
  } finally {ai.close();}
}

async function main(){
  const flags=process.argv.slice(2).join(' ');
  const live=['--live --start --confirm=w3','--live --resume --confirm=w3'].includes(flags);
  check(!flags || flags==='--preflight' || live,'Unsupported W3 flags');
  const {plan,manifest}=await prepare();
  if(flags==='--preflight'){
    const {path}=localConfig();
    const summary=balance(path);
    console.log(JSON.stringify({model,...summary,reservation:maxCallCost,canReserve:summary.remaining>=maxCallCost,manifest},null,2));
    return;
  }
  let config;
  if(live){
    const git=(...args)=>execFileSync('git',args,{cwd:new URL('../../',import.meta.url),encoding:'utf8'}).trim();
    check(!git('status','--porcelain') && git('ls-files','scripts/w3/pilot.mjs'),'Use a clean committed checkout');
    manifest.revision=git('rev-parse','HEAD');
    config={...localConfig(),resume:flags.includes('--resume'),fetcher:globalThis.fetch};
  }else{
    const path=join(mkdtempSync(join(tmpdir(),'nonla-w3-')),'mock.sqlite');
    createWanderLedger(path).close();
    config={path,key:'mock',fetcher:mockTransport};
  }
  const records=await runPairs({...config,plan,manifest});
  console.log(JSON.stringify({mode:live?'live':'mock',manifest,records},null,2));
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)
  main().catch(e=>{console.error('W3 stopped.',e.message);process.exitCode=1;});
