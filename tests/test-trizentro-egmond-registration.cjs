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
 assert.match(bike,/href="https:\/\/www\.gpgrootegmondpieregmond\.nl\/parcours"[^>]+>Officieel fietsparcours en detailkaarten/);
 assert.match(bike,/De 38 km starten en finishen op Boulevard Noord/);
 assert.match(bike,/trap bij de Noordpier.*800 m in Wijk aan Zee.*Castricum aan Zee/);
 assert.doesNotMatch(bike,/Er is nog geen parcourskaart toegevoegd/);
 assert.match(run,/href="https:\/\/www\.egmondhalvemarathon\.nl\/halve-marathon"[^>]+>Parcours bij de organisator/);
 for (const page of [run,bike]) {
  assert.match(page,/Beide loopafstanden zijn uitverkocht en de wachtlijst is gesloten/);
  assert.match(page,/Officiële voorwaarden JOIN Combiklassement/);
  assert.match(page,/bij de inschrijving voor het hardlopen ook het vakje voor het JOIN Combiklassement/);
  assert.match(page,/href="\/egmond\/">Bekijk en deel het Egmond-weekend/);
 }
});
test('Egmond landing records a campaign and attributes both race detail pages in the same tab',async()=>{
 const vm=require('node:vm');
 const landing=fs.readFileSync('docs/egmond/index.html','utf8');
 const script=landing.match(/<script src="\/([^"?]+)(?:\?[^"]*)?" defer><\/script>/);
 assert.ok(script,'Campaign landing must load the shared deferred tracker');
 assert.equal(script[1],'raceatlas/tracking.js');
 const tracker=fs.readFileSync('docs/'+script[1],'utf8');
 for(const id of ['ra-0','ra-460']){
  const storage=new Map(), beacons=[];
  function page(search,eventId){
   vm.runInNewContext(tracker,{
    URL,URLSearchParams,Blob,
    window:{TriZentroEventSaveId:eventId},
    location:{hostname:'trizentro.com',search},
    document:{readyState:'complete',visibilityState:'visible',referrer:eventId?'https://trizentro.com/egmond/':'',addEventListener(){}},
    sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    navigator:{sendBeacon:(_,blob)=>{beacons.push(blob);return true;}}
   });
  }
  page('?utm_source=email&utm_medium=outreach&utm_campaign=egmond_qa',undefined);
  page('',id);
  const hits=await Promise.all(beacons.map(async blob=>JSON.parse(await blob.text())));
  assert.deepEqual(hits[0],{eventId:'ra-site',kind:'site_view',channel:'email',campaign:'egmond_qa'});
  assert.deepEqual(hits[2],{eventId:id,kind:'detail_view',channel:'email',campaign:'egmond_qa'});
 }
});
