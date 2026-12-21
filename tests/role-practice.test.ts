import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { episodes } from '../src/b2';
import { rolePath, roleVoice, isDialogue, roleRounds, lineStarter, turnAt } from '../src/dialoguePractice';
import { catalogue, rehearsed, defaultFilter, findRoles, roleTopics } from '../src/roleCatalogue';
import { emptyProgress } from '../src/store';
import { recordPractice } from '../src/reading';
import { activitiesOf } from '../src/notionActivity';
import { asLog } from '../src/notion';
import { isPracticeRoute } from '../src/studyTimer';
import { episodes as outlines } from '../src/studyOutline';
import { courseDraft, freshRun, saveRun } from '../src/courseProgress';
import { findItems } from '../src/searchIndex';

const p=emptyProgress();
const paths=new Set<string>(), prompts=new Set<string>(), sounds=new Set<string>();
const playback=(file:string)=>{
  assert(!sounds.has(file),file);
  assert(statSync('public/'+file).size>1024,file);
  sounds.add(file);
};
assert.equal(isPracticeRoute('#/path/roles'),false);
assert.equal(isPracticeRoute('#/path/roles/browse'),false);
assert.equal(isPracticeRoute('#/path/roles/C01-1?extra'),false);
assert(outlines.every(ep=>!('rehearsals' in ep)));
assert.equal(findItems('สวมบทสนทนา')[0].to,'/path/roles');
let turns=0;
for (const ep of episodes) {
  const scripts=roleRounds(ep);
  const original=ep.scenes.filter(isDialogue);
  assert.equal(scripts.length,original.length||1,ep.id);
  assert.deepEqual(scripts.map(s=>s.key),catalogue.filter(c=>c.stop.id===ep.id).map(c=>c.key));
  saveRun(p,ep.id,freshRun());
  const draft=courseDraft(p,ep.id);
  for (const [i,{scene,brief,key}] of scripts.entries()) {
    const card=catalogue.find(c=>c.key===key)!;
    assert(card?.head && card.topic in roleTopics,key);
    assert.match(card.goal,/[ก-๙]/);
    assert.equal(card.count,scene.turns.length);
    assert.deepEqual(card.names,scene.cast.map(c=>c.name));
    assert.equal(card.head,scene.head);
    assert.equal(card.goal,brief.goal);
    assert(!('answer' in card) && !('extra' in card));
    const path=rolePath(key);
    assert(isPracticeRoute('#'+path));
    paths.add(path);
    if(original.length)assert.equal(scene,original[i]);
    else {
      assert.equal(brief.lines!.length,4);
      assert.notEqual(scene.cast[0].v,scene.cast[1].v);
    }
    for (const [n,[who,text]] of scene.turns.entries()) {
      assert(scene.cast[who]?.name && text.trim(),key);
      if(brief.lines) playback(roleVoice(key,n+1));
      for(const role of scene.cast.keys()){
        assert.deepEqual(turnAt(scene,role,n),{kind:role===who?'speak':'listen',index:n});
      }
      turns++;
    }
    for(const role of scene.cast.keys())assert(scene.turns.some(t=>t[0]===role));
    for(const part of ['extra','answer'] as const) {
      const line=brief[part];
      assert(line.length>10 && line.trim()===line,key);
      assert.doesNotMatch(line,/[ก-๙]/);
      playback(roleVoice(key,part));
    }
    assert(!prompts.has(brief.extra),key);
    prompts.add(brief.extra);
    assert.notEqual(brief.extra,brief.answer);
    assert(!lineStarter(brief.answer).includes(brief.answer));
    const prev=p.xp;
    recordPractice(p,'role-'+key,'private label','private answer',false);
    recordPractice(p,'role-'+key,'private label','private retry',true);
    assert.equal(p.xp,prev+10);
    assert.deepEqual(courseDraft(p,ep.id),draft);
    assert.equal(p.b2?.eps[ep.id],undefined);
  }
}
assert.equal(catalogue.length,250);
assert.equal(turns,1117);
assert.equal(sounds.size,1244);
assert.equal(readdirSync('public/denali/partners').filter(n=>n.endsWith('.mp3')).length,sounds.size);
const logs=activitiesOf(p);
assert.equal(logs.length,paths.size);
assert.equal(logs.length,250);
assert(logs.every(a=>a.kind==='ฝึกใช้ภาษา' && a.path && paths.has(a.path)));
assert.doesNotMatch(JSON.stringify(logs.map(a=>asLog(a,1))),/private/);
const finished=rehearsed(p);
assert.equal(finished.size,250);
const filter=(patch:Partial<typeof defaultFilter>)=>findRoles({...defaultFilter,...patch},finished,3);
assert.equal(filter({status:'free'}).length,3);
assert.equal(filter({status:'done'}).length,250);
assert.equal(filter({status:'new'}).length,0);
assert.equal(filter({q:'ขอเปลี่ยนกะ'})[0].stop.id,'G47');
assert.equal(filter({q:'7'})[0].stop.id,'G03');
assert.deepEqual(filter({q:'t03'}).map(c=>c.key),['T03-1','T03-2']);
assert.equal(filter({q:'T03-2'})[0].head,'Wrong dish');
assert.equal(filter({q:'G03',topic:'work',level:'A2'})[0].head,'Before breakfast');
assert.deepEqual(filter({q:'G03',level:'B2'}),[]);
console.log('✓ Partner practice, media, journal privacy and filters across',paths.size,'scenes and',turns,'turns');
