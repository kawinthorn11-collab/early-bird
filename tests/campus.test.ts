import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { catalog, COHORTS, defaultProfile, myPlan, TRACKS, type Track } from '../src/curriculum';
import { nextInCourse, searchPlan } from '../src/campusPlan';
import { loadClass } from '../src/courseFiles';
import { outlines } from '../src/courseOutline';
import { courseFile } from '../src/courses';
import { listeningFor } from '../src/campusListening';
import notes from '../content/campus-listening.json';
import { campusRecording, campusSource, campusUnit } from '../src/campusAudio';
import { emptyProgress } from '../src/freshStart';
import { clozeSentence, exampleKey, saveWord, savedWords } from '../src/reading';
import { activitiesOf } from '../src/notionActivity';
import { findItems } from '../src/searchIndex';

const p=emptyProgress();
const all=new Set<string>();
const seen=new Set<string>();
const ids=new Set<string>();
for (const {code,units} of outlines) {
  const subject=await loadClass(code);
  assert.ok(subject);
  assert.deepEqual(subject,courseFile(code));
  assert.equal(nextInCourse(p,code),units[0].id);
  for (const u of subject.units) {
    assert.equal(nextInCourse(p,code),u.id);
    assert.ok(!ids.has(u.id));
    ids.add(u.id);
    const {entry,answer,sentence,options}=listeningFor(u);
    assert.equal(entry.sentence,sentence);
    assert.ok(u.say.includes(sentence));
    assert.equal(options.length,3);
    assert.equal(new Set(options).size,3);
    assert.ok(!options.includes(sentence));
    assert.ok(!seen.has(sentence),sentence);
    seen.add(sentence);
    const note=notes[u.id as keyof typeof notes];
    assert.equal(options[answer],note.meaning);
    assert.ok(clozeSentence(sentence,entry.word),u.id+' '+entry.word);
    assert.equal(campusSource(entry.scene)?.path,'/course/'+code+'/'+u.id);
    assert.equal(campusUnit(u.id)?.unit.id,u.id);
    for(const line of u.say) {
      const path='public/'+campusRecording(line);
      assert.ok(existsSync(path) && statSync(path).size>1800,path);
      all.add(path);
    }
    saveWord(p,entry);
    saveWord(p,entry);
    const item=p.bookWords?.[exampleKey(entry)];
    assert.ok(item && 'word' in item && item.meaning===entry.meaning);
    item.own='PRIVATE EXAMPLE';
    item.meaning='PRIVATE EDIT';
    p.units[u.id]={done:'2026-12-29',best:83};
  }
  assert.equal(nextInCourse(p,code),units[0].id);
}
assert.deepEqual(Object.keys(notes).sort(),[...ids].sort());
assert.equal(savedWords(p).length,ids.size);
assert.equal(all.size,readdirSync('public/bu').filter(f=>f.endsWith('.webm')).length);
assert.equal(campusSource('diner-23'),undefined);
assert.equal(campusSource('bu-ENL181-U99'),undefined);
assert.equal(campusUnit('constructor'),undefined);
assert.equal(loadClass('unknown'),undefined);
assert.equal(loadClass('../courses/GE011'),undefined);
const events=activitiesOf(p).filter(a=>a.path?.startsWith('/course/'));
assert.equal(events.length,ids.size*2);
assert.equal(new Set(events.map(a=>a.key)).size,events.length);
assert.ok(events.every(a=>campusUnit(a.path!.split('/').pop())?.path===a.path));
assert.equal(JSON.stringify(events).includes('PRIVATE'),false);
for (const c of catalog) assert.ok(findItems(c.code).some(hit=>hit.to==='/course/'+c.code));
assert.equal(findItems('ENL 181')[0].to,'/course/ENL181');
assert.equal(findItems('ตารางเรียน BU')[0].to,'/plan/week');
for(const cohort of COHORTS) for(const track of Object.keys(TRACKS) as Track[]) {
  const terms=myPlan({...defaultProfile(),cohort,track});
  const rows=terms.flatMap(t=>t.items);
  assert.equal(searchPlan(terms,0,'').flatMap(t=>t.rows).length,rows.length);
  for (const t of terms) {
    for(const it of t.items) {
      const code=it.kind==='slot'?it.id:it.code;
      assert.ok(searchPlan(terms,t.year,code).some(result=>result.rows.includes(it)));
      assert.ok(searchPlan(terms,t.year+1,code).every(result=>!result.rows.includes(it)));
      if (it.course) {
        for(const s of [it.course.name_en,it.course.name_th]) {
          assert.ok(searchPlan(terms,0,s).some(result=>result.rows.includes(it)));
        }
      }
    }
  }
}
assert.equal(searchPlan(myPlan(defaultProfile()),0,'เก๑๑๑').length,0);
assert.equal(searchPlan(myPlan(defaultProfile()),1,'ge ๐๑๑')[0].rows[0].course?.code,'GE011');
console.log('BU',ids.size,'listening and saved-word pairs,',all.size,'recordings,',events.length,'review links and all six plans passed');
