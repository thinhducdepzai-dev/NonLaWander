import test from 'node:test';
import assert from 'node:assert/strict';
import {applyHealth,validateMedia} from '../scripts/explore-health.mjs';
import {readSharedLibrary} from '../public/shared-library.js';
import {createTripStore} from '../public/trips.js';
import {placeById} from '../public/data.js';
import {wallMinute} from '../public/calendar.js';

const id='health-test',p={id,name:'Điểm một',cost:null,duration:40,vibes:[],explore:{}};
const snapshot=state=>applyHealth({places:[structuredClone(p)]},{version:'locked',records:new Map([
  [id,{gallery:[],status:{state,checked:'2026-12-21',recheckAt:'2026-12-25',evidence:[]}}]
])},Date.parse('2026-12-22'));
test('D13 status blocks new discovery without opting into fixtures or rewriting history',async()=>{
  for(const [state,value] of Object.entries({PERMANENTLY_CLOSED:'permanent',POSSIBLY_CLOSED:'uncertain',MOVED:'moved',TEMPORARILY_CLOSED:'temporary'})){
    const s=await readSharedLibrary(async()=>Response.json({version:1,...snapshot(state)}));
    assert.equal(s.testData,false);
    assert.equal(s.places.length,0);
    assert.equal(s.retired[0].unavailable,value);
  }
  const data=new Map();
  const store=createTripStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
  const trip=store.create(),at=t=>wallMinute('2027-01-01',t);
  placeById[id]=p;
  try{
    store.setCalendarRange(trip.id,at('08:00'),at('22:00'));
    store.setCalendarMode(trip.id,'manual');
    const event={id:'v1',placeId:id,title:p.name,category:'sight',start:at('09:00'),end:at('10:00')};
    assert.ok(store.changeCalendar(trip.id,{type:'create',event}).trip);
    const before=store.confirm(trip.id).confirmed;
    placeById[id]=snapshot('PERMANENTLY_CLOSED').retired[0];
    const next={...event,id:'v2',start:at('11:00'),end:at('12:00')};
    assert.ok(store.changeCalendar(trip.id,{type:'create',event:next}).error);
    assert.equal(store.confirm(trip.id),null);
    assert.deepEqual(store.get(trip.id).confirmed,before);
    placeById[id]=snapshot('ACTIVE').places[0];
    assert.ok(store.changeCalendar(trip.id,{type:'create',event:next}).trip);
    assert.deepEqual(store.get(trip.id).confirmed,before);
  }finally{delete placeById[id];}
});
test('D13 rejects unlicensed embed, arbitrary frame and reassigned photo',()=>{
  const link={branch:id,mode:'embed',permission:'embed',terms:'https://example.org/terms',expires:'2027-01-01',url:'https://www.tiktok.com/player/v1/123'};
  validateMedia({id,gallery:[],link},new Set());
  for(const patch of [{permission:''},{url:'https://example.org/video'},{branch:'other'}])
    assert.throws(()=>validateMedia({id,gallery:[],link:{...link,...patch}},new Set()));
  assert.throws(()=>validateMedia({id,gallery:[{branch:'other'}]},new Set()));
});
