import test from 'node:test';
import assert from 'node:assert/strict';
import { shadow } from '../scripts/intent/shadow.mjs';
import { validIntent } from '../public/intent.js';

for (const [field,quote,value,accepted] of [
  ['people','Hai người','2',false],['people','Hai mẹ con','2',false],
  ['duration','Nửa tiếng','30',false],['duration','Một tiếng','60',false],
  ['duration','Một tiếng rưỡi','90',false],['distance','1 km','1000',false],
  ['distance','1,5 km','1500',false],['budget','Hai trăm nghìn','200000',true],
  ['time','Mười giờ rưỡi','10:30',true],['time','Bảy giờ tối','19:00',true],
]) test('shadow '+quote,()=>{
  const c={userMessage:quote,conversationContext:{}};
  const change={field,quote,value,operation:'add',scope:'trip',strength:'required',unit:field==='budget'?'person':'none'};
  const v={version:'v1',intents:['plan'],mode:'advice',targets:[],missing:[],changes:[change]};
  assert.equal(validIntent(v,c),accepted);
  assert.equal(shadow(v,c).valid,true);
  assert.equal(shadow(v,{...c,userMessage:quote.normalize('NFD')}).valid,true);
  assert.equal(shadow(v,{...c,userMessage:'chưa rõ'}).valid,false);
  change.value=field==='time'?'18:15':'77';
  assert.equal(shadow(v,c).valid,false);
  if (field==='distance') {
    change.value='1';
    assert.equal(validIntent(v,c),true);
    assert.equal(shadow(v,c).valid,false);
  }
});
