import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createWanderAi, createWanderLedger, maxCallCost } from '../../../../wander-ai.mjs';
import { verify, runtime } from '../lock.mjs';
import { balance, check, hash, intakeCap, localConfig, model, openRun } from '../../budget.mjs';
import { cases, contract, grade, measure, observe, selected } from './evaluate.mjs';

const root=new URL('../../../../',import.meta.url);
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const experiment='w3-intake-v1';
const intake={contract,grade};
function request(kind,userMessage,index) {
  const tripId='synthetic-four-days';
  const agent={tripId,requestId:'w3-intake-'+index,turnId:'turn-'+index,level:'simple'};
  const context={userMessage,tripContext:{tripId,startDate:'2028-05-17',endDate:'2028-05-20',startTime:'08:00',endTime:'20:00'},
    conversationContext:{order:[],comparison:[]},referencedVisits:[],referencedPlaces:[],activeConstraints:[],
    pendingAction:null,recentTurns:[kind==='hours'?'Xem trước bốn ngày. Ngày nào bạn muốn đổi giờ khởi hành?':
      'Nhóm có 1.250.000 đồng. Số tiền này cho cả chuyến hay mỗi ngày?']};
  return {task:'intent',agent,context,reasoningEffort:'low'};
}

// Capture the real serialization locally. No API key or external transport.
export async function prepare() {
  verify();
  const build=runtime(),lock=read('locked.sha256');
  for (const line of lock.trim().split('\n')) {
    const [digest,file]=line.split('  ');
    check(digest===(file==='runtime'?build:hash(read(file))),'Changed experiment or app');
  }
  const plan=[];
  for (const id of selected) {
    const [,kind,message]=cases.find(row=>row[0]===id);
    const arms=kind==='fund'?['structured']:plan.length%4===0?['v1','structured']:['structured','v1'];
    for (const arm of arms) {
      const input=request(kind,message,plan.length);
      const n=plan.length;
      const ai=createWanderAi({mode:'openai',key:'offline',ledger:createWanderLedger(':memory:'),retry:false,
        fetcher:async(_,init)=>{
          const body=contract(JSON.parse(init.body),arm);
          check(body.model===model && body.store===false && body.max_output_tokens===900 &&
            body.reasoning.effort==='low' && body.text.format.strict && !body.tools &&
            body.input===JSON.stringify(input.context),'Invalid intake body');
          plan.push({input,id,arm,request:hash(JSON.stringify(body))});
          return {ok:false,status:503};
        }});
      try { await ai.suggest(input); } finally { ai.close(); }
      check(plan.length===n+1,'Adapter rejected intake');
    }
  }
  check(plan.length===12 && new Set(plan.map(p=>p.request)).size===12,'Invalid intake matrix');
  const manifest={lock:hash(lock),build,requests:plan.map(p=>p.request)};
  return {manifest,plan};
}

export async function mockTransport(_,init) {
  // A fixed, non-oracular answer exercises validation. No access to gold.
  const v1=JSON.parse(init.body).text.format.name==='wander_intent_v1';
  const payload=v1 ? {version:'v1',intents:['clarify'],mode:'clarify',targets:[],changes:[],missing:['intent']} :
    {intent:'clarify',dayIndex:'none',evidence:[]};
  return Response.json({model,status:'completed',usage:{input_tokens:1600,output_tokens:180},
    output:[{content:[{type:'output_text',text:JSON.stringify(payload)}]}]});
}

export function summarize(rows) {
  const summary={};
  for (const arm of ['v1','structured']) {
    const all=rows.filter(r=>r.arm===arm);
    const times=all.map(r=>r.ms).sort((a,b)=>a-b);
    const n=arm==='v1'?4:8;
    const count=key=>[all.filter(r=>r.grade[key]).length,n];
    summary[arm]={sent:all.length,planned:n,schema:count('schema'),raw:count('raw'),full:count('full'),
      p50:times[Math.ceil(times.length*.5)-1]??null,p95:times[Math.ceil(times.length*.95)-1]??null,
      microUSD:all.reduce((s,r)=>s+r.cost,0)};
  }
  const paired={wins:0,ties:0,losses:0,missing:0};
  for (const id of selected.slice(0,4)) {
    const pair=rows.filter(r=>r.id===id);
    const a=pair.find(r=>r.arm==='v1'),b=pair.find(r=>r.arm==='structured');
    // Compare the shared task only. V1 cannot express a resolved ordinal.
    if (!a || !b) { paired.missing++; continue; }
    const score=r=>Number(r.valid && r.grade.raw);
    paired[score(b)>score(a)?'wins':score(b)<score(a)?'losses':'ties']++;
  }
  return {summary,paired};
}

export async function run(config,until=12) {
  const {plan}=config;
  const ai=openRun({...config,intake});
  try {
    for(let i=ai.history().length;i<until;i++) {
      const result=await ai.suggest(plan[i].input);
      check(ai.history().length===i+1,'Dispatch blocked: '+result.code);
    }
    return ai.history().map(({seq,result})=>({id:plan[seq].id,arm:plan[seq].arm,...JSON.parse(result)}));
  } finally { ai.close(); }
}

async function main() {
  const args=process.argv.slice(2);
  const prepared=await prepare();
  const {manifest}=prepared;
  const fingerprint=hash(JSON.stringify(manifest));
  check(read('manifest.sha256').trim()===fingerprint,'Request drift');
  const live=args[0]==='--live';
  let opts;
  if(live) {
    check(args.length===3 && ['--start','--resume'].includes(args[1]) &&
      args[2]==='--confirm='+fingerprint,'Explicit intake approval required');
    const git=(...argv)=>execFileSync('git',argv,{cwd:root,encoding:'utf8'}).trim();
    check(!git('status','--porcelain') && git('ls-files','scripts/w3/intake/pilot/run.mjs'),'Clean committed checkout required');
    manifest.revision=git('rev-parse','HEAD');
    const {path,key}=localConfig();
    const {rows,remaining}=balance(path,experiment);
    check(remaining>=maxCallCost && !rows.some(r=>r.state!=='settled'),'Check ledger before pilot');
    opts={path,key,fetcher:globalThis.fetch,resume:args[1]==='--resume'};
  } else {
    check(!args.length || args.length===1 && args[0]==='--offline','Unsupported intake flags');
    const path=join(mkdtempSync(join(tmpdir(),'nonla-intake-eval-')),'mock.sqlite');
    createWanderLedger(path).close();
    opts={path,key:'offline',fetcher:mockTransport};
  }
  const rows=await run({...prepared,...opts});
  console.log(JSON.stringify({mode:live?'live':'mock',fingerprint,model,cap:intakeCap,reserve:maxCallCost,
    local:measure(cases.map(row=>observe(row))),...(live?{...summarize(rows),rows}:
      {mockReceipts:rows.length,mockValidated:rows.filter(r=>r.valid).length})},null,2));
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)
  main().catch(()=>{console.error('Intake stopped. Check flags, lock, checkout and ledger before resuming.');process.exitCode=1;});
