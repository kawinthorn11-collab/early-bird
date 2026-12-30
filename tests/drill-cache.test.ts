import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { APP_CACHE, DRILL_CACHE, practicePageUrl, recordedIds, saveRecordings } from '../src/drillCache';
import { drillFiles, readyDrills, removableFiles } from '../src/drillMedia';
import { LESSON_STOPS } from '../src/path';
import { echoFile } from '../src/echoPractice';

const files=new Set<string>();
const hashes:Record<string,string>={};
const packs=new Map<string,string[]>();
const root='https://example.test/early-bird/';
const url=(f:string)=>root+f;
const before=practicePageUrl(root,'assets/index-a.js');
const after=practicePageUrl(root,'assets/index-b.js');
assert.notEqual(before,root);
assert.notEqual(before,after,'the old service worker must not serve a stale entry page');
assert.equal(new URL(after).pathname,new URL(root).pathname);
assert.equal(new URL(after).searchParams.get('practice'),'assets/index-b.js');
let largest=0;
for (const {id} of LESSON_STOPS) {
  const tracks=drillFiles(id);
  assert.ok(tracks.length>4);
  assert.equal(tracks.length,new Set(tracks).size);
  let bytes=0;
  for (const file of tracks) {
    assert.match(file,/^(?:denali\/(?:minute|course|meanings)|echo|pronounce)\/[-\w]+\.webm$/);
    files.add(file);
    bytes+=statSync('public/'+file).size;
    hashes[file]='sha256-'+createHash('sha256').update(readFileSync('public/'+file)).digest('base64');
  }
  largest=Math.max(largest,bytes);
  packs.set(id,tracks);
  let calls=0;
  await saveRecordings({async addAll(input) {
    calls++;
    const requests=Array.from(input as Request[]);
    assert.deepEqual(requests.map(r=>r.url),tracks.map(url));
    assert.deepEqual(requests.map(r=>r.integrity),tracks.map(f=>hashes[f]));
    assert.ok(requests.every(r=>r.credentials==='omit'&&r.cache==='reload'));
  }},tracks,hashes,url);
  assert.equal(calls,1);
  const old=tracks.filter(f=>!f.startsWith('pronounce/'));
  assert.equal(old.length,tracks.length-1);
  assert.deepEqual(readyDrills(new Set(old)),[id]);
  assert.deepEqual(readyDrills(new Set(old.slice(0,-1))),[]);
}
assert.equal(readyDrills(files).length,246);
assert.equal(files.size,246*5+980);
assert.equal(recordedIds(new Set(['denali/course/test.webm','bad/denali/course/C01.webm','echo/C01.webm'])).length,0);
assert.deepEqual(drillFiles('__proto__'),[]);
assert.ok(largest<150000,'unexpected size of a 1-minute audio download');
const all=[...packs.keys()];
for(const id of all) {
  const available=new Set(files);
  for(const file of removableFiles(id,all)) available.delete(file);
  const expected=new Set(all.filter(k=>k!==id).flatMap(k=>packs.get(k)!));
  assert.deepEqual(available,expected,'removed another lesson with '+id);
}
const pair=['C10','V21'];
const shared=echoFile('I look forward to');
assert.ok(pair.every(id=>drillFiles(id).includes(shared)));
assert.equal(removableFiles('V21',pair).includes(shared),false);
assert.equal(removableFiles('C10',['C10']).includes(shared),true);
const failed={async addAll(){throw Error('failed transfer');}};
await assert.rejects(saveRecordings(failed,drillFiles('P01'),{},url),/Missing practice/);
await assert.rejects(saveRecordings(failed,[],hashes,url),/Empty drill/);
await assert.rejects(saveRecordings(failed,drillFiles('P01'),hashes,url),/failed transfer/);
assert.ok(readFileSync('public/sw.js','utf8').includes("'"+APP_CACHE+"'"));
assert.notEqual(APP_CACHE,DRILL_CACHE);
console.log('246 offline drills, '+files.size+' audio files, largest '+largest+' bytes, shared phrase removal and failed downloads checked');
