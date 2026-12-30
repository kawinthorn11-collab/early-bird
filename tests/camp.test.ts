import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { AVATARS, POSES, avatarSrc, companionId, type PetPose } from '../src/avatars';
import { CAMP_MUSIC, TRACKS } from '../src/music';
import { todayISO } from '../src/dates';
import { LESSON_STOPS } from '../src/path';
import { courseVoice, fieldNotes, meaningVoice } from '../src/lessonMedia';
import { minuteLessons, minuteVoice } from '../src/minutePractice';
import { chunkDeck } from '../src/shuffle';
import { EAR_REWARD, finishEar } from '../src/earPractice';
import { emptyProgress } from '../src/store';
import { pantry, grownPoints, feedPet } from '../src/petCare';
import { activitiesOf } from '../src/notionActivity';
import { isPracticeRoute } from '../src/studyTimer';
import { BOOKS, DENALI_STORIES, FIELD_EDITION } from '../src/bookCatalog';
import { defaults, searchBooks } from '../src/bookSearch';
import { bookMark, inkTokens } from '../src/reading';

assert.deepEqual(AVATARS.map(a => a[0]), ['pig','shiba','husky']);
assert.equal(companionId('dog'),'shiba');
assert.equal(companionId('fox'),'shiba');
assert.equal(companionId('unknown'),'pig');
const drawn = new Set<string>();
for (const [id] of AVATARS) {
  assert.equal(companionId(id), id);
  for (const pose of Object.keys(POSES) as PetPose[]) {
    const url = avatarSrc(id,pose);
    const file = readFileSync('public/' + url.slice(url.indexOf('camp/')));
    assert.ok(file.length>3500 && file.toString('ascii',8,12) === 'WEBP', url);
    drawn.add(file.toString('base64'));
  }
}
assert.equal(drawn.size,27);
assert.equal(CAMP_MUSIC.length,3);
for (const song of CAMP_MUSIC) {
  assert.ok(TRACKS[song].name_th);
  assert.ok(statSync('public/camp/'+song+'.mp3').size > 500_000);
}

assert.equal(LESSON_STOPS.length,246);
assert.deepEqual(chunkDeck([]), []);
for (const { id } of LESSON_STOPS) {
  const note = fieldNotes[id], task = minuteLessons[id];
  assert.equal(task.chunks.join(' '),note.line, id);
  assert.equal(task.replyChunks.join(' '),task.reply, id);
  assert.notEqual(note.correct,note.other, id);
  assert.ok(task.replyChunks.length >= 3 && task.replyChunks.length <= 5);
  assert.ok(task.replyChunks.every(x=>x && x.trim() === x));
  assert.notDeepEqual(chunkDeck(task.replyChunks),task.replyChunks, id);
  for (const src of [courseVoice(id),meaningVoice(id),minuteVoice(id,'prompt'),minuteVoice(id,'reply')]) {
    const audio = readFileSync('public/' + src);
    assert.ok(audio.length>1500 && audio.subarray(0,1200).includes('OpusHead'),src);
  }
  assert.ok(isPracticeRoute('#/ear/'+id));
}
const p = emptyProgress();
const today = todayISO();
finishEar(p,'C01');
finishEar(p,'C01');
finishEar(p,'C02');
assert.equal(p.xp,10);
assert.equal(p.days[today].done.filter(k => k === EAR_REWARD).length,1);
assert.deepEqual(activitiesOf(p).filter(a=>a.key.startsWith('ear:')).map(a=>a.path).sort(),['/ear/C01','/ear/C02']);
assert.equal(pantry(p).length,1);
const snack = pantry(p)[0].id;
feedPet(p,[snack,snack,'unknown']);
feedPet(p,[snack]);
assert.equal(pantry(p).length,0);
assert.equal(grownPoints(p),1);
assert.deepEqual(p.pet?.ate,[snack]);

assert.equal(searchBooks(defaults, undefined).length,BOOKS.length);
assert.equal(searchBooks({...defaults,shelf:'recent'},undefined).length,DENALI_STORIES.length+FIELD_EDITION.length);
assert.equal(searchBooks({...defaults,shelf:'denali',level:'A1'},undefined).length,4);
assert.ok(searchBooks({...defaults,q:'การเงิน',level:'A2'},undefined).some(b=>b.id==='9108'));
const inReader=searchBooks({...defaults,shelf:'inline'},undefined);
assert.equal(inReader.filter(b=>b.series!=='journey').length,471);
assert.equal(inReader.filter(b=>b.series==='journey').length,336);
const workshops=searchBooks({...defaults,shelf:'workshop'},undefined);
assert.equal(workshops.length,100);
assert.equal(workshops.filter(b=>b.volume===2).length,50);
assert.ok(workshops.slice(0,50).every(b=>b.volume===2));
const formatGroups=(['picture','text','practice'] as const).map(format=>searchBooks({...defaults,shelf:'workshop',format},undefined));
assert.deepEqual(formatGroups.map(group=>group.length),[15,37,48]);
assert.deepEqual(new Set(formatGroups.flat()),new Set(workshops));
assert.equal(searchBooks({...defaults,shelf:'workshop',format:'picture',q:'Kathy Arbuckle'},undefined).length,2);
assert.ok(searchBooks({...defaults,shelf:'workshop',format:'picture',level:'A1'},undefined).length>8);
assert.equal(searchBooks({...defaults,q:'หนังสือภาพ'},undefined).filter(b=>b.pdf?.document==='picture').length,15);
assert.ok(workshops.every(b=>b.series==='workshop'));
assert.deepEqual(searchBooks({...defaults,shelf:'workshop',q:'deductions',genre:'money'},undefined).map(b=>b.id),['pdf-paycheck-math']);
assert.ok(searchBooks({...defaults,shelf:'inline'},undefined).some(b=>b.id==='pdf-hotel'));
assert.ok(!searchBooks({...defaults,shelf:'inline'},undefined).some(b=>b.id==='pdf-living-restaurant'));
assert.ok(searchBooks({...defaults,genre:'psychology',q:'assertive'},undefined).some(b=>b.id==='pdf-speak-up'));
assert.deepEqual(searchBooks({...defaults,q:'Husky water',shelf:'audio'},undefined).map(b=>b.id).includes('9101'),true);
const mark=bookMark(p,'9102');
mark.favorite=true;
assert.deepEqual(searchBooks({...defaults,shelf:'favorite'},p.books).map(b=>b.id),['9102']);
assert.equal(searchBooks({...defaults,shelf:'reading'},p.books).length,0);
mark.at=1;
assert.equal(searchBooks({...defaults,shelf:'reading'},p.books).length,1);
assert.deepEqual('Our café.'.match(inkTokens),['Our','café']);
console.log('Camp passed: 27 companion illustrations, 3 soundtracks, 246 listening games, daily credit, vocabulary and shelves');
