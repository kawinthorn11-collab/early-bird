import assert from 'node:assert/strict';
import { addDays, todayISO } from '../src/dates';
import { buildWeeklyReview, computeDenaliReadiness } from '../src/denaliReview';
import { emptyProgress, STUDY_ROUND } from '../src/freshStart';
import { rounds } from '../src/microPractice';
import { getPulledNotionNotes, visibleNotionNotes, type PulledNotionItem } from '../src/notion';
import { applyNotionReviews, notionWordReviews } from '../src/notionReviews';
import { tutorContext } from '../src/tutorContext';

const start = new Date(2027,0,12,12,0,0).getTime();
const next = (n:number) => start + n*86400000;
const today = todayISO(start);
const p = emptyProgress();
p.days = Object.fromEntries([-7,-6,-5,-4,-3,-2,-1,0,1].map(n=>[todayISO(next(n)),{done:['exercise'],min:120,xp:10}]));
p.coachMemory = {
  nickname:'PRIVATE',notes:'PRIVATE',recent:'PRIVATE',corrections:true,
  mistakes:[{id:'test',wrong:'PRIVATE',fix:'Would you like a refill?',count:2,pattern:'polite',lastSeen:today},
    {id:'test2',wrong:'PRIVATE',fix:'PRIVATE',count:5,pattern:'PRIVATE',lastSeen:today,resolved:true}],
};
p.practice = Object.fromEntries([0,1].map(n=>['minute-C01/'+todayISO(next(-n)),{
  at:next(-n),date:todayISO(next(-n)),label:'Good morning',spoken:false,response:'PRIVATE',
}]));
const card = { word:'refill',sentence:'PRIVATE',meaning:'Another drink.',own:'PRIVATE',book:'9101',page:1,
  saved:next(-5),at:next(-5),due:today,difficult:true,stage:0 };
p.bookWords={'en-refill':card};
const first = buildWeeklyReview(p,{today});
assert.equal(first.minutes,840);
assert.equal(first.streak,8);
assert.equal(first.stations[2].pct,3,'one distinct minute lesson');
p.b2 = {start:today,eps:{C01:{done:today,best:75}}};
assert.equal(computeDenaliReadiness(p).stations[2].pct,3,'the full lesson and minute lesson count once');
assert.equal(first.mistakes.length,0);
assert.deepEqual(first.words,[{word:'refill',meaning:'Another drink.'}]);
assert.doesNotMatch(JSON.stringify(first),/PRIVATE|Would you like/);
assert.doesNotMatch(JSON.stringify(buildWeeklyReview(p,{today,includeWords:false})),/refill/);
const optedIn=buildWeeklyReview(p,{today,includeCorrections:true});
assert.deepEqual(optedIn.mistakes,[{pattern:'polite',fix:'Would you like a refill?',count:2}]);
assert.doesNotMatch(JSON.stringify(optedIn),/PRIVATE/);
p.coachMemory.corrections = false;
assert.doesNotMatch(JSON.stringify(buildWeeklyReview(p,{today,includeCorrections:true})),/PRIVATE|Would you like/);
p.recall = Object.fromEntries(rounds.slice(0,10).map(r=>[r.id,{date:today,due:today,difficult:false,at:start,stage:0}]));
const score = computeDenaliReadiness(p);
assert.equal(score.chapter,2);
assert.match(tutorContext(p,'',today),/Story chapter: Ch. 2/);
assert.ok(tutorContext(p,'',today).includes(score.overall + '%'));
assert.equal(buildWeeklyReview(p,{today}).readiness,score.overall);

const key=STUDY_ROUND+':word:en-refill';
const row = (day:number, checked=true, override=key):PulledNotionItem=>({
  id:'x',key:override,title:'test',reviewed:checked,note:'',feeling:'',editedAt:new Date(next(day)).toISOString(),
});
for(const item of [row(-6),row(2),row(0,false),row(0,true,'2:word:en-refill'),row(0,true,'3:word:en-missing'),{...row(0),editedAt:'invalid'}]) {
  assert.equal(notionWordReviews(p,[item],start).length,0);
}
assert.equal(notionWordReviews(p,[row(-2)],start)[0].credited,false);
applyNotionReviews(p,[row(0),row(-1),row(0)],start);
const reviewed = () => p.bookWords!['en-refill'] as typeof card;
assert.equal(reviewed().stage,1);
assert.equal(reviewed().due,addDays(today,7));
assert.equal(reviewed().difficult,false);
applyNotionReviews(p,[row(0),row(9)],next(9));
assert.equal(reviewed().stage,1,'a note edit is not a new tick');
applyNotionReviews(p,[row(10,false)],next(10));
applyNotionReviews(p,[row(11)],next(11));
assert.equal(reviewed().stage,2);
assert.equal(reviewed().due,addDays(today,18));
assert.equal(p.xp,0,'no rewards for pulling data');
assert.equal(visibleNotionNotes([row(10,false),row(11)]).length,1);

const storage = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
try {
  const owner = 'lab-user', db = 'db';
  const cache = {owner,db,round:STUDY_ROUND,items:[row(0)]};
  const entries: Record<string,string> = {'eb-signed-in':'1','eb-sync-uid':owner,'eb-notion':JSON.stringify({owner,db,t:'lab'})};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>entries[k]??null}});
  for (const data of [cache.items,{...cache,owner:'other'},{...cache,db:'other'},{...cache,round:1}]) {
    entries['eb-notion-pulled']=JSON.stringify(data);
    assert.deepEqual(getPulledNotionNotes(),[]);
  }
  entries['eb-notion-pulled']=JSON.stringify(cache);
  assert.equal(getPulledNotionNotes().length,1);
  entries['eb-sync-uid']='other';
  assert.deepEqual(getPulledNotionNotes(),[]);
} finally {
  if (storage) Object.defineProperty(globalThis,'localStorage',storage);
  else Reflect.deleteProperty(globalThis,'localStorage');
}
console.log('Denali goals, weekly privacy, time boundaries, account-scoped notes and repeated Notion ticks passed');
