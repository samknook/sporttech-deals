#!/usr/bin/env node
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('docs/raceatlas/index.html','utf8');
const start=html.indexOf('const EVENTS=')+'const EVENTS='.length;
const end=html.indexOf(';\n',start);
assert.ok(end>start,'Catalogue missing');
const race=JSON.parse(html.slice(start,end)).find(e=>e.id==='ra-0');
test('Egmond 2027 flags both sold-out distances and links to official resale guidance',()=>{
 assert.ok(race,'Egmond race missing');
 assert.equal(race.registrationUrl,undefined);
 assert.equal(race.registrationEndDate,undefined);
 assert.equal(race.registrationInfoUrl,'https://www.egmondhalvemarathon.nl/ticket-resale');
 assert.equal(race.registrationStatus,'sold_out');
 assert.match(race.registrationStatusNote,/halve en kwart marathon zijn uitverkocht/i);
 assert.match(race.registrationStatusNote,/wachtlijst en openbare doorverkoop zijn gesloten/i);
 assert.match(race.registrationStatusNote,/tot en met 9 januari/i);
});
test('Generated Egmond pages give accurate JOIN guidance without a stale entry CTA',()=>{
 const base='docs/events/wedstrijden/';
 const run=fs.readFileSync(base+'egmond-halve-marathon-ra-0.html','utf8');
 const bike=fs.readFileSync(base+'gp-groot-egmond-pier-egmond-ra-460.html','utf8');
 assert.match(run,/href="https:\/\/www\.egmondhalvemarathon\.nl\/ticket-resale"[^>]+>Officiële doorverkoop/);
 assert.doesNotMatch(run,/Naar inschrijving|nhIVGRx4Tk9h/);
 for (const page of [run,bike]) {
  assert.match(page,/Beide loopafstanden zijn uitverkocht en de wachtlijst is gesloten/);
  assert.match(page,/Officiële voorwaarden JOIN Combiklassement/);
  assert.match(page,/href="\/egmond\/">Bekijk en deel het Egmond-weekend/);
 }
});
