import assert from 'node:assert/strict';
import { findItems } from '../src/searchIndex';
import { LESSON_STOPS, lessonHeading } from '../src/path';
import { BOOKS } from '../src/bookCatalog';
import { fieldNotes } from '../src/lessonMedia';

for (const [i,s] of LESSON_STOPS.entries()) {
  const pair=[s.to,'/path/videos/'+s.id];
  assert.deepEqual(findItems(String(i+1)).map(x=>x.to),pair);
  assert.equal(findItems('ด่านที่ '+(i+1))[0]?.to,s.to);
  assert.equal(findItems('คลิป '+(i+1))[0]?.to,pair[1]);
  assert.deepEqual(findItems(s.id.toLowerCase()).slice(0,2).map(x=>x.to),pair);
  for (const title of [s.title,lessonHeading(s.id,s.title)])
    assert.ok(findItems(title,'stage').some(x=>x.to===s.to),s.id+' '+title);
  assert.ok(findItems(fieldNotes[s.id].video.title,'clip').some(x=>x.to===pair[1]));
}
assert.equal(findItems('๒๔๖')[0].to,'/ep/V35');
assert.equal(findItems('246','clip').length,1);
assert.equal(findItems('','clip').length,246);
assert.equal(findItems('','book').length,BOOKS.length);
assert.equal(findItems('การเงิน','book').length,BOOKS.filter(x=>x.category==='money').length);
assert.equal(findItems('จิตวิทยา','book').length,BOOKS.filter(x=>x.category==='psychology').length);
assert.equal(findItems('การเงิน')[0].to,'/books/money');
assert.equal(findItems('Home & School','book')[0].to,'/read/pdf-home-school');
assert.equal(findItems('ielts LIZ','clip').length,20);
assert.ok(findItems('Notion','page').some(x=>x.to==='/account'));
assert.equal(findItems('nothinghasthisname').length,0);
assert.equal(findItems('ค้นประโยค','page')[0].to,'/books/listen');
assert.equal(findItems('','term').length,1993);
assert.equal(findItems('แผนผังความคิด')[0].label,'mind map');
assert.equal(findItems('GE๐๑๑ mind map')[0].to,'/course/GE011/GE011-U1/term-5');
assert.ok(findItems('resume','term').some(x=>x.label==='CV / résumé'));
assert.ok(findItems('credit CO301','term').some(x=>x.label==='credit' && x.to.startsWith('/course/CO301/')));
assert.equal(findItems('ฝึกพูดตาม','clip').length,193);
for(const k of ['stage','book','clip','page','term'] as const){
  const urls=findItems('',k).map(a=>a.to);
  assert.equal(new Set(urls).size,urls.length);
}
console.log('Quick search pairs every numbered stage and video and finds books, Denali and menus');
