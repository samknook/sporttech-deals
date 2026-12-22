#!/usr/bin/env node
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('docs/raceatlas/index.html','utf8');
const start=html.indexOf('function registrationCardStatus(e){');
const end=html.indexOf('function eventCard(e){',start);
assert.ok(start>=0&&end>start,'Status formatter must exist before event cards');
const classify=vm.runInNewContext(html.slice(start,end)+';registrationCardStatus');
test('race card status does not confuse a link with confirmed open registrations',()=>{
 assert.equal(classify({registrationUrl:'https://example.org/register'}).label,'Directe inschrijflink beschikbaar');
 assert.equal(classify({registrationStatus:'open',registrationUrl:'https://example.org/register'}).label,'Inschrijving open volgens bron');
 assert.equal(classify({registrationStatus:'closed',registrationUrl:'https://example.org/register'}).label,'Inschrijving gesloten volgens bron');
 assert.equal(classify({registrationStatus:'sold_out',registrationUrl:'https://example.org/register'}).label,'Uitverkocht volgens bron');
 assert.equal(classify({registrationStatus:'not_open'}).label,'Inschrijving opent later');
 assert.equal(classify({registrationStatus:'mixed'}).label,'Beschikbaarheid verschilt per afstand');
 assert.equal(classify({registrationStatus:'unknown'}).label,'Inschrijfstatus onbekend');
 assert.equal(classify({registrationInfoUrl:'https://example.org/info'}).label,'Officiële inschrijfinfo beschikbaar');
});
test('status badges are rendered on calendar cards with safe escaped labels',()=>{
 const card=html.slice(end,html.indexOf('function renderCards(',end));
 assert.ok(card.includes('registrationState=registrationCardStatus(e)'),'Status must be calculated per card');
 assert.ok(card.includes('raRegistrationStatus--'),'Status styling class must be present');
 assert.ok(card.includes('safe(registrationState.label)'),'Status text must be escaped');
 assert.ok(html.includes('.raRegistrationStatus--closed{'),'Closed status must be visually distinct');
});
test('Amsterdam 2027 keeps the full and half registration routes distinct',()=>{
 const fullPath='tcs-amsterdam-marathon-ra-418.html';
 const halfPath='mizuno-halve-marathon-amsterdam-ra-475.html';
 const full=fs.readFileSync('docs/events/wedstrijden/'+fullPath,'utf8');
 const half=fs.readFileSync('docs/events/wedstrijden/'+halfPath,'utf8');
 assert.match(full,/€ 150,00/);
 assert.match(full,/href="https:\/\/atleta\.cc\/e\/nhIVjqGNPxHl\/tickets"[^>]+>Naar inschrijving/);
 assert.match(half,/De reguliere 21,1 km is uitverkocht/);
 assert.match(half,/href="https:\/\/acties\.kwf\.nl\/event\/tcs-amsterdam-marathon-2027\/home"[^>]+>Voorwaarden KWF-fondsenwerving/);
 assert.doesNotMatch(half,/Naar inschrijving|nhIVjqGNPxHl/);
 assert.ok(full.includes(halfPath));
 assert.ok(half.includes(fullPath));
 assert.ok(full.includes('window.TriZentroEventSaveId="ra-418"'));
 assert.ok(half.includes('window.TriZentroEventSaveId="ra-475"'));
 for(const [hub,path] of [['halve-marathons-2027',halfPath],['marathons-2027',fullPath],['hardloopwedstrijden-noord-holland-2027',halfPath]]){
  assert.ok(fs.readFileSync('docs/ontdek/'+hub+'/index.html','utf8').includes(path),hub);
 }
});
test('Texel beach race is one official listing without a stock or price claim',()=>{
 const f=fs.readFileSync('docs/events/wedstrijden/nk-beachrace-texel-ra-476.html','utf8');
 const catalogue=JSON.parse(fs.readFileSync('docs/app-catalogue.json','utf8')).events;
 const matches=catalogue.filter(e=>e.id==='ra-476'||(/strandrace texel|beachrace texel/i.test(e.name)&&e.date==='2027-01-03'));
 assert.equal(matches.length,1);
 assert.equal(matches[0].date,'2027-01-03');
 assert.match(f,/Ca\. 50 km wedstrijd \/ ca\. 34 km funklasse/);
 assert.match(f,/Paal%209/);
 assert.match(f,/href="https:\/\/beachraces\.eu\/product\/strandrit-texel\/"[^>]+>Officiële website/);
 assert.doesNotMatch(f,/Naar inschrijving|Inschrijving open volgens bron/);
 assert.match(f,/window\.TriZentroEventSaveId="ra-476"/);
});
test('Heuvelrug retains its registration link and distinguishes prices and provisional course',()=>{
 const f=fs.readFileSync('docs/events/wedstrijden/heuvelrug-triathlon-2027-ra-472.html','utf8');
 assert.match(f,/Sprint € 60; standaard € 75 \(exclusief NTB-licentie\)/);
 assert.match(f,/href="https:\/\/heuvelrugtriathlon\.nl\/parcours"[^>]+>Officiële parcourskaarten 2027/);
 assert.match(f,/onder voorbehoud van lokale goedkeuring/);
 assert.match(f,/href="https:\/\/mijn\.triathlonbond\.nl\/calendar\/events\/4176"[^>]+>Naar inschrijving/);
 assert.match(f,/window\.TriZentroEventSaveId="ra-472"/);
 assert.doesNotMatch(f,/Er is nog geen parcourskaart toegevoegd/);
 assert.equal(JSON.parse(fs.readFileSync('docs/app-catalogue.json','utf8')).events.filter(e=>e.id==='ra-472').length,1);
});
