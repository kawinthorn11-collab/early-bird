import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import postcss from 'postcss';
import {scalableType} from '../scripts/scalable-type.mjs';
import {backdrop,skyAt,trackFor,songFor,vistas} from '../src/ambience';
import {destinations,tabFor} from '../src/navigation';
import {installation} from '../src/install';
import {isPracticeRoute,studySecond,studySurface} from '../src/studyTimer';
import {reducedMotion} from '../src/motion';

const routes=destinations.flatMap(d=>d.routes);
assert.equal(new Set(routes).size,routes.length);
assert.deepEqual(destinations.map(t=>t.label),['วันนี้','บทเรียน','ฝึกภาษา','ห้องสมุด','ตัวฉัน']);
for(const {path,routes} of destinations){
  for(const id of routes)assert.equal(tabFor(id).path,path,id);
}
const app=readFileSync('src/App.tsx','utf8');
const pages=Array.from(app.matchAll(/case '([^']+)':/g),row=>row[1]);
assert.ok(pages.length>=56);
for(const page of pages)assert.ok(routes.includes(page),page);
assert.equal(tabFor('unknown').path,'');
const appFile=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'));
assert.equal(appFile.id,appFile.start_url);
for(const item of appFile.shortcuts){
  assert.ok(item.url.startsWith('./#/'));
  assert.ok(routes.includes(item.url.slice(4).split('/')[0]));
}
for(const icon of appFile.icons)assert.ok(statSync('public/'+icon.src).size>150);

for(const [hour,expected] of [[0,'aurora'],[4,'aurora'],[5,'dawn'],[8,'dawn'],[9,'day'],[16,'day'],[17,'sunset'],[19,'sunset'],[20,'aurora'],[23,'aurora']] as const){
  const time=new Date(2026,6,17,hour,58,0);
  assert.equal(skyAt(time),expected);
  for(const key of Object.keys(vistas)){
    assert.equal(skyAt(time,key),key);
    assert.ok(statSync('public/'+backdrop(key)).size>4000);
  }
}
for(const month of [0,1,2,10,11])assert.equal(skyAt(new Date(2026,month,7,12,20)),'snow');
// At the same UTC time Anchorage is an hour ahead in the summer.
assert.equal(skyAt(new Date('2026-12-31T06:00:00Z'),'alaska'),'aurora');
assert.equal(skyAt(new Date('2026-01-25T13:15:00Z'),'alaska'),'aurora');
assert.equal(skyAt(new Date('2026-07-25T13:15:00Z'),'alaska'),'dawn');
assert.equal(skyAt(new Date('2026-12-30T18:15:00Z'),'alaska'),'snow');
for(const route of ['#/read/9101/2','/books','/practice/read','/practice/write','/write','/memory','/journal/os'])assert.equal(songFor(route),'sky');
for(const route of ['#/practice/speak','/path/roles','/speak','/lab','/life/interview','/tutor'])assert.equal(songFor(route),'cafe');
for(const route of ['#/ep/T11','/practice/games','/games/orders','/','/path'])assert.equal(songFor(route),'trail');
assert.equal(trackFor({musicTrack:'focus',adaptiveMusic:false},'/books'),'focus');
assert.equal(trackFor({musicTrack:'focus',adaptiveMusic:true},'/books'),'sky');
assert.equal(reducedMotion(),false);

for(const route of ['#/','#/me','#/practice','#/practice/write','#/books','#/life','#/session','#/session/voices','#/memory/guests/setup','#/memory/guests/try/a/b','#/memory/guests/reply/a/b','#/lab/G01/link/bad','#/skills','#/journal/os','#/cinema','#/settings','#/pet','#/tutor/quick','#/couple/other']){
  assert.equal(isPracticeRoute(route),false,route);
  assert.equal(studySecond(route,100,true,true,true),false,route);
}
for(const route of ['#/lab','#/lab/G03','#/lab/G03/ear','#/lab/welcome/ear/listen','#/lab/G01/end/4','#/lab/napkins/link/2','#/lab/G03/stress/0','#/session/short','#/memory/guests','#/memory/guests/try','#/memory/guests/try/napkins','#/memory/guests/reply','#/memory/guests/reply/welcome','#/life/arrival','#/session/run','#/skills/run','#/cinema/window/4','#/read/9101/3','#/couple/demo','#/memory','#/write/welcome']){
  assert.ok(studySurface(route));
  assert.equal(studySecond(route,5000,false,true,true),true);
  assert.equal(studySecond(route,120000,false,true,true),false);
  assert.equal(studySecond(route,Infinity,true,true,true),true);
  assert.equal(studySecond(route,0,true,false,true),false);
  assert.equal(studySecond(route,0,true,true,false),false);
}
assert.equal(studySurface('#/session/short'),'.day-round');
assert.equal(studySurface('#/memory/guests'),'.memory-turn');
assert.equal(studySurface('#/memory/guests/try/napkins'),'.transfer-turn');
assert.match(studySurface('#/lab/napkins/ear/listen'),/ear-practice/);
assert.equal(studySecond('#/books/queue',1,false,true,true),false);
assert.equal(studySecond('#/books/queue',Infinity,true,true,true),true);

// The native install offer is single use. Never infer installation from accepting.
for(const outcome of ['dismissed','accepted','failed','installed'] as const){
  const app=installation(),events:string[]=[];
  let asked=0;
  const leave=app.subscribe(()=>events.push(app.snapshot()));
  assert.equal(app.snapshot(),'manual');
  await app.prompt();
  app.ready(new Event('beforeinstallprompt'));
  assert.deepEqual(events,[]);
  const offer=Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{
    prompt:async()=>{asked++;if(outcome==='failed')throw Error('unavailable')},
    userChoice:Promise.resolve({outcome}),
  });
  app.ready(offer);
  assert.ok(offer.defaultPrevented);
  assert.equal(asked,0);
  const pending=app.prompt();
  if(outcome==='installed')app.installed();
  await Promise.all([pending,app.prompt()]);
  assert.equal(asked,1);
  assert.equal(app.snapshot(),outcome==='accepted'||outcome==='installed'?outcome:'manual');
  assert.deepEqual(events.slice(0,2),['available','prompting']);
  leave();
  app.installed();app.ready(offer);await app.prompt();
  assert.equal(app.snapshot(),'installed');
  assert.equal(asked,1);
}

const source='.entry{font:500 18px/1.5 sans-serif;width:120px;line-height:24px;font-size:clamp(12px,3vw,19px)}@media print{p{font-size:15px}}';
const compile=async name=>(await postcss([scalableType]).process(source,{from:resolve(name)})).css;
const scaled=await compile('src/components/label.css');
assert.match(scaled,/500 1\.125rem\/1\.5/);
assert.match(scaled,/width:120px;line-height:1\.5rem/);
assert.match(scaled,/clamp\(0\.75rem,3vw,1\.1875rem\)/);
assert.match(scaled,/@media print\{p\{font-size:15px/);
assert.equal(await compile('public/pdfjs/reader.css'),source);
console.log('✓ Daily scenes, 5 tabs, adaptive audio, active study, install states and type scale');
