import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import topics from '../content/shift-workbook.json';
import {encounters,encounter,transferTopics,type TransferTopic} from '../src/transferRound';
import {sheetFile,sheetPages,sheetLocation,replySheets} from '../src/transferWorkbook';

const doc=readFileSync('public/'+sheetFile).toString('latin1');
assert.equal(sheetPages,24);
assert.equal((doc.match(/\/Type\s*\/Page\b/g)??[]).length,sheetPages);
assert.equal((doc.match(/\/Subtype\s*\/Widget/g)??[]).length,120);
assert(!/\/(SubmitForm|JavaScript|Launch)\b/.test(doc));
const url='https://kawinthorn11-collab.github.io/early-bird/#/memory/guests/reply/';
const links=Array.from(doc.matchAll(/\/URI\s*\((https:[^)]*)\)/g),m=>m[1]);
const fields=Array.from(doc.matchAll(/\/T\s*\(([-a-z0-9]+)\)/g),m=>m[1]);
const ids=replySheets.flatMap(sheet=>sheet.ids);
assert.equal(ids.length,60);
assert.deepEqual(new Set(ids),new Set(encounters.map(item=>item.source.scene)));
assert.deepEqual(fields,ids.flatMap(id=>[id+'-words',id+'-reply']));
assert.deepEqual(links,replySheets.flatMap(({ids})=>[...ids,...ids].map(id=>url+id)));
for(const [i,{topic,name,sets}] of topics.entries()){
  assert.equal(name,transferTopics[topic as TransferTopic]);
  assert.equal(sets.length,2);
  assert.equal(sheetLocation(topic).page,i*4+1);
  for(const group of sets)for(const id of Object.keys(group.scenes)){
    assert.equal(encounter(id)?.topic,topic);
    assert.deepEqual(sheetLocation('all',id),{
      page:1+2*replySheets.findIndex(row=>row.ids.includes(id)),number:ids.indexOf(id)+1,
    });
  }
}
assert.deepEqual(sheetLocation('all','not-a-scene'),{page:1});
assert.deepEqual(sheetLocation('all'),{page:1});
assert.deepEqual(sheetLocation('all','welcome'),{page:1,number:1});
assert.deepEqual(sheetLocation('saved','manager'),{page:23,number:60});
console.log('Conversation workbook • six topics, page lookup, 60 direct routes, 120 links and 120 fillable fields');
