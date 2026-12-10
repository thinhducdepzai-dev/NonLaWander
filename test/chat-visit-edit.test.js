import test from 'node:test';
import assert from 'node:assert/strict';
import { visitEdit } from '../public/chat-visit-edit.js';
import { calendarCommand } from '../public/calendar.js';

test('replacement and clarification use visit IDs, distance and the displayed calendar revision', () => {
  const places = ['cafe', 'old', 'near', 'nearer'].map((id,i) => ({
    id,name:id,lat:21,lon:105+[0,0.05,0.01,0.02][i],icon:i?'food':'coffee',cost:20,
  }));
  const events = ['cafe','old'].map((id,i) => ({id:'visit-'+i,placeId:id,title:id,start:600+540*i,end:660+540*i,category:i?'food':'cafe'}));
  const calendar = { start:480,end:1380,mode:'manual',events };
  const ask = visitEdit('giữ café, đổi chỗ ăn sang quán gần hơn',calendar,places);
  assert.deepEqual(ask.pending.ids,['near','nearer']);
  const selected = visitEdit('Chọn 2',calendar,places,ask.pending);
  assert.equal(selected.command.id,'visit-1');
  const result = calendarCommand(calendar,selected.command,null,Object.fromEntries(places.map(p=>[p.id,p])));
  assert.deepEqual(result.issues,[]);
  assert.equal(result.event.placeId,'nearer');
  assert.deepEqual(result.calendar.events[0],events[0]);
  assert.match(visitEdit('Chọn 2',{...calendar,end:1300},places,ask.pending).reply,/Lịch vừa đổi/);
  const repeated = {...calendar,events:[...events,{...events[0],id:'repeat',start:900,end:950}]};
  const ambiguity = visitEdit('dời café sang 14h',repeated,places);
  assert.deepEqual(ambiguity.pending.ids,['visit-0','repeat']);
  assert.equal(visitEdit('Chọn 2',repeated,places,ambiguity.pending).command.id,'repeat');
});

test('move café finds the stored visit even when the imported branch has a generic category', () => {
  const place = { id: 'imported-giang', name: 'Cà phê Giảng', icon: 'landmark' };
  const event = { id: 'visit-giang', placeId: place.id, title: place.name,
    category: 'sight', start: 840, end: 885 };
  const workshop = { ...event, id: 'visit-workshop', start: 600, end: 660, workshop: { price: 390_000 } };
  const calendar = { events: [workshop, event] };
  assert.deepEqual(visitEdit('dời café sang 15h', calendar, [place]).command,
    { type: 'move', id: event.id, start: 900 });
});

test('minute precision, invalid times before clarification and explicit removal by order', () => {
  const first = { id: 'first', title: 'Giảng', category: 'cafe', placeId: 'a', start: 600 };
  const last = { ...first, id: 'last', start: 840 };
  const calendar = { events: [last, first] };
  for (const time of ['15:30', '15h30', '15 giờ 30']) {
    const ask = visitEdit('dời café sang ' + time, calendar, []);
    const result = visitEdit('Chọn 2', calendar, [], ask.pending);
    assert.deepEqual(result.command, { type: 'move', id: 'last', start: 930 });
  }
  for (const time of ['15h 90', '23:60', '24h']) {
    const result = visitEdit('dời café sang ' + time, calendar, []);
    assert.match(result.reply, /chưa hợp lệ/);
    assert.ok(!result.pending && !result.command);
  }
  assert.equal(visitEdit('bỏ lượt ghé cuối', calendar, []).command.id, last.id);
  assert.equal(visitEdit('bỏ lượt ghé đầu tiên', calendar, []).command.id, first.id);
  assert.equal(visitEdit('bỏ lượt ghé thứ hai?', calendar, []), null);
});

test('chat resolves a referenced branch and clarifies ambiguous visits by name or number', () => {
  const events = ['Giảng', 'Đinh'].map((title, index) => ({
    id: 'visit-' + index, placeId: 'branch-' + index, title, start: 600 + index * 90,
  }));
  const calendar = { events };
  const ask = visitEdit('bỏ chỗ đó', calendar, []);
  assert.deepEqual(ask.pending.ids, events.map(event => event.id));
  for (const answer of ['Đinh', 'Chọn 2']) {
    assert.deepEqual(visitEdit(answer, calendar, [], ask.pending).command, { type: 'remove', id: 'visit-1' });
  }
  assert.equal(visitEdit('dời quán này sang 15:30', calendar, [], null, ['branch-1']).command.id, 'visit-1');
  assert.ok(!visitEdit('bỏ chỗ đó', calendar, [], null, ['absent']).command);
  assert.match(visitEdit('quán này', { events: [] }, []).reply, /Bạn muốn hỏi/);
});

test('replacement destination is scoped to the selected visit, calendar and branch evidence', () => {
  const places = ['Giảng','Đinh'].map((name,i) => ({id:'p'+i,name,icon:'coffee',sources:[{url:'https://example.org/'+i}]}));
  const events = [600,840].map(start => ({id:'v'+start,title:'Giảng',placeId:'p0',start,end:start+45}));
  const calendar = {events};
  const targets = visitEdit('đổi quán này sang chỗ khác',calendar,places);
  const offer = visitEdit('Chọn 2',calendar,places,targets.pending);
  assert.equal(offer.command, undefined);
  const choice = visitEdit('Đinh',calendar,places,offer.pending);
  assert.equal(choice.command.id,'v840');
  assert.equal(choice.command.event.placeId,'p1');
  assert.equal(choice.command.event.start,undefined);
  assert.match(visitEdit('Đinh',{events:[events[1]]},places,offer.pending).reply,/Lịch vừa đổi/);
  assert.match(visitEdit('Chọn 1',calendar,[places[0],{...places[1],sources:[]}],offer.pending).reply,/Dữ liệu địa điểm vừa đổi/);
});
