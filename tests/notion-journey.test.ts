import assert from 'node:assert/strict';
import worker from '../worker/index.js';
import {emptyProgress,STUDY_ROUND} from '../src/freshStart';
import {makeReport,weeklySection} from '../src/journeyReport';
import {addDays} from '../src/dates';
import {areas,deckMarkdown,release,validDeck,WEB,type Deck} from '../src/notionDeck';
import {readAdvice,weekPrompt,comparison,weekFacts} from '../src/notionWeek';
import {ACTIVITY_KINDS,acceptsKind,autoAllowed,effectiveKinds} from '../src/notionPolicy';
import {lines} from '../src/voiceLessons';
import {episodeById} from '../src/studyOutline';
import {exampleKey} from '../src/reading';
import type {BookWord} from '../src/types';
import {lifeChapters} from '../src/denaliLife';

const app='https://kawinthorn11-collab.github.io';
const env={APP_ORIGINS:app},day='2026-12-30',stamp=Date.parse(day+'T09:00:00+07:00');
const send=(deck:unknown,extra:Record<string,unknown>={},origin=app)=>worker.fetch(new Request('https://test.local/notion/journey',{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
  body:JSON.stringify({db:'fake-notebook',round:STUDY_ROUND,token:'demo',deck,...extra}),
}),env);
const empty=makeReport(emptyProgress(),day);
assert.equal(empty.sections.length,11);
assert.equal(empty.week.days,0);
assert.ok(!empty.week.comparisons.length);
assert.match(comparison(empty.week),/ยังเทียบ/);
assert.equal(new Set(empty.sections.map(s=>s.id)).size,11);
assert.equal(acceptsKind({},'บทเรียน'),true);
assert.equal(acceptsKind({autoKinds:[]},'คำศัพท์'),false);
assert.equal(autoAllowed({paused:true},'บทเรียน'),false);
assert.equal(autoAllowed({autoKinds:['บทเรียน']},'คำศัพท์'),false);
assert.equal(autoAllowed({autoKinds:['บทเรียน']},'บทเรียน'),true);
assert.equal(autoAllowed({autoKinds:['บทเรียน']},undefined),false);
assert.equal(autoAllowed(null,'คำศัพท์'),false);
assert.deepEqual(effectiveKinds({autoKinds:['foo','คำศัพท์','คำศัพท์']}),['คำศัพท์']);
assert.equal(effectiveKinds({}).length,ACTIVITY_KINDS.length);
const p=emptyProgress();
p.days={[day]:{min:11,xp:23,done:['pair-mission','PRIVATE']},[addDays(day,-6)]:{min:14,done:[],xp:0},[addDays(day,-7)]:{min:45,done:[],xp:0},[addDays(day,1)]:{min:105,done:[],xp:0}};
p.units={'ENL181-U1':{done:day,best:71}};
p.b2={start:day,eps:{G01:{done:day,best:85},T01:{done:day,best:70}}};
p.attempts=[0,1,2,3].map(i=>({q:'PRIVATE'+i,t:stamp,s:'grammar',ok:i===0}));
p.coachMemory={mistakes:[{id:'PRIVATE',pattern:'PRIVATE',wrong:'PRIVATE',fix:'PRIVATE',count:2,lastSeen:day}]};
p.practice={q:{date:day,at:stamp,label:'PRIVATE',spoken:true,response:'PRIVATE'}};
p.books={'9101':{page:3,read:[1,2],at:stamp}};
const card:BookWord={word:'glass',meaning:'a container for water',sentence:'A glass of water, please.',book:'9101',page:2,stage:2,due:day,difficult:true,saved:stamp,at:stamp,own:'PRIVATE'};
p.bookWords={[exampleKey(card)]:card};
p.journey={log:Array.from({length:12},(_,i)=>({
  id:'i'+i,skill:'listen',band:'A2',at:stamp,day:addDays(day,i<6?-8:-2),help:i===11?'hint':'first',ok:i<3||i>5,kind:'check',topic:'PRIVATE',
}))};
p.journey.log.push(
  {id:'self',skill:'speak',at:stamp,day,help:'self',ok:true,kind:'voice',topic:'voice:menus'},
  {id:'skip',skill:'listen',band:'A2',at:stamp,day,help:'skip',ok:true,kind:'check',topic:'PRIVATE'},
  {id:'new',skill:'listen',band:'B2',at:stamp,day,help:'first',ok:false,kind:'check',topic:'PRIVATE'},
  {id:'future',skill:'words',at:stamp,day:addDays(day,1),help:'first',ok:false,kind:'memory',topic:'PRIVATE'},
);
const report=makeReport(p,day),{week,sections}=report;
assert.equal(week.self,1);
assert.equal(week.minutes,25);
assert.equal(week.days,2);
assert.deepEqual(week.misses,[{skill:'form',n:3}]);
assert.equal(week.focus,'form');
assert.equal(week.comparisons.length,1);
assert.equal(week.comparisons[0].previous.first,3);
assert.equal(week.comparisons[0].now.first,5);
assert.equal(week.comparisons[0].change,33);
assert.equal(week.difficult,1);
assert.equal(report.phrase.id,'menus');
assert.notEqual(report.next?.id,'9101');
assert.deepEqual(weekFacts(p,day),week);
const prompt=weekPrompt(week);
assert.doesNotMatch(prompt,/PRIVATE|9101|glass|menus|pair-|ENL181|2026/);
assert.ok(prompt.length<2000);
const validAI={focus:'form',coach:'Pay attention to changes in time.',practice:'Listen to a story and describe what changed.'};
assert.deepEqual(readAdvice(JSON.stringify({...validAI,noise:'PRIVATE'})),validAI);
assert.equal(readAdvice('<html>'),null);
for(const value of [{focus:'constructor'},{coach:'https://example.net/'},{practice:'Your IELTS score is 8.'}])
  assert.equal(readAdvice(JSON.stringify({...validAI,...value})),null);
const ai=weeklySection(week,validAI);
assert.ok(ai.items.some(i=>i.text===validAI.coach));
const all=release(day,sections,areas.map(a=>a[0]));
assert.ok(validDeck(all));
const md=deckMarkdown(all);
assert.equal((md.match(/^## /gm)??[]).length,11);
assert.match(md,/read\/9101\/3/);assert.match(md,/read\/9101\/2/);
assert.match(md,/lab\/menus/);
assert.ok(md.includes(episodeById('G01')!.title_th));
assert.doesNotMatch(md,/PRIVATE|pair-mission/);
assert.equal(validDeck(release(day,sections,[])),false);
const subset=release(day,sections,['grammar','books']);
assert.equal(subset.sections.length,2);
assert.doesNotMatch(JSON.stringify(subset),/PRIVATE|ENL181|lab\/menus|pair-mission|container for water/);
const ids=areas.map(a=>a[0]);
for(const id of ids){
 const one=release(day,sections,[id]);
 assert.equal(one.sections.length,1);assert.equal(one.sections[0].id,id);
 assert.ok(validDeck(one));
}
const variants=[
 null,{}, {...subset,profile:'PRIVATE'}, {...subset,sections:[...subset.sections,...subset.sections]},
 {date:day,sections:[{id:'custom',items:[{text:'PRIVATE'}]}]},
 ...[{text:'ok',personal:'PRIVATE'},{text:'ok',path:'javascript:alert(1)'},{text:'ok',path:'//bad.test'},{text:'ok',path:'/foo?auth=abc'},{text:'ok',path:'/notion-done/secret'},{text:'x'.repeat(321)}].map(item=>({date:day,sections:[{id:'week',items:[item]}]})),
];
const orig=globalThis.fetch;
const pages=new Map<string,string>();
let posted:any,seen=0,fail=false,needsUpgrade=false,updated=0;
try{
 globalThis.fetch=async (url,init)=>{
   const u=String(url),body=JSON.parse(String(init?.body??'{}'));
   assert.ok(u.startsWith('https://api.notion.com/v1/'));
   seen++;
   if(u.endsWith('/query')){
     if(fail)return Response.json({},{status:429,headers:{'Retry-After':'30'}});
     if(needsUpgrade)return Response.json({},{status:400});
     const key=body.filter.rich_text.equals;
     return Response.json({results:pages.has(key)?[{id:pages.get(key)}]:[]});
   }
   if(u.endsWith('/databases/fake-notebook')){
     if(init?.method==='GET')return Response.json({properties:{'บทที่เรียน':{},'วันที่':{},'เสร็จ':{},Streak:{}}});
     assert.equal(init?.method,'PATCH');assert.ok(body.properties['รหัสกิจกรรม']);assert.ok(!body.properties['บทที่เรียน']);
     needsUpgrade=false;updated++;return Response.json({});
   }
   assert.ok(u.endsWith('/pages'));assert.equal(init?.method,'POST');
   assert.doesNotMatch(JSON.stringify(body),/PRIVATE|demo-token/);
   const key=body.properties['รหัสกิจกรรม'].rich_text[0].text.content;
   assert.match(key,/^3:journey:2026-12-30:[a-f0-9]{64}$/);
   posted=body;const id='report-'+(pages.size+1);pages.set(key,id);return Response.json({id});
 };
 for(const invalid of variants)assert.equal((await send(invalid)).status,400);
 assert.equal((await send(all,{token:''})).status,400);
 assert.equal((await send(all,{db:'bad/id'})).status,400);
 assert.equal((await send(all,{},'https://not-the-app.example')).status,403);
 assert.equal((await send(all,{round:0})).status,400);
 assert.equal(seen,0);
 needsUpgrade=true;
 const first=await send(all);
 assert.equal(first.status,200);assert.equal(updated,1);assert.match(first.headers.get('cache-control'),/no-store/);
 assert.deepEqual(await first.json(),{page:'report-1',existing:false});
 assert.equal(posted.children.filter((b:any)=>b.type==='heading_2').length,11);
 assert.ok(posted.children.length<100);
 assert.ok(posted.children.some((b:any)=>b.to_do?.checked===false));
 const links=posted.children.flatMap((b:any)=>b[b.type].rich_text.map((x:any)=>x.text.link?.url).filter(Boolean));
 assert.ok(links.every((s:string)=>s.startsWith(WEB+'/')));
 assert.ok(links.includes(WEB+'/read/9101/3'));
 assert.ok(links.includes(WEB+'/lab/menus'));
 assert.deepEqual(await (await send(all)).json(),{page:'report-1',existing:true});
 assert.equal(pages.size,1);
 const second=await send(subset);
 assert.equal(second.status,200);assert.equal(pages.size,2);
 assert.doesNotMatch(JSON.stringify(posted),/PRIVATE|ENL181|Speaking Practice|container for water/);
 fail=true;
 const busy=await send(all);
 assert.equal(busy.status,429);assert.equal(busy.headers.get('retry-after'),'30');
 assert.equal(pages.size,2);
 fail=false;
 const paths=[...lines.map(l=>'/lab/'+l.id),...lifeChapters.map(l=>'/life/'+l.id)];
 for(let i=0;i<paths.length;i+=70){
   const packet:Deck={date:day,sections:areas.slice(0,10).map(([id],j)=>({id,items:paths.slice(i+7*j,i+7*j+7).map(path=>({text:'Practice',path}))})).filter(s=>s.items.length)};
   assert.equal((await send(packet)).status,200);
 }
}finally{globalThis.fetch=orig}
console.log('My English Journey: 11-area consent, matched checks, source links, private fixtures, schema upgrade and duplicate retry passed');
