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
