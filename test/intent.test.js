import test from 'node:test';
import assert from 'node:assert/strict';
import { createWanderAi, createWanderLedger } from '../wander-ai.mjs';
import { intentContext, safeContext, validIntent } from '../public/intent.js';
import { routeChat } from '../public/chat-routing.js';

const context = intentContext({ id:'trip' }, 'tối đa 200k mỗi người lúc 10h');
const agent = { tripId:'trip', turnId:'first', requestId:'req', level:'simple' };
const input = { task:'intent', agent, context, reasoningEffort:'low' };
const cap = { field:'budget', operation:'add', scope:'trip', quote:'200k mỗi người',
  value:'200000', unit:'person', strength:'required' };
const intent = { version:'v1', intents:['change'], mode:'advice', targets:[], changes:[cap], missing:[] };
const reply = (content, extra={}) => Response.json({status:'completed', output:[{content:[content]}],
  usage:{input_tokens:400,output_tokens:100}, ...extra});
function stub(t, fetcher, limit) {
  const ledger = createWanderLedger(':memory:', {limit});
  t.after(() => ledger.close());
  return createWanderAi({mode:'openai',key:'dummy',ledger,fetcher});
}
for (const reasoningEffort of ['low','medium','high']) test('intent snapshot and shared cap '+reasoningEffort, async t => {
  const calls=[];
  const ai=stub(t,async(_,init)=>{
    const b=JSON.parse(init.body);
    calls.push(b);
    assert.equal(b.text.format.strict,true);
    assert.equal(b.text.format.name,'wander_intent_v1');
    assert.equal(b.reasoning.effort,reasoningEffort);
    assert.equal(b.max_output_tokens,900);
    assert.deepEqual(JSON.parse(b.input),JSON.parse(JSON.stringify(context)));
    return calls.length===1 ? new Response(null,{status:429}) : reply({type:'output_text',text:JSON.stringify(intent)});
  });
  const r=await ai.suggest({...input,reasoningEffort});
  assert.deepEqual(r.intent,intent);
  assert.equal(r.usage.attempts,2);
  assert.equal((await ai.suggest({...input,agent:{...agent,turnId:'other'}})).code,'agent-turn');
  assert.equal(calls.length,2);
});
for (const [name,response,n] of [
  ['401',()=>new Response(null,{status:401}),1],['500',()=>new Response(null,{status:500}),2],
  ['timeout',()=>{throw new DOMException('timeout','TimeoutError');},2],
  ['refusal',()=>reply({type:'refusal'}),1],
  ['incomplete',()=>reply({}, {status:'incomplete'}),1],
  ['tokens',()=>reply({}, {status:'incomplete',incomplete_details:{reason:'max_output_tokens'}}),1],
  ['json',()=>reply({type:'output_text',text:'{'}),1],
  ['missing',()=>reply({type:'output_text',text:'{}'}),1],
]) test('intent fails closed '+name,async t=>{
  const r=await stub(t,response).suggest(input);
  assert.equal(r.code,'provider');
  assert.equal(r.usage.attempts,n);
  assert.equal(r.intent,undefined);
});
test('intent scope, sensitive context, ledger and offline',async t=>{
  let count=0;
  const ai=stub(t,()=>{count++;},0);
  assert.equal((await ai.suggest(input)).code,'budget');
  assert.equal((await ai.suggest({...input,agent:{...agent,tripId:'other'}})).code,'input');
  assert.equal((await createWanderAi().suggest(input)).code,'off');
  assert.equal(count,0);
  for(const extra of [{library:[]},{recentTurns:['Cookie: secret']},{userMessage:'x'.repeat(9000)}])
    assert.equal(safeContext({...context,...extra},'trip'),false);
});
test('no invented IDs, ordinals, amounts, times, scope, contradictory or executable payloads',()=>{
  assert.ok(validIntent(intent,context));
  for (const diff of [{execute:true},{mode:'write'},{version:'v2'},{intents:[]},
    {targets:[{kind:'visit',ref:'alien'}]},{targets:[{kind:'option',ref:'1'}]},
    {changes:[cap,{...cap,strength:'excluded'}]}, ...[{value:'999'},{unit:'group'},{unit:'none'},
      {field:'time',unit:'none',quote:'10h',value:'25:00'}].map(x=>({changes:[{...cap,...x}]}))])
    assert.equal(validIntent({...intent,...diff},context),false);
  assert.equal(routeChat('Đừng thêm vào lịch, mình đang hỏi thử thôi.').route,'local');
  assert.equal(routeChat('Quay lại phương án đầu tiên, đổi mỗi giờ ăn').route,'llm_intent');
});
