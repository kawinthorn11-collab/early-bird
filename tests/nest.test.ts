import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {AVATARS,POSES,avatarSrc} from '../src/avatars';
import {currentProgress,emptyProgress,STUDY_ROUND} from '../src/freshStart';
import {earnedFood,feedPet,grownPoints,pantry} from '../src/petCare';
import {mergeProgress} from '../src/syncMerge';
import {roomFor,roomWord,roomSource,sample,clueOrder,locations} from '../src/roomWords';
import {rooms,rugs,objects,validNest,joinNest,frameRoom,design,roomPreferences,isEvening,roomPose,type Photograph} from '../src/nestProgress';
import {cardAudio,cardDefinition,cardWord} from '../src/wordAudio';
import {saveWord,savedWords} from '../src/reading';

const day='2026-12-31',p=emptyProgress();
assert.deepEqual(AVATARS.map(([id])=>id),['pig','shiba','husky']);
assert.equal(Object.keys(POSES).length,13);
assert.equal(locations.length,7);
assert.deepEqual(locations.map(v=>v.id),rooms);
assert.equal(roomFor('unknown',200).id,'bedroom');
assert.equal(roomFor('aurora',23).id,'bedroom');
assert.equal(roomFor('aurora',24).id,'aurora');
assert.equal(roomPose('auto',undefined,true,'diner'),'sleep');
assert.equal(roomPose('auto',undefined,false,'library'),'read');
assert.equal(roomPose('parka','hello',true,'terminal'),'parka');
assert.equal(isEvening('night',13),true);
assert.equal(isEvening('auto',2),true);
assert.equal(isEvening('auto',6),false);
const files=new Set<string>();
for(const room of locations){
  assert.ok(statSync('public/camp/rooms/'+room.id+'.webp').size>2000);
  if(room.id!=='aurora')assert.ok(statSync('public/camp/rooms/'+room.id+'-night.webp').size>2000);
  assert.equal(room.items.length,3);
  for(const date of [day,'2026-12-01','2020-02-29'])assert.deepEqual(clueOrder(room,date).sort(),[0,1,2]);
  files.add('camp/say/'+room.id+'.webm');
  for(const [i,item]of room.items.entries()){
    assert.ok(item.x>8&&item.x<92&&item.y>8&&item.y<88);
    for(const other of room.items.slice(0,i)){
      assert.ok(Math.hypot((item.x-other.x)*2.83,(item.y-other.y)*1.88)>48,room.id);
    }
    const card=roomWord(room,i);
    assert.ok(card.sentence.toLowerCase().includes(card.word),card.word);
    assert.equal(roomSource(card.scene)!.path,'/pet/'+room.id+'/'+(i+1));
    assert.equal(cardAudio(card),sample(room,i,'sentence'));
    assert.equal(cardDefinition(card),sample(room,i,'meaning'));
    assert.equal(cardWord(card),sample(room,i,'word'));
    for(const kind of ['sentence','word','clue','meaning'] as const)files.add(sample(room,i,kind));
    saveWord(p,card);saveWord(p,card);
  }
}
assert.equal(files.size,91);
for(const file of files)assert.ok(readFileSync('public/'+file).length>500,file);
assert.equal(savedWords(p).length,21);
assert.equal(roomSource('room-study-99'),undefined);
assert.equal(roomSource('room-../-2'),undefined);
for(const prop of [...Object.keys(objects),...Object.keys(rugs)].filter(id=>id!=='empty'))assert.ok(statSync('public/camp/rooms/'+prop+'.webp').size>600);
assert.equal(grownPoints(p),0);
const a=emptyProgress();
a.days[day]={xp:15,done:['journey','journey:memory:read','life:x','life:y','lab:a','lab:b','nest-find','reading','word-review','film-retell-mittens','film-retell-postcard']};
assert.equal(pantry(a).length,7);
const ids=pantry(a).map(t=>t.id);
feedPet(a,[...ids,...ids,'not-available'],day);
feedPet(a,ids,day);
assert.equal(grownPoints(a),7);
assert.equal(pantry(a).length,0);
const b=structuredClone(a);
design(a,'item','shelf',51);design(a,'rug','sun',52);design(a,'look','sleep',54);
design(b,'item','tea',50);design(b,'room','library',53);
const photo:Photograph={avatar:'husky',pose:'mic',day,night:false,rug:'leaf',item:'shelf'};
frameRoom(b,'library',photo,54);
assert.ok(validNest(b.nest));
assert.deepEqual(joinNest(a.nest,b.nest),joinNest(b.nest,a.nest));
assert.deepEqual(joinNest(a.nest,a.nest),a.nest);
const combined=mergeProgress(a,b);
assert.deepEqual(roomPreferences(combined,7),{room:'library',rug:'sun',item:'shelf',look:'sleep',light:'auto'});
assert.equal(roomPreferences(combined,0).look,'auto');
assert.equal(combined.nest!.album!.library!.value?.avatar,'husky');
const retained=currentProgress({...combined,round:STUDY_ROUND-1});
assert.deepEqual(retained.nest,combined.nest);
assert.equal(earnedFood(retained).length,7);
assert.equal(grownPoints(retained),7);
assert.deepEqual(retained.days,{});
frameRoom(combined,'library',null,61);
assert.equal(mergeProgress(combined,b).nest!.album!.library!.value,null);
for(const bad of [null,[],{item:{at:100,value:'data:'}},{room:{at:-2,value:'study'}},{thing:{}},{album:null},
  {album:{unknown:{at:1,value:null}}},{album:{diner:{at:1,value:{...photo,voice:'blob'}}}},
  {album:{study:{at:3,value:{...photo,avatar:'cat'}}}},{album:{library:{at:1,value:{...photo,day:'2026-02-30'}}}}])assert.equal(validNest(bad),false);
console.log('✓ Seven companion rooms, 21 clues, 91 audio files, cross-device outfits and album, daily treats');
