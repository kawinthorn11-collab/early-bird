import assert from 'node:assert/strict';
import { emptyProgress, ROUND_PREFIX, STUDY_ROUND, currentProgress } from '../src/freshStart';
import { defaultSettings } from '../src/store';
import { grownPoints, pantry } from '../src/petCare';
import { mergeProgress } from '../src/syncMerge';
import { packSync, unpackSync } from '../src/syncFormat';
import { reconcileRecord } from '../src/syncRecord';

const legacy={
  ...emptyProgress(), round:2, xp:3000,
  b2:{start:'2026-12-10',eps:{G01:{done:'2026-12-11',best:87}}},
  days:{'2026-12-11':{xp:3000,done:['clip-supper']}},
  pet:{name:'Pepper',ate:['ep:G01'],lastFed:'2026-12-11'},
  bookWords:{'en-x':{word:'legacy'}}
};
const old={p:legacy,s:{avatar:'husky',name:'A'},sAt:17};
const local={p:emptyProgress(),s:defaultSettings(),sAt:9};
local.p.xp=32;
local.p.books={9101:{page:3,at:33,read:[1,2]}};
local.p.days={'2026-12-29':{xp:32,done:['new']}};
local.s.music=true;
local.s.me={university:'',major:'',year:'',goal:'device only'};
const original=structuredClone(local);
const encoded=await packSync(old);
const zipped=await packSync({...old,p:{...legacy,myAnswers:{note:'x'.repeat(810_000)}}});
assert.match(zipped,/^eb-gzip-v1:/);
const r2='early-bird-study-2:';
for (const raw of [r2+encoded,r2+zipped,encoded,await packSync({...old,p:{...legacy,round:undefined}})]){
  const {p,s,sAt,write}=await reconcileRecord(local,raw);
  assert.equal(p.round,STUDY_ROUND);
  assert.equal(p.xp,32);
  assert.deepEqual(p.books,local.p.books);
  assert.deepEqual(p.days,local.p.days);
  assert.equal(p.bookWords,undefined);
  assert.equal(grownPoints(p),2);
  assert.equal(pantry(p).length,1);
  assert.equal(p.pet?.name,'Pepper');
  assert.equal(s.avatar,'husky');
  assert.equal(s.music,true);
  assert.equal(sAt,17);
  assert.ok(write?.startsWith(ROUND_PREFIX));
  assert.equal(write.includes('device only'),false);
  const saved=await unpackSync<{p:typeof p}>(write.slice(ROUND_PREFIX.length));
  assert.deepEqual(saved.p.pet,p.pet);
  const repeat=await reconcileRecord({p,s,sAt},write);
  assert.equal(repeat.write,undefined);
  assert.equal(grownPoints(repeat.p),2);
  assert.equal(pantry(repeat.p).length,1);
}
assert.deepEqual(local,original);
const remote={...local.p,xp:49,books:{'9102':{page:2,at:3,read:[1]}}};
const fresh=await reconcileRecord(local,ROUND_PREFIX+await packSync({...old,p:remote}));
assert.equal(fresh.p.xp,49);
assert.deepEqual(Object.keys(fresh.p.books!).sort(),['9101','9102']);
assert.equal((await reconcileRecord(local,null)).p.xp,32);
await assert.rejects(()=>reconcileRecord(local,'early-bird-study-4:'+encoded),/newer-study-round/);
const awaitableNewer=await packSync({...old,p:{...legacy,round:STUDY_ROUND+1}});
await assert.rejects(()=>reconcileRecord(local,awaitableNewer),/newer-study-round/);
for(const payload of ['',{},'not-json','null','{}',r2+'{}',r2+'eb-gzip-v1:?',r2+JSON.stringify(local),
  'early-bird-study-0:'+encoded,ROUND_PREFIX+JSON.stringify({...old,p:null})]){
  await assert.rejects(()=>reconcileRecord(local,payload),/sync-invalid/);
}

// The same meal might have arrived from a phone via R2 and a laptop directly from R1.
const originalPet={...legacy,round:1};
const phone={...currentProgress(originalPet),round:2};
const laptop=currentProgress(originalPet);
assert.equal(grownPoints(mergeProgress(phone,laptop)),2);
assert.equal(pantry(mergeProgress(phone,laptop)).length,1);
console.log('✓ Cloud sync upgrades plain and compressed previous rounds once, keeps the pet and protects current progress');
