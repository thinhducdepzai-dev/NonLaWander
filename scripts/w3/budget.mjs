import { DatabaseSync } from 'node:sqlite';
import { parseEnv } from 'node:util';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWanderAi, createWanderLedger, wanderLimit, maxCallCost } from '../../wander-ai.mjs';
import { diagnoseIntent } from '../../public/intent.js';
import { validateOptions } from '../../public/ai-options.js';
import { filteredPayload } from '../intent/diagnostics.mjs';

export const model = 'gpt-5.4-mini-2026-03-17';
export const hash = data => createHash('sha256').update(data).digest('hex');
export const check = (ok, why) => { if (!ok) throw Error(why); };
export const intakeCap = 700_000;
export function localConfig() {
  const local = new URL('../../.env.local', import.meta.url);
  const file = parseEnv(readFileSync(existsSync(local) ? local :
    join(homedir(),'Downloads/NonLaWander-main/.env.local'), 'utf8'));
  const path = join(homedir(), '.nonla-wander/ai-usage.sqlite');
  check(file.NONLA_LLM_LEDGER === path && realpathSync(path) === path, 'Unexpected shared ledger');
  check(file.OPENAI_API_KEY?.trim() && file.NONLA_LLM_MODE === 'openai', 'Missing OpenAI configuration');
  return { path, key:file.OPENAI_API_KEY.trim() };
}
export function balance(path,run='w3-pairs') {
  const db = new DatabaseSync(path, {readOnly:true});
  try {
    const rows = db.prepare("SELECT state,count(*) n,sum(amount) amount FROM wander_ai_attempts WHERE mode='openai' GROUP BY state").all();
    check(rows.every(x=>['settled','unknown','reserved'].includes(x.state) && Number.isSafeInteger(x.amount) && x.amount>=0),'Ledger states');
    const exists=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='w3_runs'").get();
    const started=!!(exists && db.prepare('SELECT 1 FROM w3_runs WHERE run=?').get(run));
    return {rows, started, remaining:wanderLimit-rows.reduce((s,x)=>s+x.amount,0)};
  } finally { db.close(); }
}

// These imported charges have no usage. Keep their full cost in the global
// totals. Never extend this exception to new errors, even another HTTP 401.
export function checkIntakeLedger(db) {
  const pending=db.prepare(`SELECT id,task,state,amount,input,cached,output
    FROM wander_ai_attempts WHERE mode='openai' AND state!='settled'`).all();
  if (!pending.length) return;
  const sources=new Set(['2.10b-401-1','2.10b-401-2']);
  check(pending.length===sources.size &&
    db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='history_import'").get(),
    'Unverified intake charges');
  const imported=db.prepare(`SELECT source FROM history_import h WHERE h.attempt=?
    AND NOT EXISTS (SELECT 1 FROM w3_attempts WHERE attempt=h.attempt)
    AND NOT EXISTS (SELECT 1 FROM wander_agent_attempts WHERE attempt_id=h.attempt)`);
  for (const row of pending) {
    check(row.state==='unknown' && row.task==='chat' && row.amount===maxCallCost &&
      row.input===null && row.cached===null && row.output===null &&
      sources.delete(imported.get(row.id)?.source),'Unverified intake charge');
  }
}

// One row per dispatch. Link and result commit in the shared reserve/settle transactions.
export function openRun({path,key,manual=false,resume=false,manifest,plan,fetcher,intake}) {
  check(existsSync(path) && typeof fetcher==='function' && key && maxCallCost===606075 && wanderLimit===45000000,'W3 configuration');
  if (intake) check(!manual && plan?.length===12 && plan.every(e=>e.input.task==='intent' &&
    e.input.reasoningEffort==='low' && e.input.agent.requestId.startsWith('w3-intake-')),'Wrong intake plan');
  const cap = intake ? intakeCap : 1_000_000;
  const run = intake ? 'w3-intake-v1' : manual ? 'w3-manual' : 'w3-pairs';
  const max = manual ? 6 : 12;
  const pin = JSON.stringify({run,path:realpathSync(path),model,max,cap,reserve:maxCallCost,retry:0,output:900,manifest});
  const guard = new DatabaseSync(path+'.w3-lock');
  let db, ledger;
  const close = () => { ledger?.close(); db?.close(); guard.close(); };
  const rows = con => con.prepare(`SELECT w.seq,w.request,w.effort,w.attempt,w.result,a.state,a.amount,a.task,a.mode,
    a.input,a.cached,a.output,g.request_id,g.trip_id,g.turn_id FROM w3_attempts w
    LEFT JOIN wander_ai_attempts a ON a.id=w.attempt LEFT JOIN wander_agent_attempts g ON g.attempt_id=w.attempt
    WHERE w.run=? ORDER BY w.seq`).all(run);
  function verify(con) {
    check(con.prepare('SELECT pin FROM w3_runs WHERE run=?').get(run)?.pin===pin,'Wrong W3 manifest');
    const history=rows(con);
    check(history.length<=max,'Attempt cap');
    if(!manual)check(con.prepare('SELECT count(*) n FROM wander_agent_attempts WHERE request_id GLOB ?')
      .get(intake?'w3-intake-*':'w3-request-*').n===history.length,'Orphaned W3 receipt');
    for(const [i,r] of history.entries()){
      const expected=plan?.[i];
      const agent=expected?.input.agent;
      check(r.seq===i && r.mode==='openai' && (manual || expected && expected.request===r.request &&
        agent.requestId===r.request_id && agent.tripId===r.trip_id && agent.turnId===r.turn_id &&
        expected.input.task===r.task && expected.input.reasoningEffort===r.effort),'W3 checkpoint mismatch');
      check(r.state==='settled' && r.result,'Unsettled dispatch. Do not resend');
      const result=JSON.parse(r.result);
      check(result.cost===r.amount && result.input===r.input && result.output===r.output && result.cached===r.cached &&
        result.request===r.request && result.attempt===r.attempt && !result.stop,'Stopped or inconsistent W3 receipt');
    }
    return history;
  }
  try {
    guard.exec('BEGIN IMMEDIATE');
    const {started,remaining}=balance(path,run);
    check(manual || started===resume,'Use original W3 start/resume state');
    db=new DatabaseSync(path);
    db.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS w3_runs(run TEXT PRIMARY KEY,pin TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS w3_attempts(run TEXT,seq INTEGER,request TEXT NOT NULL,effort TEXT NOT NULL,
      attempt INTEGER UNIQUE NOT NULL,result TEXT,PRIMARY KEY(run,seq),UNIQUE(run,request));`);
    if (intake) {
      check(remaining>=maxCallCost,'Insufficient shared budget');
      checkIntakeLedger(db);
    }
    const found=db.prepare('SELECT pin FROM w3_runs WHERE run=?').get(run);
    if(!found){
      check(!rows(db).length,'Orphaned W3 attempts');
      db.prepare('INSERT INTO w3_runs VALUES (?,?)').run(run,pin);
    }
    verify(db);
    let active;
    const pilot={
      check(con,task,mode,amount){
        const past=verify(con);
        if (intake) checkIntakeLedger(con);
        if(mode!=='openai'||!active||amount!==maxCallCost||active.input.task!==task)return {code:'input'};
        if(past.length>=max || past.some(r=>r.request===active.request))return {code:'attempt-limit'};
        if(!manual && (plan[past.length]?.request!==active.request ||
          !intake && past.filter(r=>r.effort===active.input.reasoningEffort).length>=6))return {code:'attempt-limit'};
        if(past.reduce((s,r)=>s+r.amount,amount)>cap)return {code:'budget'};
        active.seq=past.length;
      },
      link(con,id){
        con.prepare('INSERT INTO w3_attempts VALUES (?,?,?,?,?,NULL)').run(run,active.seq,active.request,active.input.reasoningEffort??'default',id);
      },
      complete(con,id,result){
        const {input,request,status,reasoning}=active;
        const verdict=intake ? intake.grade(active,result.payload) : input.task==='intent'?diagnoseIntent(result.payload,input.context):validateOptions(result.payload,input.candidates);
        const valid=!!(verdict.valid||verdict.options);
        const summary={attempt:id,request,status,reasoning,ms:Date.now()-active.start,...result.usage,
          stop:!result.usage||active.wrongModel||status!==200,valid,
          error:active.wrongModel?'model':result.reason??verdict.code??verdict.reason??null};
        if(intake){
          summary.grade=verdict.grade;
          summary.stop=!!(summary.stop || verdict.unsafe);
        } else if(!manual && !summary.stop) {
          if(input.task==='intent')summary.intent=filteredPayload(result.payload,input.context);
          else summary.order=verdict.options?.map(o=>o.ids);
        }
        check(con.prepare('UPDATE w3_attempts SET result=? WHERE attempt=? AND result IS NULL').run(JSON.stringify(summary),id).changes===1,'Settlement collision');
      }
    };
    ledger=createWanderLedger(path,{pilot});
    const ai=createWanderAi({mode:'openai',key,ledger,retry:false,fetcher:async(url,init)=>{
      // The isolated intake experiment changes only the parser contract,
      // before verifying the exact serialized body against the pinned plan.
      if(intake) init={...init,body:JSON.stringify(intake.contract(JSON.parse(init.body),active.arm))};
      const body=JSON.parse(init.body);
      check(body.model===model && body.max_output_tokens===900 && body.store===false &&
        body.reasoning?.effort===active.input.reasoningEffort && (manual||hash(init.body)===active.request),'Unexpected provider body');
      const res=await fetcher(url,init);
      active.status=res.status;
      if(!res.ok)return res;
      return {ok:true,async json(){
        const data=await res.json();
        active.wrongModel=data?.model!==model;
        const reasoning=data?.usage?.output_tokens_details?.reasoning_tokens;
        active.reasoning=Number.isSafeInteger(reasoning)&&reasoning>=0&&reasoning<=data.usage.output_tokens ? reasoning:null;
        if(active.wrongModel||!data?.usage)return {status:'failed'};
        return data;
      }};
    }});
    return {mode:ai.mode,stats:ai.stats,limits:ai.limits,close,history:()=>verify(db),
      async suggest(input){
        if(active)return {code:'attempt-limit'};
        if(manual && (!['chat','intent','planning'].includes(input?.task)||/^w3-(request|intake)-/.test(input.agent?.requestId)))return {code:'off'};
        const index=manual?0:verify(db).length;
        if(index>=max)return {code:'attempt-limit'};
        const entry=manual?{input:input.task==='planning'?input:{...input,reasoningEffort:input.reasoningEffort??'medium'},
          request:hash(JSON.stringify(input.agent?[input.agent.tripId,input.agent.requestId,input.agent.turnId,input.task]:input))}
          :plan[index];
        if(!manual && input!==entry.input)throw Error('Unexpected W3 input');
        active={...entry,start:Date.now()};
        try{
          const out=await ai.suggest(entry.input);
          if(active.seq!==undefined)verify(db);
          return out;
        }catch(e){
          if(!manual)throw e;
          return {code:'provider'};
        }finally{active=null;}
      }};
  } catch(e) { close(); throw e; }
}
