#!/usr/bin/env node
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('docs/raceatlas/index.html','utf8');
const start=html.indexOf('const EVENTS=')+'const EVENTS='.length;
const end=html.indexOf(';\n',start);
assert.ok(end>start,'Event catalogue not found');
const events=JSON.parse(html.slice(start,end));
const expected={
 'ra-219':{date:'2027-04-18',name:'RBR Almere 2027',registration:'https://in.njuko.com/rbr--tt-almere-20271786603370440'},
 'ra-214':{date:'2027-04-03',name:'RBR Rotterdam 2027',registration:'https://in.njuko.com/rbr-rotterdam-20271786625155223'}
};
test('verified RBR Almere and Rotterdam dates and direct registration URLs are retained',()=>{
 for(const [id,check] of Object.entries(expected)){
  const race=events.find(x=>x.id===id);
  assert.ok(race,'Missing race '+id);
  assert.equal(race.name,check.name);
  assert.equal(race.date,check.date);
  assert.equal(race.dateEvidence,'official');
  assert.equal(race.registrationUrl,check.registration);
  assert.equal(race.registrationStatus,'link_available');
  assert.equal(race.registrationInfoUrl,'https://live.challenge-family.com/php/trihard.html');
 }
});
test('Almere championship designation applies only to the long course on both public routes',()=>{
 const race=events.find(x=>x.id==='ra-219');
 const label='Kort 5-28-5 km / Lang 10-56-10 km (NK en AGK middenafstand)';
 assert.equal(race.distance,label);
 const detail=fs.readFileSync('docs/events/wedstrijden/rbr-almere-2027-ra-219.html','utf8');
 const hub=fs.readFileSync('docs/ontdek/duatlons-2027/index.html','utf8');
 assert.ok(detail.includes(label));
 assert.ok(hub.includes(label));
 assert.match(detail,/id="saveRace"/);
});
test('Veluwe series lists official date-only pre-entry cutoffs without claiming capacity',()=>{
 for(const [id,date,form,label,path] of [
  ['ra-202','2026-12-16','2026121951075','16 december 2026','run-bike-run-oldebroek-ra-202'],
  ['ra-206','2027-02-03','2027020651075','3 februari 2027','hydro-run-bike-run-nijkerk-2027-ra-206'],
 ]){
  const race=events.find(e=>e.id===id);
  assert.equal(race.registrationStatus,'link_available');
  assert.equal(race.registrationEndDate,date);
  assert.equal(race.registrationUrl,'https://inschrijven.nl/form/'+form+'-nl');
  const html=fs.readFileSync('docs/events/wedstrijden/'+path+'.html','utf8');
  assert.ok(html.includes('t/m '+label));
  assert.ok(html.includes(race.registrationUrl));
  assert.ok(html.includes('mountainbike of gravelbike'));
  assert.ok(html.includes('id="saveRace"'));
 }
});
test('Sittard reuses the existing NK Sprint ID and links to the confirmed organizer',()=>{
 const matches=events.filter(e=>e.id==='ra-153');
 assert.equal(matches.length,1);
 assert.equal(matches[0].date,'2027-04-24');
 assert.equal(matches[0].registrationUrl,'https://mijn.triathlonbond.nl/calendar/events/4229');
 const file='nk-duathlon-sprint-ra-153.html';
 const hub=fs.readFileSync('docs/ontdek/duatlons-2027/index.html','utf8');
 const page=fs.readFileSync('docs/events/wedstrijden/'+file,'utf8');
 assert.ok(hub.includes(file));
 assert.match(page,/Tom Dumoulin Bike Park/);
 assert.match(page,/Stayeren is toegestaan/);
 assert.match(page,/id="saveRace"/);
});
