'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const base='docs/';
const events=fs.readFileSync(base+'events/index.html','utf8');
const robots=fs.readFileSync(base+'robots.txt','utf8');
const sitemap=fs.readFileSync(base+'sitemap.xml','utf8');
assert.ok(events.includes('TriZentro | Hardloopwedstrijden, triatlons en wielerevenementen 2027'),'Search title missing');
assert.ok(events.includes('https://trizentro.com/events/'),'Missing canonical Events URL');
assert.ok(events.includes('"@type":"WebSite"'),'Structured WebSite identity missing');
assert.ok(events.includes('"@type":"Organization"'),'Organization schema missing');
assert.ok(!events.includes('meta name="robots" content="noindex'),'Events must be indexable');
assert.ok(robots.includes('Sitemap: https://trizentro.com/sitemap.xml'),'Incorrect sitemap URL');
assert.ok(!robots.includes('samknook.github.io'),'Old domain must not be promoted');
assert.ok(!sitemap.includes('samknook.github.io'),'Old sitemap URL found');
assert.ok(!sitemap.includes('/raceatlas/wedstrijden/'),'Old race detail URLs found');
for(const {slug} of JSON.parse(fs.readFileSync(base+'ontdek/manifest.json','utf8'))){
 const discovery=fs.readFileSync(base+'ontdek/'+slug+'/index.html','utf8');
 assert.match(discovery,/class="tz-site-header"/,'Discovery page needs shared navigation: '+slug);
 assert.match(discovery,/shared-ui\.css\?v=[a-f0-9]+/,'Discovery page needs the shared theme: '+slug);
 assert.match(discovery,/shared-ui\.js\?v=[a-f0-9]+/,'Discovery page needs the shared footer and navigation: '+slug);
}
const sharedNav=fs.readFileSync(base+'shared-ui.js','utf8');
assert.ok(sharedNav.includes("const isEventDetail=/\\/events\\/wedstrijden\\/"),
 'Individual event pages must be recognized in shared navigation');
assert.ok(sharedNav.includes("active:(isEvents||isEventDetail)&&!isSeason"),
 'Events must be the active tab on race detail pages');

for(const canonical of ["routePath('events/')","routePath('seizoen/')","routePath('account/')","routePath('performance/')","routePath('organisatoren/')"])
 assert.ok(sharedNav.includes(canonical),'Shared nav must use central canonical route '+canonical);
const detailFiles=fs.readdirSync(base+'events/wedstrijden').filter(n=>n.endsWith('.html'));
assert.ok(detailFiles.length>=120&&detailFiles.length<300,'Unexpected verified-only catalogue size');
for(const name of detailFiles)assert.ok(sitemap.includes('<loc>https://trizentro.com/events/wedstrijden/'+name+'</loc>'),'Sitemap missing '+name);
for(const name of ['seizoen','account'])assert.ok(!sitemap.includes('<loc>https://trizentro.com/'+name+'/</loc>'),'Private route must be excluded: '+name);
for(const [oldName,canonical] of [
 ['raceatlas/index.html','events/'],['performance.html','performance/'],
 ['raceatlas/organisatoren.html','organisatoren/']]){
 const old=fs.readFileSync(base+oldName,'utf8');
 assert.ok(old.includes('<meta name="robots" content="noindex,follow">'),'Legacy route must not be indexed: '+oldName);
 assert.ok(old.includes('https://trizentro.com/'+canonical),'Legacy route must point to canonical: '+oldName);
}
for(const oldName of detailFiles.slice(0,5)){
 const legacy=fs.readFileSync(base+'raceatlas/wedstrijden/'+oldName,'utf8');
 assert.ok(legacy.includes('noindex,follow'),'Legacy race page must be noindex: '+oldName);
}
// Every published SportsEvent must have valid startDate; unknown dates stay regular pages.
let richResultEvents=0,ordinaryEventPages=0,trackedRegistrationPages=0;
for(const name of detailFiles){
 const page=fs.readFileSync(base+'events/wedstrijden/'+name,'utf8');
 assert.ok(/<script src="\.\.\/event-save\.js\?v=[\w-]+" defer><\/script>/.test(page),'Detail page must use shared account-aware season: '+name);
 assert.ok(page.includes('account-config.js'),'Detail page missing account configuration: '+name);
 assert.ok(page.includes('TriZentroEventSaveId'),'Detail page missing save event identity: '+name);
 assert.ok(page.includes('/events/?ra_alert='),'Detail page missing direct Inschrijfradar signup: '+name);
 if(page.includes('data-ra-outbound="registration"'))trackedRegistrationPages++;
 assert.ok(!page.includes('data-ra-outbound="registration"')||page.includes('Naar inschrijving ↗'),
  'Tracked signup must have a clearly labeled action: '+name);
 assert.ok(page.includes('href="/events/?event='),'Race detail must open canonical Events calendar: '+name);
 assert.ok(page.includes('href="/performance/"'),'Race detail must open canonical Performance: '+name);
 assert.ok(page.includes('href="/organisatoren/?onderwerp='),'Claim event form must use canonical organizer route: '+name);
 assert.ok(!page.includes('href="../../performance.html"'),'Race detail must not promote legacy Performance URL: '+name);
 assert.ok(!page.includes('href="../?event='),'Race detail must not link to legacy calendar: '+name);

 const ld=[...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
 for(const match of ld){
  const item=JSON.parse(match[1]);
  if(item['@type']!=='SportsEvent')continue;
  richResultEvents++;
  assert.match(item.startDate||'',/^\d{4}-\d{2}-\d{2}$/,'Missing startDate in '+name);
  assert.ok(item.description,'Missing structured description in '+name);
  assert.ok(item.url==='https://trizentro.com/events/wedstrijden/'+name,'SportsEvent schema must use canonical race URL: '+name);
  if(item.location)assert.ok(item.location.address?.addressLocality,'Location address missing for '+name);
 }
 if(ld.length===0)ordinaryEventPages++;
 assert.ok(page.includes('https://trizentro.com/events/wedstrijden/'+name),'Canonical public page mismatch: '+name);
}
assert.ok(richResultEvents>0,'No structured dated events');
assert.ok(ordinaryEventPages>0,'Unknown-date pages should omit Event structured data');
const eventSave=fs.readFileSync(base+'raceatlas/event-save.js','utf8');
assert.ok(eventSave.includes("raceatlas_saved_events"),'Account detail save must use the shared season table');
assert.ok(eventSave.includes("raceatlas-saved-v2"),'Guest detail save must keep legacy local season support');
assert.ok(eventSave.includes("client.auth.getUser()"),'Detail save must resolve authenticated user');
const radar=fs.readFileSync(base+'raceatlas/alerts.js','utf8');
assert.ok(radar.includes("params.get('ra_alert')"),'Radar deep-link handling missing');
assert.ok(radar.includes('/^ra-[0-9]{1,8}$/'),'Radar must validate linked event IDs');
assert.ok(radar.includes('dialog.append(form,notice,emailBox,actions)'),'Radar signup should be shown after instructions');
assert.ok(radar.includes("event.key==='Escape'"),'Radar should close with Escape');
assert.ok(radar.includes('aria-labelledby'),'Radar dialog must expose its heading to screen readers');
assert.ok(radar.includes('getClientRects().length>0'),'Radar keyboard focus trap must ignore hidden controls');
const registrationRadar=fs.readFileSync(base+'raceatlas/intelligence.js','utf8');
assert.ok(registrationRadar.includes('window.RaceAtlasSaved'),'Radar must reflect cloud-backed saved events');
assert.ok(registrationRadar.includes('raceatlas:season-source-change'),'Radar must refresh after login/logout');
assert.ok(registrationRadar.includes('RaceAtlasAlerts.openForEvent'),'Radar must link to per-event signup');
assert.ok(registrationRadar.includes('raIntelPendingList'),'Radar must support saved events with unknown registration dates');
assert.ok(registrationRadar.includes('pendingExpanded'),'Radar must allow viewing beyond the initial 8 saved races');
assert.ok(registrationRadar.includes('pendingMore.addEventListener'),'Show-more control must be interactive');
assert.ok(registrationRadar.includes('candidates.slice(0,8)'),'Radar should keep the initial saved race list concise');
assert.ok(events.includes('.raIntelList,.raIntelPendingList'),'Saved race cards must share the responsive radar grid');

assert.ok(registrationRadar.includes('window.RACEATLAS_EVENTS'),'Pending event follows must use the shared catalogue');
assert.ok(registrationRadar.includes('Inschrijfdatum nog niet bevestigd'),'Radar must not imply unknown opening is confirmed');

assert.ok(!registrationRadar.includes('E-mailmeldingen worden voorbereid'),'Radar must not claim email service is unavailable');
assert.ok(registrationRadar.includes('new Intl.DateTimeFormat'),'Radar should display officially supplied local opening times');
const liveCatalog=fs.readFileSync(base+'raceatlas/index.html','utf8');
assert.ok(liveCatalog.includes('"registrationDate":"2026-11-19"'),'Maastricht registration date missing from catalog');
assert.ok(liveCatalog.includes('Algemene inschrijving opent donderdag 19 november 2026 om 14:00'),'Maastricht registration opening time missing');
// Count only genuinely separate HTTPS registration destinations.
// Several organizer URLs already point to the same registration address;
// rendering a second identical button would mislead athletes and analytics.
const catalogStart=liveCatalog.indexOf('const EVENTS=')+'const EVENTS='.length;
const catalogEnd=liveCatalog.indexOf(';\n',catalogStart);
assert.ok(catalogStart>='const EVENTS='.length&&catalogEnd>catalogStart,'Event catalogue missing');
const trackedCatalog=JSON.parse(liveCatalog.slice(catalogStart,catalogEnd));
const eligibleRegistrationIds=new Set(trackedCatalog.filter(event=>{
 try{
  const registration=new URL(event.registrationUrl);
  const official=new URL(event.officialEventUrl||event.source||'https://www.ironman.com/races');
  return registration.protocol==='https:'&&registration.toString()!==official.toString();
 }catch{return false}
}).map(event=>event.id));
assert.ok(eligibleRegistrationIds.size>0,'Separate verified registration URLs must remain available');
assert.ok(trackedRegistrationPages>=eligibleRegistrationIds.size,
 'Every distinct catalog registration link must have its own measured action');
console.log('Structured events validated: '+richResultEvents+' rich results, '+ordinaryEventPages+' ordinary pages');
console.log('SEO PASS: canonical brand identity, robots, sitemap and '+detailFiles.length+' race pages');

const halfHub=fs.readFileSync(base+'ontdek/halve-marathons-2027/index.html','utf8');
for(const [race, text] of [
 ['CPC Loop Den Haag',/halve marathon uitverkocht/i],
 ['Venloop',/halve marathon is uitverkocht/i],
 ['Stevensloop',/halve marathon is uitverkocht/i],
]){
 const card=halfHub.match(new RegExp('>('+race+')</a>[\\s\\S]*?</li>'))?.[0];
 assert.ok(card,'Expected half-marathon card: '+race);
 assert.match(card,/class="race-entry-note"/);
 assert.match(card,text);
}
const eindhoven=halfHub.match(/>ASML Marathon Eindhoven 2027<\/a>[\s\S]*?<\/li>/)?.[0];
assert.ok(eindhoven);
assert.doesNotMatch(eindhoven,/race-entry-note[^>]*>[^<]*uitverkocht/i);
const heuvelrug='heuvelrug-triathlon-2027-ra-472.html';
const triHub=fs.readFileSync(base+'ontdek/triatlons-2027/index.html','utf8');
const heuvelrugDetail=fs.readFileSync(base+'events/wedstrijden/'+heuvelrug,'utf8');
assert.ok(triHub.includes(heuvelrug),'Heuvelrug must appear in the triathlon hub');
assert.ok(heuvelrugDetail.includes('AGK sprint: 750 m zwemmen / 20 km fietsen / 5 km lopen'));
assert.ok(heuvelrugDetail.includes('18 december 2026'));
assert.ok(heuvelrugDetail.includes('standaard: 1.500 m zwemmen / 40 km fietsen / 10 km lopen'));
assert.ok(heuvelrugDetail.includes('id="saveRace"'));
assert.match(heuvelrugDetail, /href="https:\/\/mijn\.triathlonbond\.nl\/calendar\/events\/4176"[^>]*data-ra-outbound="registration"/);
const cyclingHub=fs.readFileSync(base+'ontdek/wielertochten-2027/index.html','utf8');
for(const [file,opening] of [
 ['ronde-van-de-stelling-van-amsterdam-ra-473.html','januari 2027'],
 ['ronde-van-de-westfriese-omringdijk-ra-474.html','februari 2027'],
]){
 const detail=fs.readFileSync(base+'events/wedstrijden/'+file,'utf8');
 assert.ok(cyclingHub.includes(file));
 assert.ok(detail.includes(opening));
 assert.ok(detail.includes('id="saveRace"'));
 assert.ok(!detail.includes('data-ra-outbound="registration"'),'Do not use the old edition checkout');
}
