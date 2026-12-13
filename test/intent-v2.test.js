import test from 'node:test';
import assert from 'node:assert/strict';
import { schema, diagnose, contextV2, instructions } from '../intent-v2.mjs';
import { createWanderAi, createWanderLedger } from '../wander-ai.mjs';
import { run } from '../scripts/intent/pilot.mjs';
import { mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const base={version:'v2',mode:'advice',intents:['search'],targets:[],changes:[],missing:[]};
const constraint=(field,value,quote,unit='none',extra={})=>({
  field,value,quote,unit,operation:'add',scope:'trip',at:'*',strength:'required',...extra
});
const context=msg=>contextV2({id:'trip'},msg);
const check=(msg,change,extra={})=>diagnose({...base,changes:[change],...extra},context(msg));
const rejected=r=>{
  assert.equal(r.valid,false);
  assert.ok(r.code && r.path.startsWith('$') && r.reason);
};

for(const [field,x,q,u] of [
  ['people','2','hai người'],['people','2','hai mẹ con'],['people','2','hai nguoi'],
  ['duration','30','nửa tiếng'],['duration','90','một tiếng rưỡi'],['duration','90','ngồi 90 phút'],
  ['travelTime','15','đi 15 phút'],['distance','1000','1 km'],['distance','1500','1,5 km'],
  ['budget','200000','hai trăm nghìn mỗi người','person'],['budget','100000-200000','100-200k cả nhóm','group'],
  ['time','10:30','mười giờ rưỡi'],['time','19:00','bảy giờ tối'],['period','buổi sáng','buổi sáng'],
  ['before','18:00','trước 18h'],['after','19:00','sau 19h'],['shift','+30','lùi nửa tiếng'],
  ['day','ngày mai','ngày mai'],['window','11:30-13:00','11h30 đến 13h']
]) test('v2 · '+q,()=>{
  assert.deepEqual(check(q,constraint(field,x,q,u)),{valid:true});
  rejected(check(q,constraint(field,'99999',q,u)));
});

test('v2 · units, partial spans, unknown values and fields fail closed',()=>{
  for(const [f,x,q,u,msg] of [
    ['people','2','2 giờ'],['duration','30','30 người'],['distance','1','1,5 km'],
    ['distance','5000','5 km',undefined,'1,5 km'],['budget','200000','200k','group','200k mỗi người'],
    ['budget','200000','200k mỗi người','group'],['time','08:00','buổi sáng'],
    ['time','07:00','bảy giờ',undefined,'bảy giờ tối'],['time','18:00','18h',undefined,'trước 18h'],
    ['attribute','bãi xe','trà nóng'],['amenity','wifi','wifi',undefined,'đọc sách']
  ]) rejected(check(msg??q,constraint(f,x,q,u)));
  rejected(diagnose({...base,write:true},context('thêm')));
});

test('v2 · typed IDs, selected + ordinal, stale references',()=>{
  const c=context('So sánh hai nơi');
  c.conversationContext={...c.conversationContext,focus:'a',order:['a','b'],selected:'grp/0'};
  c.referencedPlaces=['a','b'];
  c.referencedVisits=[{visitId:'visit',placeId:'a'}];
  c.references={session:['s'],day:['d'],evidence:['a/menu']};
  const compare={...base,intents:['compare','source'],targets:[{kind:'selected',ref:'grp/0'},{kind:'option',ref:'2'}]};
  assert.ok(diagnose(compare,JSON.parse(JSON.stringify(c))).valid);
  rejected(diagnose(compare,context('chuyến khác')));
  for(const [kind,ref] of [['trip','trip'],['session','s'],['day','d'],['place','b'],['visit','visit'],['evidence','a/menu'],['optionId','grp/0']]){
    assert.ok(diagnose({...base,targets:[{kind,ref}]},c).valid);
    rejected(diagnose({...base,targets:[{kind,ref:'alien'}]},c));
  }
  for(const [kind,ref] of [['visit','a'],['place','visit'],['option','1'],['option','3']])
    rejected(diagnose({...compare,targets:[compare.targets[0],{kind,ref}]},c));
});

test('v2 · preserve, replace, drop, exclude, ambiguity and authority',()=>{
  const c=context('Thay bơi bằng vẽ, giữ buổi sáng');
  c.activeConstraints=[{field:'goal',value:'Bơi buổi sáng'}];
  assert.ok(diagnose({...base,intents:['change','preserve'],changes:[
    constraint('activity','vẽ','Thay bơi bằng vẽ','none',{operation:'replace'}),
    constraint('period','buổi sáng','giữ buổi sáng','none',{operation:'keep'})
  ]},c).valid);
  c.userMessage='Không cần quán có bánh nữa';
  c.activeConstraints=[{field:'dish',value:'bánh'}];
  const drop=constraint('dish','bánh',c.userMessage,'none',{operation:'drop'});
  assert.ok(diagnose({...base,intents:['change'],changes:[drop]},c).valid);
  const exclude='Không chọn quán có bánh';
  assert.ok(check(exclude,constraint('dish','bánh',exclude,'none',{strength:'excluded'})).valid);
  c.referencedVisits=[{visitId:'v'}];
  const remove={...base,intents:['remove'],mode:'execute',targets:[{kind:'visit',ref:'v'}]};
  for(const userMessage of [c.userMessage,'Bỏ tiêu chí có bánh','Có nên bỏ chỗ này','Nếu bỏ thì sao','Đừng bỏ','Không phải không cần bỏ']){
    rejected(diagnose(remove,{...c,userMessage}));
  }
  assert.ok(diagnose(remove,{...c,userMessage:'Bỏ quán bánh vừa thêm'}).valid);
  assert.ok(diagnose({...base,mode:'preview',intents:['preview','search']},context('Thử tìm quán khác có bánh xem sao')).valid);
});

test('v2 · existing adapter keeps reasoning, isolates raw candidate and never ranks',async()=>{
  let calls=0;
  const ai=createWanderAi({intentVersion:'v2',mode:'openai',key:'mock',retry:false,
    ledger:createWanderLedger(':memory:'),fetcher:async(_,init)=>{
      const b=JSON.parse(init.body);
      assert.deepEqual(b.text.format.schema,schema);
      assert.equal(b.instructions,instructions);
      assert.equal(b.max_output_tokens,900);
      assert.equal(b.reasoning.effort,['low','medium','high'][calls++]);
      return Response.json({status:'completed',usage:{input_tokens:200,output_tokens:50},
        output:[{content:[{type:'output_text',text:JSON.stringify(base)}]}]});
    }});
  try {
    for(const reasoningEffort of ['low','medium','high']){
      const result=await ai.suggest({task:'intent',context:context('Tìm trà'),reasoningEffort,
        agent:{tripId:'trip',turnId:'turn',requestId:reasoningEffort,level:'simple'}});
      assert.equal(result.intent?.mode,'clarify');
    }
    assert.equal(calls,3);
  } finally {ai.close();}
});

test('v2 · offline only, 24 isolated attempts including resume',async()=>{
  await assert.rejects(run({v2:true,effort:'low'}),/offline/);
  const path=join(mkdtempSync(join(tmpdir(),'v2-')),'mock.sqlite');
  createWanderLedger(path).close();
  let calls=0;
  const opts={v2:true,effort:'low',path,sha:'test',fetcher:async()=>{
    calls++;
    return Response.json({status:'completed',usage:{input_tokens:500,output_tokens:100},
      output:[{content:[{type:'output_text',text:JSON.stringify({...base,targets:[{kind:'place',ref:'private-id'}]})}]}]});
  }};
  assert.equal(await run({...opts,stop:5}),5);
  assert.equal(await run({...opts,resume:true}),24);
  assert.equal(await run({...opts,resume:true}),24);
  assert.equal(calls,24);
  const report=readFileSync(path+'.intent54v2.json','utf8');
  assert.ok(!report.includes('private-id'));
  assert.ok(JSON.parse(report).records.every(r=>r.validation.code==='unknown-reference'));
});

test('v2 · rescope requires prior evidence, conflicting bounds cannot pass',()=>{
  const c=context('Chuyển 250k mỗi người sang bữa tối');
  const change=constraint('budget','250000',c.userMessage,'person',{operation:'rescope',scope:'dinner'});
  const v={...base,intents:['change'],changes:[change]};
  rejected(diagnose(v,c));
  c.activeConstraints=[{field:'budget',max:250000,unit:'person',scope:'lunch'}];
  assert.ok(diagnose(v,c).valid);
  rejected(diagnose({...base,changes:[constraint('time','19:00','19h'),constraint('before','18:00','trước 18h')]},
    context('19h nhưng trước 18h')));
  rejected(check('2 người cùng nhóm',constraint('budget','2','2 người cùng nhóm','group')));
  rejected(check('Không cần bánh',constraint('dish','bánh','Không cần bánh','none',{strength:'excluded'})));
  rejected(diagnose({...base,mode:'execute',intents:['confirm']},context('Xác nhận')));
});

test('v2 · editing an option does not identify a scheduled visit',()=>{
  const c=context('Đổi thời điểm phương án ba sang 13h10');
  c.conversationContext.order=['a','b','c'];
  const v={...base,intents:['change','replace'],mode:'execute',targets:[{kind:'option',ref:'3'}],
    changes:[constraint('time','13:10','13h10','none',{operation:'replace',scope:'item',at:'3'})]};
  assert.ok(diagnose(v,c).valid);
  rejected(diagnose({...v,intents:['move']},c));
  rejected(diagnose({...v,intents:['remove','change']},c));
  const preference={...base,intents:['change'],mode:'execute',
    changes:[constraint('amenity','gửi xe','ưu tiên gửi xe','none',{strength:'preferred'})]};
  assert.ok(diagnose(preference,context('Giờ ưu tiên gửi xe')).valid);
  rejected(diagnose(preference,context('Có nên ưu tiên gửi xe?')));
});
