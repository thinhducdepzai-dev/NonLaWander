import test from 'node:test';
import assert from 'node:assert/strict';
import { workshopSlot } from '../public/workshop-slot.js';
import { calendarCommand, calendarCosts, wallMinute } from '../public/calendar.js';

test('only a complete branch-sourced dated offer can be proposed and priced as a workshop', () => {
  const url = 'https://example.invalid/workshop';
  const source = {url,note:'Khung công bố 10:00. Cần quán xác nhận chỗ.'};
  const venue = {id:'drop',name:'Drop In',cost:null,duration:90,sources:[source],
    topicEvidence:[{kind:'topic',label:'Lớp pha cà phê trứng',sourceUrl:url}]};
  const query = 'Lớp pha cà phê trứng ngày 18/12/2026 lúc ';
  assert.equal(workshopSlot(query+'10:00',[venue]),null);
  source.note += ' Workshop 2026-12-18 10:00–11:00 · 390.000 ₫/người.';
  assert.equal(workshopSlot(query+'08:00',[venue]),null);
  assert.equal(workshopSlot(query.replace('18/12','19/12')+'10:00',[venue]),null);
  const event = {...workshopSlot(query+'10:00',[venue]),id:'test-slot'};
  const command = {type:'create',event};
  const calendar = {events:[],start:wallMinute('2026-12-18','08:00'),end:wallMinute('2026-12-18','20:00')};
  assert.deepEqual(calendarCommand(calendar,command,400000,{drop:venue}).issues,[]);
  assert.ok(calendarCommand(calendar,command,300000,{drop:venue}).issues.some(i=>i.code==='budget'));
  assert.deepEqual(calendarCosts([event,{id:'coffee',placeId:'drop'}],undefined,{drop:venue}),{total:390000,missingCostCount:1});
});
