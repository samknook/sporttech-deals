'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=path.resolve(__dirname,'..','docs','raceatlas');
const page=fs.readFileSync(path.join(base,'index.html'),'utf8');
const detail=fs.readFileSync(path.join(base,'details.js'),'utf8');
const alerts=fs.readFileSync(path.join(base,'alerts.js'),'utf8');
const dataset=JSON.parse(page.slice(page.indexOf('const EVENTS=')+13,page.indexOf(';\nwindow.RACEATLAS_EVENTS')));
const code=(page.match(/<script>([\s\S]*?)<\/script>/)||[])[1]||'';
function sourceFunction(name){
 const i=code.indexOf('function '+name+'(');
 assert.ok(i>=0,name+' must exist');
 const brace=code.indexOf('{',i);let depth=0,j=brace;
 for(;j<code.length;j++){if(code[j]==='{')depth++;else if(code[j]==='}'){depth--;if(depth===0)break}}
 return code.slice(i,j+1);
}
const normalize=new Function(sourceFunction('searchNormalized')+';return searchNormalized')();
const isDuo=new Function(sourceFunction('isDuathlon')+';return isDuathlon')();
test('The base catalogue covers all three sports and each race has a unique ID',()=>{
 for(const sport of ['Hardlopen','Triatlon','Fietsen']){
  assert.ok(dataset.some(e=>e.sport===sport||(sport==='Fietsen'&&e.sport==='Wielrennen')),sport);
 }
 for(const event of dataset)assert.match(event.id,/^ra-\d+$/);
 assert.equal(new Set(dataset.map(e=>e.id)).size,dataset.length);
});
test('Search ignores case, diacritics, dash and extra spaces',()=>{
 assert.equal(normalize('  ÉGMOND–AAN ZEE  '),normalize('egmond–aan zee'));
 assert.equal(normalize('  Ronde  van Noord-Holland '),'ronde van noord holland');
});
test('Triathlons are not confused with duathlon or run-bike-run',()=>{
 assert.equal(isDuo({name:'Run Bike Run Pijnacker',discipline:'Duatlon'}),true);
 assert.equal(isDuo({name:'NK Duathlon Sprint',discipline:'Duathlon'}),true);
 assert.equal(isDuo({name:'IRONMAN 70.3 Westfriesland',discipline:'Middenafstand'}),false);
});
test('Favourites quick filter and alerts are linked to event cards',()=>{
 assert.match(page,/data-quick="saved"/);
 assert.match(page,/quick==='saved'&&saved.includes\(e.id\)/);
 assert.match(page,/RaceAtlasAlerts\?\.syncButtons/);
 assert.match(alerts,/openForEvent\(id\)/);
 assert.match(detail,/Meldingen instellen/);
});
test('Fees, signup dates and official fee source appear only in details',()=>{
 assert.doesNotMatch(page.slice(page.indexOf('function eventCard('),page.indexOf('function renderCards(')),/priceEur|registrationDate/);
 assert.match(detail,/Inschrijfprijs/);
 assert.match(detail,/Opening inschrijving/);
 assert.match(detail,/Bron prijs:/);
});

test('Missing source links are never silently replaced by generic calendars',()=>{
 const fn=sourceFunction('source');
 assert.match(fn,/e\.source\|\|null/);
 const card=page.slice(page.indexOf('function eventCard(e)'),page.indexOf('function renderCards('));
 assert.doesNotMatch(card,/raSourceMissing/); // Sources belong in details, not on overview cards.
 assert.match(card,/eventUrl&&eventUrl!==registrationUrl\?/);
 assert.match(card,/href="'\+safe\(eventUrl\)/);
 assert.doesNotMatch(fn,/fietssport\.nl|triathlonbond\.nl|hardlopen\.nl/);
});
test('Data-quality summary is derived from records and source evidence',()=>{
 const quality=fs.readFileSync(path.join(base,'gegevenskwaliteit.html'),'utf8');
 assert.match(page,/href="\/raceatlas\/gegevenskwaliteit\.html"/);
 assert.match(quality,/raceatlas_quality_overview/);
 assert.match(quality,/records\.filter\(r=>r\.date_confidence==='official'\)\.length/);
 assert.match(quality,/records\.filter\(r=>r\.organizer_link_status==='missing'\)\.length/);
 assert.match(detail,/specifieke bronlink/);
});
test('Registration-page filter only matches an actual registration link',()=>{
 const fn=sourceFunction('hasRegistrationPage');
 const hasLink=new Function(fn+';return hasRegistrationPage')();
 assert.equal(hasLink({registrationStatus:'sold_out'}),false);
 assert.equal(hasLink({registrationStatus:'link_available'}),false);
 assert.equal(hasLink({registrationUrl:'https://example.org/register'}),true);
});

test('All RaceAtlas events have a linked named event, club, or calendar source',()=>{
 for(const e of dataset)assert.match(e.officialEventUrl||e.source,/^https:\/\/[^/]+/,'Missing source for '+e.name);
});
test('Opening dates, price values and currency metadata are coherent',()=>{
 for(const e of dataset){
  if(e.registrationDate)assert.match(e.registrationDate,/^20\d{2}-\d{2}-\d{2}$/);
  if(e.registrationEndDate)assert.match(e.registrationEndDate,/^20\d{2}-\d{2}-\d{2}$/);
  if(e.priceEur!==undefined)assert.ok(Number.isFinite(e.priceEur)&&e.priceEur>=0,e.name);
  if(e.priceAmount!==undefined){assert.ok(Number.isFinite(e.priceAmount)&&e.priceAmount>=0,e.name);assert.match(e.priceCurrency,/^[A-Z]{3}$/)}
 }
});
test('Known London weekend and unconfirmed Groningen date are represented without false precision',()=>{
 const london=dataset.find(e=>e.name==='London Marathon');
 assert.equal(london.eventStartDate,'2027-04-24');
 assert.equal(london.date,'2027-04-25');
 const groningen=dataset.find(e=>e.name==='4 Mijl van Groningen');
 assert.equal(groningen.date,null);assert.equal(groningen.expectedMonth,'10');
});
test('Race detail shows different pricing models and enrollment windows',()=>{
 assert.match(detail,/priceCurrency/);
 assert.match(detail,/priceNote/);
 assert.match(detail,/registrationEndDate/);
 assert.match(detail,/eventStartDate/);
 assert.match(detail,/statuses=/);
});

test('New search matches words in any order and ignores punctuation',()=>{
 const fn=sourceFunction('searchMatches');
 const matches=new Function(sourceFunction('searchNormalized')+';'+fn+';return searchMatches')();
 const event={name:'Egmond Halve Marathon',place:'Egmond aan Zee',distance:'21,1 km',discipline:'Weg',country:'Nederland'};
 assert.equal(matches(event,normalize('marathon egmond')),true);
 assert.equal(matches(event,normalize('EGMOND  21,1')),true);
 assert.equal(matches(event,normalize('triathlon egmond')),false);
});
test('Upcoming is enabled on first load and active filters can be removed',()=>{
 assert.match(page,/id="future" type="checkbox" checked/);
 assert.match(page,/id="raActiveFilters"/);
 assert.match(page,/function renderActiveFilters/);
 assert.match(page,/Verwijder filter/);
 assert.match(page,/Wis filters en bekijk alle evenementen/);
});

test('Calendar exports only verified events and correctly handles multi-day races',()=>{
 const confirmed=sourceFunction('isConfirmedEventDate');
 const fn=new Function(confirmed+';return isConfirmedEventDate')();
 assert.equal(fn({date:'2027-06-20',dateEvidence:'official'}),true);
 assert.equal(fn({date:'2027-06-20',dateEvidence:'calendar'}),false);
 assert.equal(fn({date:'2027-06-20',status:'source'}),false);
 assert.equal(fn({date:null,dateEvidence:'official'}),false);
 assert.match(page,/EVENTS\.filter\(e=>saved\.includes\(e\.id\)&&isConfirmedEventDate\(e\)\)/);
 assert.match(page,/e\.eventStartDate&&\/\^20/);
 assert.match(page,/Officiële wedstrijddatum op moment van export/);
});
test('Calendar reminders never treat unconfirmed dates as verified',()=>{
 assert.match(alerts,/event\.dateEvidence==='official' && settings\.date/);
 assert.match(alerts,/event\.eventStartDate/);
 assert.match(alerts,/geen kalenderherinnering/);
});

test('Mobile bottom navigation is wired to event discovery, filters and saved races',()=>{
 assert.match(page,/id="raMobileExplore"/);
 assert.match(page,/id="raMobileFilters"/);
 assert.match(page,/id="raMobileSaved"/);
 assert.match(page,/\$\('raMobileFilters'\)\.onclick=/);
 assert.match(page,/\$\('raMobileSaved'\)\.onclick=/);
 const css=fs.readFileSync(path.join(base,'sport-edition.css'),'utf8');
 assert.match(css,/\.raMobileNav/);
 assert.match(css,/safe-area-inset-bottom/);
});

test('Personal recommendations are based on genuinely verified dates and respect sports and spacing',()=>{
 const fn=new Function('EVENTS',
  sourceFunction('localIsoDate')+';'+sourceFunction('distanceHint')+';'+sourceFunction('recommendedSeasonEvents')+';return recommendedSeasonEvents')(
  [
   {id:'ra-1000',date:'2027-04-18',dateEvidence:'official',name:'A Run',sport:'Hardlopen',distance:'21,1 km',country:'Nederland',region:'Noord-Holland'},
   {id:'ra-1001',date:'2027-06-20',dateEvidence:'official',name:'B Run',sport:'Hardlopen',distance:'21 km',country:'Nederland',region:'Noord-Holland'},
   {id:'ra-1002',date:'2027-06-21',dateEvidence:'official',name:'C Run',sport:'Hardlopen',distance:'21 km',country:'Nederland',region:'Noord-Holland'},
   {id:'ra-1003',date:'2027-05-18',dateEvidence:'historical_month',name:'Unconfirmed',sport:'Hardlopen',distance:'21 km'},
   {id:'ra-1004',date:'2027-06-20',dateEvidence:'official',name:'Bike',sport:'Fietsen',distance:'100 km'}
  ]);
 const my=[{id:'my-1',date:'2027-06-20',dateEvidence:'official',name:'My race',sport:'Hardlopen',distance:'21,1 km',country:'Nederland',region:'Noord-Holland'}];
 const picks=fn(my,new Date(2026,10,11));
 assert.equal(picks[0].id,'ra-1000');
 assert.equal(picks.some(e=>e.id==='ra-1003'),false);
 assert.equal(picks.some(e=>e.id==='ra-1004'),false);
 assert.equal(picks[0].recommendReason,'Dezelfde sport als jouw seizoen');
});
test('Registration monitor never claims open-now from a bare event link',()=>{
 const insight=new Function(sourceFunction('dateLabel')+';'+sourceFunction('registrationInsight')+';return registrationInsight')();
 assert.match(insight({registrationUrl:'https://example.org'},'2026-11-11').title,/Inschrijfpagina vermeld/);
 assert.equal(insight({registrationStatus:'mixed',registrationStatusNote:'Half uitverkocht'},'2026-11-11').kind,'attention');
 assert.match(insight({registrationEndDate:'2026-11-18'},'2026-11-11').title,/over 7 dagen/);
 assert.match(insight({registrationDate:'2027-05-01'},'2026-11-11').title,/inschrijfopening/);
 assert.equal(insight({},'2026-11-11').kind,'unknown');
 assert.match(page,/id="raRegistrationList"/);
 assert.match(page,/function renderRegistrationWatch/);
});
test('Personal season shows next officially confirmed race without treating estimates as exact dates',()=>{
 const milestone=new Function(sourceFunction('upcomingSeasonMilestone')+';return upcomingSeasonMilestone')();
 const items=[{id:'estimate',date:'2027-02-10',dateEvidence:'historical_month'},{id:'real',date:'2027-04-18',dateEvidence:'official'}];
 const next=milestone(items,'2027-04-10');
 assert.equal(next.event.id,'real');
 assert.equal(next.days,8);
 assert.equal(milestone([{id:'estimate',date:'2027-02-10',dateEvidence:'historical_month'}],'2027-01-01'),null);
 assert.match(page,/id="raNextRace"/);
 assert.match(page,/id="raSeasonMilestone"/);
});

test('Registration filters only flag grounded future openings, approaching deadlines or known closure',()=>{
 const fn=new Function(sourceFunction('localIsoDate')+';'+sourceFunction('registrationOpensLater')+';'+sourceFunction('registrationDeadlineSoon')+';return {registrationOpensLater,registrationDeadlineSoon}')();
 assert.equal(fn.registrationOpensLater({registrationDate:'2026-12-01'},'2026-11-11'),true);
 assert.equal(fn.registrationOpensLater({registrationDate:'2026-10-01'},'2026-11-11'),false);
 assert.equal(fn.registrationOpensLater({},'2026-11-11'),false);
 assert.equal(fn.registrationDeadlineSoon({registrationEndDate:'2026-11-30'},'2026-11-11'),true);
 assert.equal(fn.registrationDeadlineSoon({registrationEndDate:'2026-12-30'},'2026-11-11'),false);
 assert.equal(fn.registrationDeadlineSoon({registrationEndDate:'2026-11-01'},'2026-11-11'),false);
 assert.match(page,/value="opening">Inschrijving opent later/);
 assert.match(page,/value="deadline">Deadline binnen 30 dagen/);
 assert.match(page,/value="soldout">Uitverkocht/);
});
test('Account-free season backups are versioned, deduplicated, strict and non-destructive',()=>{
 const funcs=new Function('const myRegistrations={"ra-1":"registered","ra-9":"waitlist"};'+sourceFunction('cleanRegistrationStates')+';'+sourceFunction('buildSeasonBackup')+';'+sourceFunction('parseSeasonBackup')+';return {buildSeasonBackup,parseSeasonBackup}')();
 const backup=funcs.buildSeasonBackup(['ra-1','ra-1','ra-2','<script>'],'2026-11-11T12:00:00.000Z');
 assert.deepEqual(backup.eventIds,['ra-1','ra-2']);
 assert.equal(backup.format,'raceatlas-season');
 assert.equal(backup.version,1);
 assert.deepEqual(backup.registrationStates,{'ra-1':'registered'});
 const imported=funcs.parseSeasonBackup(backup,new Set(['ra-2']));
 assert.deepEqual(imported.ids,['ra-2']);
 assert.equal(imported.unknown,1);
 assert.equal(imported.registrationStates['ra-1'],'registered');
 assert.throws(()=>funcs.parseSeasonBackup({format:'raceatlas-season',version:2,eventIds:['ra-1']},new Set(['ra-1'])));
 assert.throws(()=>funcs.parseSeasonBackup({format:'raceatlas-season',version:1,eventIds:['../secrets']},new Set()));
 assert.match(page,/\[\.\.\.new Set\(\[\.\.\.saved,\.\.\.ids\]\)\]/);
 assert.match(page,/file\.size>256\*1024/);
 assert.match(page,/id="raSeasonFile"/);
});

test('Monthly season planner separates confirmed dates, estimated months and unknown dates',()=>{
 const grouping=new Function(sourceFunction('isConfirmedEventDate')+';'+sourceFunction('sortKey')+';'+sourceFunction('groupSeasonByMonth')+';return groupSeasonByMonth')();
 const grouped=grouping([
  {id:'a',name:'Confirmed',date:'2027-06-20',dateEvidence:'official'},
  {id:'b',name:'Estimated',expectedMonth:'06',expectedYear:'2027'},
  {id:'c',name:'Unknown'}
 ]);
 assert.equal(grouped.length,2);
 assert.equal(grouped[0].key,'2027-06');
 assert.equal(grouped[0].confirmed,1);
 assert.equal(grouped[0].uncertain,1);
 assert.equal(grouped[1].key,'9999-99');
 assert.equal(grouped[1].uncertain,1);
 assert.match(page,/id="raMonthPlannerList"/);
 assert.match(page,/Maand verwacht; exacte datum onbekend/);
 assert.match(page,/renderMonthPlanner\(myEvents\)/);
});
test('Account-free season goals are bounded, persisted locally and tied to saved events',()=>{
 assert.match(page,/GOAL_STORE='raceatlas-season-target-v1'/);
 assert.match(page,/function readSeasonGoal\(\)/);
 assert.match(page,/Number\.isInteger\(n\)&&n>=1&&n<=50/);
 assert.match(page,/localStorage\.setItem\(GOAL_STORE,String\(n\)\)/);
 assert.match(page,/id="raSeasonTarget"/);
 assert.match(page,/id="raGoalProgress"/);
 assert.match(page,/renderSeasonGoals\(myEvents\)/);
 assert.match(page,/items\.filter\(isConfirmedEventDate\)\.length/);
});

test('Registration tracker validates saved event states and excludes unrelated IDs from backups',()=>{
 const clean=new Function(sourceFunction('cleanRegistrationStates')+';return cleanRegistrationStates')();
 assert.deepEqual(clean({'ra-1':'registered','ra-2':'waitlist','ra-3':'planned','ra-4':'hacked','../../bad':'registered'}),{'ra-1':'registered','ra-2':'waitlist','ra-3':'planned'});
 assert.deepEqual(clean(null),{});
 assert.match(page,/id="raMyRegistrationSummary"/);
 assert.match(page,/choice\.addEventListener\('change',\(\)=>setMyRegistrationState/);
 assert.match(page,/REGISTRATION_STORE='raceatlas-registration-tracker-v1'/);
 assert.match(page,/localStorage\.setItem\(REGISTRATION_STORE,JSON\.stringify\(myRegistrations\)\)/);
});
test('Registration date exports include only future sourced exact calendar days, no invented status',()=>{
 const code=sourceFunction('localIsoDate')+';'+sourceFunction('registrationCalendarItems')+';'+sourceFunction('icsEscape')+';'+sourceFunction('registrationIcsText');
 const run=new Function(code+';return {registrationCalendarItems,registrationIcsText}')();
 const events=[
  {id:'ra-1',name:'Race 1',officialEventUrl:'https://example.com/1',registrationDate:'2027-02-01',registrationEndDate:'2027-03-01'},
  {id:'ra-2',name:'Race 2',registrationDate:'2027-02-01'},
  {id:'ra-3',name:'Race 3',officialEventUrl:'https://example.com/3',registrationDate:'2026-01-01'},
  {id:'ra-4',name:'Race 4',registrationInfoUrl:'https://example.com/4',registrationEndDate:'2027-02-20'}
 ];
 const items=run.registrationCalendarItems(events,'2026-11-12');
 assert.equal(items.length,3);
 assert.deepEqual(items.map(x=>x.date),['2027-02-01','2027-02-20','2027-03-01']);
 const text=run.registrationIcsText(items,'2026-11-12T10:00:00.000Z');
 assert.match(text,/BEGIN:VCALENDAR/);
 assert.match(text,/UID:ra-1-opening@raceatlas/);
 assert.match(text,/DTSTART;VALUE=DATE:20270201/);
 assert.match(text,/DTEND;VALUE=DATE:20270202/);
 assert.match(text,/niet live bijgewerkt/);
 assert.match(page,/id="raRegistrationIcs"/);
});

test('Egmond combination searches return both stages while EPE stays cycling-specific',()=>{
 const matches=new Function(sourceFunction('searchNormalized')+';'+sourceFunction('searchMatches')+';return searchMatches')();
 const results=query=>dataset.filter(event=>matches(event,normalize(query))).map(event=>event.id).sort();
 for(const query of ['Egmond combi','JOIN Combiklassement','combiweekend Egmond']){
  assert.deepEqual(results(query),['ra-0','ra-460']);
 }
 assert.ok(results('EPE').includes('ra-460'));
 assert.ok(!results('EPE').includes('ra-0'));
});
