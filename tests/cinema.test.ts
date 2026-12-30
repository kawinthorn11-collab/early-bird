import {readFileSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';
import {emptyProgress} from '../src/freshStart';
import {cardAudio,cardDefinition,cardWord} from '../src/wordAudio';
import {cinemaWord,captionWords,filmSource} from '../src/cinemaLines';
import {cinemaItems,shorts,canWatch,topics,defaultFilters,browseFilms,filmById} from '../src/cinemaShelf';
import {cueAt,forgetViewing,joinCinema,nextLoop,personalSummary,resumeAt,saveViewing,validCinema,validSpan,watchHistory,watchedSteps} from '../src/cinemaProgress';
import {saveWord} from '../src/reading';
import {mergeProgress} from '../src/syncMerge';
import type {WordExample} from '../src/types';

const positive=(path?:string)=>{
  assert.ok(path && path.startsWith('cinema/'),String(path));
  assert.ok(statSync('public/'+path).size>350,path);
};
const p=emptyProgress();
assert.equal(shorts.length,10);
assert.equal(cinemaItems.length,256);
assert.equal(new Set(cinemaItems.map(t=>t.id)).size,256);
assert.equal(new Set(cinemaItems.flatMap(t=>t.note?[t.note.video.id]:[])).size,246);
const filtered=(f:Partial<typeof defaultFilters>)=>browseFilms({...defaultFilters,...f},p,false);
assert.equal(filtered({type:'original'}).length,10);
assert.equal(filtered({type:'course'}).length,246);
assert.equal(filtered({type:'history'}).length,0);
assert.ok(filtered({type:'free'}).length>10);
assert.equal(filtered({type:'free'}).length,cinemaItems.filter(t=>canWatch(t,null)).length);
assert.ok(filtered({q:'ถุงมือ'}).some(t=>t.id==='mittens'));
assert.ok(filtered({type:'short'}).every(t=>t.length<=180));
assert.equal(filtered({level:'B2',type:'original',topic:'stories'})[0].id,'postcard');
assert.ok(!canWatch(cinemaItems.at(-1)!,false));
assert.ok(canWatch(cinemaItems.at(-1)!,true));
for(const topic of topics){
  assert.equal(shorts.filter(t=>t.topics[0]===topic).length,1);
  assert.ok(filtered({topic}).length>3);
}
let checked=0;
const stamp=(v:number)=>new Date(v).toISOString().slice(11,23);
for(const tile of shorts){
  const s=tile.story!;
  positive('cinema/'+s.id+'.mp4');
  positive('cinema/'+s.id+'.webp');
  positive('cinema/lines/'+s.id+'-recap.webm');
  const captions=readFileSync('public/cinema/'+s.id+'.vtt','utf8');
  assert.equal((captions.match(/-->/g)??[]).length,8);
  assert.equal(s.cues.length,8);
  assert.equal(Object.keys(s.terms).length,5);
  assert.ok(canWatch(tile,false));
  const check=(w:WordExample|undefined,i:number)=>{
    assert.ok(w,s.id+' '+i+' word or phrase');
    assert.ok(w.meaning.trim().length>=6);
    assert.doesNotMatch(w.meaning,/[ก-๙]/);
    assert.equal(filmSource(w.scene)?.path,'/cinema/'+s.id+'/'+(i+1));
    positive(cardAudio(w));positive(cardDefinition(w));positive(cardWord(w));checked++;
  };
  for(const [i,c] of s.cues.entries()){
    assert.ok(c.start>=(s.cues[i-1]?.end??0)&&c.end/1000<=tile.length);
    const span={a:c.start/1000,b:c.end/1000};
    assert.ok(validSpan(span,tile.length));
    assert.equal(cueAt(s.cues,span.a),i);
    assert.equal(cueAt(s.cues,span.b),-1);
    assert.ok(captions.includes(stamp(c.start)+' --> '+stamp(c.end)+'\n'+c.line));
    assert.equal(nextLoop(span.b-.2,span,true),'continue');
    assert.equal(nextLoop(span.b,span,true),'repeat');
    assert.equal(nextLoop(span.b,span,false),'pause');
    for(const [word]of c.line.matchAll(captionWords))check(cinemaWord(s,i,word),i);
  }
  for(const key of Object.keys(s.terms)){
    const i=s.cues.findIndex(c=>[...c.line.matchAll(captionWords)].some(m=>m[0].toLowerCase()===key));
    check(cinemaWord(s,i,key),i);
  }
  assert.ok(s.cues[s.phrase.cue].line.toLowerCase().includes(s.phrase.text.toLowerCase()));
  check(cinemaWord(s,s.phrase.cue,s.phrase.text),s.phrase.cue);
}
assert.equal(filmSource('cinema-mittens-0-__proto__'),undefined);
assert.equal(filmSource('cinema-mittens-7-dryer'),undefined);
assert.equal(filmById('constructor'),undefined);
const a=emptyProgress(),b=emptyProgress();
saveWord(a,cinemaWord(shorts[0].story!,2,'dryer')!);
saveWord(a,cinemaWord(shorts[0].story!,2,'dryer')!);
assert.equal(Object.keys(a.bookWords!).length,1);
assert.equal(personalSummary('I am',['I am']).ready,false);
assert.equal(personalSummary('The box is red!!',['The box is red.']).ready,false);
assert.equal(personalSummary('We opened the box together.',['They opened it.']).ready,true);
assert.equal(resumeAt(12,12.05),0);assert.equal(resumeAt(3.1,12),3.1);
assert.equal(validSpan({a:1,b:1.1}),false);assert.equal(validSpan({a:-1,b:2}),false);
const reading={step:1,seconds:6.493,source:'story' as const,loop:{a:1,b:3}};
for(const t of cinemaItems){
  const v={...reading,source:t.story?'story':'youtube',at:100,done:0};
  assert.ok(validCinema({[t.id]:v}),t.id);
  for(const bad of [{step:6},{done:64},{seconds:-1},{loop:{a:8,b:5}},{loop:{a:2,b:4,draft:'private'}},{draft:'private'},{at:null},{cleared:200},{source:'arbitrary'}]){
    assert.equal(validCinema({[t.id]:{...v,...bad}}),false);
  }
}
assert.equal(validCinema({['__proto__']:{...reading,done:0,at:100}}),false);
saveViewing(a,'mittens',reading,0,4);
saveViewing(b,'mittens',{...reading,step:3},2,5);
const union=mergeProgress(a,b);
assert.equal(union.cinema!.mittens.seconds,6.49);
assert.equal(watchedSteps(union.cinema!.mittens.done),2);
assert.equal(watchHistory(union)[0][1].step,3);
assert.deepEqual(joinCinema(a.cinema,b.cinema),joinCinema(b.cinema,a.cinema));
assert.deepEqual(joinCinema(a.cinema,a.cinema),a.cinema);
forgetViewing(a,'mittens',6);
assert.equal(watchHistory(mergeProgress(a,b)).length,0);
assert.equal(Object.keys(a.bookWords!).length,1);
saveViewing(a,'mittens',reading,1,7);
assert.equal(mergeProgress(a,b).cinema!.mittens.done,2);
assert.equal(watchedSteps(63),6);
console.log('✓ Cinema · 256 videos, 80 caption intervals, '+checked+' word/phrase readings, A–B, deletion and resume');
