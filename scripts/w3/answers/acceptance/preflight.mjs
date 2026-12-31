import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentExplore} from '../../../current-explore.mjs';

const load=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)));
const places=currentExplore(()=>Date.parse('2026-12-21T09:00:00Z')).publicSnapshot().places;
assert.deepEqual(places.map(p=>p.id),load('../../journeys/ids.json'));
const first=load('../cases.json');
const flatten=deck=>[...deck.journeys.flatMap(j=>j.steps),...deck.mock];
const normalize=q=>q.toLowerCase().normalize('NFD').replaceAll('đ','d').replace(/[^a-z0-9]/g,'');
const old=[...first.journeys.flatMap(([,steps])=>steps),...first.mock].map(([q])=>q);
old.push(...flatten(load('../holdout/cases.json')).map(s=>s.q));
const known=new Set(old.map(normalize));
const deck=load('cases.json');
const steps=flatten(deck);
assert.equal(new Set(deck.journeys.map(j=>j.id)).size,8);
assert.equal(deck.journeys.length,8);
assert.deepEqual(deck.mock.map(m=>m.mode).sort(),['ambiguous','conflict','missing','normal','unitless']);
assert.equal(new Set(steps.map(s=>normalize(s.q))).size,steps.length);
for (const {q,source,claims,links} of steps) {
  assert.ok(normalize(q) && !known.has(normalize(q)),q);
  assert.equal(typeof source,'boolean');
  assert.ok(claims.length && claims.every(c=>typeof c==='string' && c.trim()));
  assert.ok(Array.isArray(links));
}
for (const {cards,steps} of deck.journeys) {
  assert.equal(steps.length,3);
  assert.equal(new Set(cards).size,cards.length);
  for (const {refs,links} of steps) {
    for (const i of [...cards,...refs]) assert.ok(Number.isInteger(i) && places[i]);
    for (const [i,type] of links) {
      assert.ok(refs.includes(i));
      const p=places[i];
      assert.ok(({map:p.explore.url,ref:p.explore.reference?.url,threads:p.address,
        fare:p.sandboxEvidence?.find(f=>f.field==='price')?.url,
        quiet:p.explore.features?.find(f=>f.id==='quiet')?.url})[type],type+' @'+i);
    }
  }
}
console.log({fresh:steps.length,previous:old.length,places:places.length});
