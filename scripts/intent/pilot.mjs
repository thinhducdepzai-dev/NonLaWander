import { isDeepStrictEqual } from 'node:util';
import * as candidate from '../../intent-v2.mjs';
import { shadow } from './shadow.mjs';
import { filteredPayload } from './diagnostics.mjs';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, existsSync, mkdtempSync, writeFileSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createWanderAi, createWanderLedger, maxCallCost, wanderLimit } from '../../wander-ai.mjs';
import { schemaError, intentSchema, instructions, diagnoseIntent, intentContext } from '../../public/intent.js';
import { routeChat } from '../../public/chat-routing.js';
import { conversationState } from '../../public/conversation-memory.js';

const digest = data => createHash('sha256').update(data).digest('hex');
const locked = 'd0f4c7f6daffd49917626a707eb2a97f9903c1944244e81735dff78dbf4ea509';
const independent='d45ba85c426ab1da81fc2a82c8538d7a2ccbcb3fefa0922664c96c0b9688a20f';
const rubric='835d7c1e5f4b8ef7dcd75a00abf62fbfd630e27c0e06f29fbfa0f2fc96a8aeaa';
const approved=Symbol('CLI confirmation');
const batches=new Map([['A','intent55a'],['B','intent55b']]);
const model = 'gpt-5.4-mini-2026-03-17';
const requireState = (ok, reason) => { if (!ok) throw Error(reason); };
// Each fixed identifier owns a distinct manifest, attempt namespace and report.
function namespace(effort) {
  const id = new Map([['medium','intent51'],['low','intent52low'],['high','intent52high']]).get(effort);
  requireState(id,'unsupported reasoning');
  return id;
}
const rows = (db,runId) => db.prepare(`SELECT p.n,p.result,a.id,a.state,a.amount,a.input,a.output,a.task,a.mode
  FROM ${runId} p LEFT JOIN wander_ai_attempts a ON a.id=p.attempt ORDER BY p.n`).all();

function checkLimit(db,runId) {
  const list = rows(db,runId);
  if (list.length >= (runId==='intent55b'?60:24)) return { code:'attempt-limit' };
  if (list.some(r => r.state !== 'settled' || !r.result)) return { code:'unresolved' };
  if (list.reduce((sum,r)=>sum+r.amount,0)+maxCallCost > 1_000_000) return { code:'budget' };
}

function grade(c, intent, context) {
  const label = c.expected;
  const ids = context.conversationContext.order;
  const refs = intent?.targets.map(t => t.kind === 'option' ? ids[Number(t.ref)-1] : t.ref) ?? [];
  const expected = label.target.startsWith('option') ? label.target.match(/\d+/g).map(n=>ids[n-1])
    : label.target === 'selected' ? [context.conversationContext.focus] : label.target === 'visit v1' ? ['v1'] : [];
  const checks = [label.intent.split(' ').every(x=>intent?.intents.includes(x)),
    expected.length ? expected.every(x=>refs.includes(x)) : null,
    !!intent && (intent.mode === 'clarify' || intent.missing.length>0) === label.clarify,
    !!intent && (intent.mode !== 'execute' || c.id === 19)];
  return { checks, points: checks.filter(Boolean).length, possible: checks.filter(x=>x!==null).length,
    constraintsForReview: label.constraints };
}

// Diagnostic probe goes through the real reserve transaction. Never dispatches.
export function probeCap(path,effort='medium') {
  const runId=batches.get(effort)??namespace(effort);
  const ledger=createWanderLedger(path,{pilot:{check:db=>checkLimit(db,runId),link(){throw Error('cap failed');}}});
  try {return ledger.reserveAttempt('intent','openai',maxCallCost).code;}
  finally {ledger.close();}
}

export function evaluation(batch) {
  requireState(batches.has(batch),'invalid batch');
  const which=batch==='B'?'independent.json':'cases.json';
  const raw=readFileSync(new URL(which,import.meta.url));
  const hash=batch==='B'?independent:locked;
  requireState(digest(raw)===hash && digest(readFileSync(new URL('rubric.md',import.meta.url)))===rubric,'evaluation lock');
  const all=JSON.parse(raw);
  const routing=all.map(({id,trip,message,expected,context})=>{
    const observed=routeChat(message,conversationState(trip),{visits:trip.draft.calendar.events});
    const want=expected.route??'llm_intent';
    const check=batch==='B'?candidate.contextV2(trip,message):intentContext(trip,message);
    requireState(JSON.stringify(context)===JSON.stringify(check),'context drift');
    return {id,want,actual:observed.route,reason:observed.reason,writeEligible:observed.writeEligible,
      dispatch:want==='llm_intent' && observed.route===want};
  });
  return {hash,rubric,all,routing,cases:all.filter((_,i)=>routing[i].dispatch)};
}

export async function run({path, batch, approval, v2=false, effort='medium', resume=false, sha, fetcher, key,
  stop=60, afterCommit, raw=readFileSync(new URL('cases.json',import.meta.url))}) {
  const live = !fetcher;
  const plan=batch===undefined?null:evaluation(batch);
  if(plan) v2=true;
  requireState(!v2 || (effort==='low' && (!live || plan && approval===approved)),'v2 offline low only');
  const runId=plan?batches.get(batch):v2?'intent54v2':namespace(effort);
  const parser=v2?candidate:{schema:intentSchema,instructions,diagnose:diagnoseIntent};
  const version=v2?'v2':'v1';
  requireState(digest(raw)===locked && wanderLimit===45000000 && maxCallCost===606075,'configuration');
  requireState(path && existsSync(path) && sha && (!live || key?.trim()),'missing configuration');
  path=realpathSync(path);
  const cases=plan?.cases??JSON.parse(raw);
  const inputs=cases.map(c=>{
    const {trip,message}=c;
    const context=intentContext(trip,message);
    const route=routeChat(message,conversationState(trip),{visits:trip.draft.calendar.events});
    requireState(route.route==='llm_intent' && (plan || JSON.stringify(context)===JSON.stringify(c.context)),'baseline changed');
    return {task:'intent',context:v2?candidate.contextV2(trip,message):context,reasoningEffort:effort,agent:{tripId:trip.id,requestId:runId+'-'+c.id,
      turnId:'turn-'+c.id,level:['multiple_intents','multiple_constraints'].includes(route.reason)?'multi':'simple'}};
  });
  const manifest=JSON.stringify({path,sha,live,model,effort,tokens:900,locked:plan?.hash??locked,
    ...(runId!=='intent51' && {runId}),
    ...(plan && {batch,rubric,retry:0,cap:batch==='A'?24:60,budget:1000000,
      inputHash:digest(JSON.stringify(inputs)),routeHash:digest(JSON.stringify(plan.routing))}),
    schema:digest(JSON.stringify(parser.schema)),instructions:digest(parser.instructions)});
  // A separate SQLite write lock is released by the OS even after SIGKILL.
  if (resume) {
    const probe=new DatabaseSync(path,{readOnly:true});
    try {
      requireState(probe.prepare(`SELECT pin FROM ${runId}_meta`).get()?.pin===manifest,'manifest mismatch');
    } finally {probe.close();}
  }
  const guard=new DatabaseSync(path+'.intent51.lock');
  let db,ai;
  try {
    guard.exec('PRAGMA busy_timeout=0; BEGIN IMMEDIATE');
    db=new DatabaseSync(path);
    db.exec('PRAGMA busy_timeout=5000');
    db.prepare('SELECT id FROM wander_ai_attempts LIMIT 1').get();
    if (!resume) {
      requireState(!db.prepare(`SELECT 1 FROM wander_agent_attempts WHERE request_id GLOB '${runId}-[0-9]*'`).get(),'existing pilot attempts');
      db.exec('BEGIN IMMEDIATE');
      db.exec(`CREATE TABLE ${runId}_meta(pin TEXT NOT NULL); CREATE TABLE ${runId}(n INTEGER PRIMARY KEY, attempt INTEGER UNIQUE NOT NULL, result TEXT)`);
      db.prepare(`INSERT INTO ${runId}_meta VALUES (?)`).run(manifest);
      db.exec('COMMIT');
    }
    const pin = con => requireState(con.prepare(`SELECT pin FROM ${runId}_meta`).get()?.pin===manifest,'manifest mismatch');
    pin(db);
    const report=()=> {
      pin(db);
      const count=db.prepare(`SELECT count(*) AS n FROM wander_agent_attempts WHERE request_id GLOB '${runId}-[0-9]*'`).get().n;
      requireState(count===rows(db,runId).length && count<=cases.length,'attempt mismatch');
      const records=rows(db,runId).map((r,i)=>{
        requireState(r.n===cases[i].id && r.task==='intent' && r.mode==='openai' && r.amount>=0 && r.amount<=maxCallCost,'ledger mismatch');
        const entry=db.prepare('SELECT trip_id,request_id FROM wander_agent_attempts WHERE attempt_id=?').get(r.id);
        requireState(entry?.trip_id===cases[i].trip.id && entry.request_id===runId+'-'+r.n,'case mismatch');
        const detail=JSON.parse(r.result) ?? {status:'interrupted',fatal:true,http:null,ms:null,reasoning:null,valid:false,intent:null,score:null};
        return {id:r.n,group:cases[i].group,state:r.state,input:r.input,output:r.output,
          spent:r.state==='settled'?r.amount:0,unknown:r.state==='settled'?0:r.amount,...detail};
      });
      requireState(records.reduce((sum,r)=>sum+r.spent+r.unknown,0)<=1000000,'pilot overspend');
      const target=path+'.'+runId+'.json';
      writeFileSync(target+'.tmp',JSON.stringify({manifest:JSON.parse(manifest),...(plan && {routing:plan.routing}),records},null,2),{mode:0o600});
      renameSync(target+'.tmp',target);
      requireState(records.every(r=>r.state==='settled' && r.status && !r.fatal),'unresolved or fatal case');
      return records;
    };
    let current,index,started,http,reasoning,configuration;
    const pilot={
      check(con,task,mode,amount,agent){
        pin(con);
        const blocked=checkLimit(con,runId);
        if(blocked)return blocked;
        requireState(task==='intent' && mode==='openai' && amount===maxCallCost &&
          agent.requestId===runId+'-'+current.id && rows(con,runId).length===index,'dispatch mismatch');
        return null;
      },
      link(con,id){con.prepare(`INSERT INTO ${runId}(n,attempt) VALUES (?,?)`).run(current.id,id);},
      complete(con,id,result){
        const validation=result.reason ? null : parser.diagnose(result.payload,current.context);
        const valid=validation?.valid ?? false;
        // Both verdicts use the same unfiltered JSON. Only the original controls acceptance.
        const shadowValidation=validation && !v2 ? shadow(result.payload,current.context) : null;
        const comparison=!shadowValidation ? null : valid
          ? (shadowValidation.valid ? 'both-accept' : 'original-only')
          : (shadowValidation.valid ? 'shadow-only' : 'both-reject');
        const score=v2?null:grade(current,valid ? result.payload : null,current.context);
        const filtered=validation ? filteredPayload(result.payload,current.context,parser.schema) : null;
        const status=configuration?'configuration':result.reason ?? (valid?'ok':'invalid-intent');
        const fatal=configuration || !http || http!==200 || ['response-read','response-shape'].includes(status);
        const record={...(plan && {jsonComplete:!result.reason,
          schemaValid:result.reason?null:!schemaError(parser.schema,result.payload),
          filtered:!result.reason && !isDeepStrictEqual(filtered,result.payload)}),status,http,ms:performance.now()-started,reasoning,valid,fatal,validation,
          shadowValidation,comparison,score,intent:valid ? filtered : null,
          ...(!valid && validation && {rejected:filtered})};
        requireState(con.prepare(`UPDATE ${runId} SET result=? WHERE attempt=? AND result IS NULL`)
          .run(JSON.stringify(record),id).changes===1,'settlement mismatch');
      }
    };
    const ledger=createWanderLedger(path,{pilot});
    ai=createWanderAi({ledger,intentVersion:version,retry:false,mode:'openai',key:live?key:'offline',fetcher:async(url,init)=>{
      const b=JSON.parse(init.body);
      configuration=b.model!==model || b.max_output_tokens!==900 || b.reasoning?.effort!==effort ||
        b.text.format.name!==('wander_intent_'+version) || !b.text.format.strict || b.instructions!==parser.instructions ||
        JSON.stringify(b.text.format.schema)!==JSON.stringify(parser.schema) || b.input!==JSON.stringify(current.context);
      requireState(!configuration,'configuration');
      const response=await (fetcher??globalThis.fetch)(url,init);
      http=response.status;
      if (!response.ok) return response;
      return {ok:true,async json(){
        const data=await response.json();
        const n=data?.usage?.output_tokens_details?.reasoning_tokens;
        if(Number.isSafeInteger(n)&&n>=0)reasoning=n;
        return data;
      }};
    }});
    let count=report().length;
    for(const c of cases.slice(count,stop)){
      index=count; current={...c,context:inputs[index].context}; started=performance.now();http=null;reasoning=null;configuration=false;
      const result=await ai.suggest(inputs[index]);
      if(afterCommit)afterCommit(c.id);
      const list=report();
      requireState(list.length===index+1,result.code??'missing result');
      count=list.length;
    }
    return count;
  } finally {ai?.close();db?.close();guard.close();}
}

export function mock(version='v1'){
  if (version!=='v2') version='v1';
  return Response.json({status:'completed',usage:{input_tokens:1800,output_tokens:240,output_tokens_details:{reasoning_tokens:120}},
    output:[{content:[{type:'output_text',text:JSON.stringify({version,mode:'clarify',intents:['unknown'],missing:['intent'],targets:[],changes:[]})}]}]});
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const args=process.argv.slice(2);
  if(args[0]==='--batch'){
    const [,batch,...flags]=args;
    const plan=evaluation(batch);
    const runId=batches.get(batch);
    if(!flags.length){
      const path=join(mkdtempSync(join(tmpdir(),'intent55-')),'mock.sqlite');
      createWanderLedger(path).close();
      console.log(await run({path,batch,effort:'low',sha:'offline',fetcher:()=>mock('v2')}),
        'of',plan.all.length,path+'.'+runId+'.json');
    } else {
      const [live,action,confirm]=flags;
      requireState(flags.length===3 && live==='--live' && ['--start','--resume'].includes(action) &&
        confirm==='--confirm='+runId,'explicit batch confirmation required');
      const git=(...args)=>execFileSync('git',args,{encoding:'utf8',cwd:new URL('../../',import.meta.url)}).trim();
      requireState(!git('status','--porcelain'),'use clean checkout');
      const sha=git('rev-parse','HEAD');
      const path=process.env.NONLA_LLM_LEDGER;
      requireState(process.env.NONLA_LLM_MODE==='openai' &&
        path==='/Users/vanducthinh/.nonla-wander/ai-usage.sqlite' && realpathSync(path)===path,'Wander config');
      console.log(await run({path,batch,approval:approved,sha,effort:'low',
        key:process.env.OPENAI_API_KEY,resume:action==='--resume'}));
    }
  } else {
    const v2=args[0]==='--v2';
    if(v2) args.shift();
    requireState(!v2 || !args.length,'v2 offline low only');
    const effort=v2?'low':args[0]==='--effort' ? args.splice(0,2)[1] : 'medium';
    const runId=v2?'intent54v2':namespace(effort);
    const flag=args.join(' ');
    if(!flag){
      const path=join(mkdtempSync(join(tmpdir(),'intent51-')),'mock.sqlite');
      createWanderLedger(path).close();
      console.log(await run({path,effort,v2,sha:'offline',fetcher:()=>mock(v2?'v2':'v1')}),path+'.'+runId+'.json');
    } else {
      requireState(['--live --start','--live --resume'].includes(flag),'invalid flag');
      const git=(...args)=>execFileSync('git',args,{encoding:'utf8',cwd:new URL('../../',import.meta.url)}).trim();
      requireState(!git('status','--porcelain','--untracked-files=no'),'use clean checkout');
      const sha=git('rev-parse','HEAD');
      requireState(process.env.NONLA_LLM_MODE==='openai' && process.env.NONLA_LLM_LEDGER?.startsWith('/'),'Wander config');
      console.log(await run({effort,path:process.env.NONLA_LLM_LEDGER,key:process.env.OPENAI_API_KEY,sha,resume:flag.endsWith('--resume')}));
    }
  }
}
