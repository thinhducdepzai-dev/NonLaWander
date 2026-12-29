import test from 'node:test';
import assert from 'node:assert/strict';
import { verify } from '../scripts/w3/round3/lock.mjs';
import { report, grade } from '../scripts/w3/round3/score.mjs';

test('W3 round 3 · complete sealed labels, independent coverage and fixed denominator',()=>{
  const {cases,baseline}=verify();
  assert.equal(baseline,'855b99eaad4d911c312ba3c06f3b60f04915b992e136926b89f58df71cba8b1c');
  const result=report(cases,[]);
  assert.deepEqual(result.journeys,[0,40]);
  assert.equal(result.missing.length,67);
  for(const [id,,steps] of cases) {
    const rows=steps.map((_,i)=>({id,step:i+1,checks:{intent:true,policy:true}}));
    const needsAction=steps.some(([,label])=>label.write || label.invalidate);
    assert.equal(report(cases,rows).journeys[0],Number(!needsAction));
    assert.throws(()=>report(cases,rows.concat(rows)),/Duplicate/);
  }
});

test('W3 round 3 · false positives for missing prices and conflicts',()=>{
  const check=(label,text)=>grade(label,{conversation:{}},{text},[{name:'Alpha'},{name:'Beta'}],[]).checks;
  assert.equal(check({count:4},'4 lượt chưa có giá').intent,true);
  assert.equal(check({count:4},'14 lượt chưa có giá').intent,false);
  assert.equal(check({count:4},'4 lượt đã biết giá').intent,false);
  assert.equal(check({conflict:[0,1]},'Alpha trùng giờ').reference,false);
  assert.equal(check({conflict:[0,1]},'Alpha cùng Beta').intent,false);
  assert.equal(check({conflict:[0,1]},'Alpha trùng giờ Beta').reference,true);
});

test('W3 round 3 · a missing proposal and a wrong time never earn approval',()=>{
  const trip={draft:{calendar:{events:[{id:'event',start:1500}]}},conversation:{}};
  const check=()=>grade({write:'move',visit:1,minute:310},trip,{text:''},[],[]).checks;
  assert.equal(check().policy,false);
  const command={type:'move',id:'event',start:1700};
  trip.conversation.proposal={operation:{command}};
  assert.equal(check().time,false);
  assert.equal(check().policy,false);
  command.start=1750;
  assert.equal(check().policy,true);
});
