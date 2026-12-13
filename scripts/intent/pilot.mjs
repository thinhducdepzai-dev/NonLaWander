import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, existsSync, mkdtempSync, writeFileSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createWanderAi, createWanderLedger, maxCallCost, wanderLimit } from '../../wander-ai.mjs';
import { intentSchema, instructions, validIntent, intentContext } from '../../public/intent.js';
import { routeChat } from '../../public/chat-routing.js';
import { conversationState } from '../../public/conversation-memory.js';

const digest = data => createHash('sha256').update(data).digest('hex');
const locked = 'd0f4c7f6daffd49917626a707eb2a97f9903c1944244e81735dff78dbf4ea509';
const model = 'gpt-5.4-mini-2026-03-17';
const requireState = (ok, reason) => { if (!ok) throw Error(reason); };
const rows = db => db.prepare(`SELECT p.n,p.result,a.id,a.state,a.amount,a.input,a.output,a.task,a.mode
  FROM intent51 p LEFT JOIN wander_ai_attempts a ON a.id=p.attempt ORDER BY p.n`).all();

function checkLimit(db) {
  const list = rows(db);
  if (list.length >= 24) return { code:'attempt-limit' };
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
export function probeCap(path) {
  const ledger=createWanderLedger(path,{pilot:{check:checkLimit,link(){throw Error('cap failed');}}});
  try {return ledger.reserveAttempt('intent','openai',maxCallCost).code;}
  finally {ledger.close();}
}

export async function run({path, resume=false, sha, fetcher, key, stop=24, afterCommit,
  raw=readFileSync(new URL('cases.json',import.meta.url))}) {
  const live = !fetcher;
  requireState(digest(raw)===locked && wanderLimit===45000000 && maxCallCost===606075,'configuration');
  requireState(path && existsSync(path) && sha && (!live || key?.trim()),'missing configuration');
  path=realpathSync(path);
  const manifest=JSON.stringify({path,sha,live,model,effort:'medium',tokens:900,locked,
    schema:digest(JSON.stringify(intentSchema)),instructions:digest(instructions)});
  const cases=JSON.parse(raw);
  const inputs=cases.map(c=>{
    const {trip,message}=c;
    const context=intentContext(trip,message);
    const route=routeChat(message,conversationState(trip),{visits:trip.draft.calendar.events});
    requireState(route.route==='llm_intent' && JSON.stringify(context)===JSON.stringify(c.context),'baseline changed');
    return {task:'intent',context,reasoningEffort:'medium',agent:{tripId:trip.id,requestId:'intent51-'+c.id,
      turnId:'turn-'+c.id,level:['multiple_intents','multiple_constraints'].includes(route.reason)?'multi':'simple'}};
  });
  // A separate SQLite write lock is released by the OS even after SIGKILL.
  if (resume) {
    const probe=new DatabaseSync(path,{readOnly:true});
    try {
      requireState(probe.prepare('SELECT pin FROM intent51_meta').get()?.pin===manifest,'manifest mismatch');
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
      requireState(!db.prepare("SELECT 1 FROM wander_agent_attempts WHERE request_id GLOB 'intent51-[0-9]*'").get(),'existing pilot attempts');
      db.exec('BEGIN IMMEDIATE');
      db.exec('CREATE TABLE intent51_meta(pin TEXT NOT NULL); CREATE TABLE intent51(n INTEGER PRIMARY KEY, attempt INTEGER UNIQUE NOT NULL, result TEXT)');
      db.prepare('INSERT INTO intent51_meta VALUES (?)').run(manifest);
      db.exec('COMMIT');
    }
    const pin = con => requireState(con.prepare('SELECT pin FROM intent51_meta').get()?.pin===manifest,'manifest mismatch');
    pin(db);
    const report=()=> {
      pin(db);
      const count=db.prepare("SELECT count(*) AS n FROM wander_agent_attempts WHERE request_id GLOB 'intent51-[0-9]*'").get().n;
      requireState(count===rows(db).length && count<=24,'attempt mismatch');
      const records=rows(db).map((r,i)=>{
        requireState(r.n===i+1 && r.task==='intent' && r.mode==='openai' && r.amount>=0 && r.amount<=maxCallCost,'ledger mismatch');
        const entry=db.prepare('SELECT trip_id,request_id FROM wander_agent_attempts WHERE attempt_id=?').get(r.id);
        requireState(entry?.trip_id===cases[i].trip.id && entry.request_id==='intent51-'+r.n,'case mismatch');
        const detail=JSON.parse(r.result) ?? {status:'interrupted',fatal:true,http:null,ms:null,reasoning:null,valid:false,intent:null,score:null};
        return {id:r.n,group:cases[i].group,state:r.state,input:r.input,output:r.output,
          spent:r.state==='settled'?r.amount:0,unknown:r.state==='settled'?0:r.amount,...detail};
      });
      requireState(records.reduce((sum,r)=>sum+r.spent+r.unknown,0)<=1000000,'pilot overspend');
      const target=path+'.intent51.json';
      writeFileSync(target+'.tmp',JSON.stringify({manifest:JSON.parse(manifest),records},null,2),{mode:0o600});
      renameSync(target+'.tmp',target);
      requireState(records.every(r=>r.state==='settled' && r.status && !r.fatal),'unresolved or fatal case');
      return records;
    };
    let current,started,http,reasoning,configuration;
    const pilot={
      check(con,task,mode,amount,agent){
        pin(con);
        const blocked=checkLimit(con);
        if(blocked)return blocked;
        requireState(task==='intent' && mode==='openai' && amount===maxCallCost &&
          agent.requestId==='intent51-'+current.id && rows(con).length===current.id-1,'dispatch mismatch');
        return null;
      },
      link(con,id){con.prepare('INSERT INTO intent51(n,attempt) VALUES (?,?)').run(current.id,id);},
      complete(con,id,result){
        const valid=validIntent(result.payload,current.context);
        const intent=valid ? result.payload : null;
        const status=configuration?'configuration':result.reason ?? (valid?'ok':'invalid-intent');
        const fatal=configuration || !http || http!==200 || ['response-read','response-shape'].includes(status);
        const record={status,http,ms:performance.now()-started,reasoning,valid,intent,fatal,
          score:grade(current,intent,current.context)};
        requireState(con.prepare('UPDATE intent51 SET result=? WHERE attempt=? AND result IS NULL')
          .run(JSON.stringify(record),id).changes===1,'settlement mismatch');
      }
    };
    const ledger=createWanderLedger(path,{pilot});
    ai=createWanderAi({ledger,retry:false,mode:'openai',key:live?key:'offline',fetcher:async(url,init)=>{
      const b=JSON.parse(init.body);
      configuration=b.model!==model || b.max_output_tokens!==900 || b.reasoning?.effort!=='medium' ||
        b.text.format.name!=='wander_intent_v1' || !b.text.format.strict || b.instructions!==instructions ||
        JSON.stringify(b.text.format.schema)!==JSON.stringify(intentSchema) || b.input!==JSON.stringify(current.context);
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
      current=c; started=performance.now();http=null;reasoning=null;configuration=false;
      const result=await ai.suggest(inputs[c.id-1]);
      if(afterCommit)afterCommit(c.id);
      const list=report();
      requireState(list.length===c.id,result.code??'missing result');
      count=list.length;
    }
    return count;
  } finally {ai?.close();db?.close();guard.close();}
}

export function mock(){
  return Response.json({status:'completed',usage:{input_tokens:1800,output_tokens:240,output_tokens_details:{reasoning_tokens:120}},
    output:[{content:[{type:'output_text',text:JSON.stringify({version:'v1',mode:'clarify',intents:['unknown'],missing:['intent'],targets:[],changes:[]})}]}]});
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const flag=process.argv.slice(2).join(' ');
  if(!flag){
    const path=join(mkdtempSync(join(tmpdir(),'intent51-')),'mock.sqlite');
    createWanderLedger(path).close();
    console.log(await run({path,sha:'offline',fetcher:mock}),path+'.intent51.json');
  } else {
    requireState(['--live --start','--live --resume'].includes(flag),'invalid flag');
    const git=(...args)=>execFileSync('git',args,{encoding:'utf8',cwd:new URL('../../',import.meta.url)}).trim();
    requireState(!git('status','--porcelain','--untracked-files=no'),'use clean checkout');
    const sha=git('rev-parse','HEAD');
    requireState(process.env.NONLA_LLM_MODE==='openai' && process.env.NONLA_LLM_LEDGER?.startsWith('/'),'Wander config');
    console.log(await run({path:process.env.NONLA_LLM_LEDGER,key:process.env.OPENAI_API_KEY,sha,resume:flag.endsWith('--resume')}));
  }
}
