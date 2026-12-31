import assert from 'node:assert/strict';
import {encounter,encounters,topicKeys,topicQueue,transferOrder,recentScenes,rememberScene} from '../src/transferRound';
import {emptyProgress} from '../src/freshStart';
import {saveWord} from '../src/reading';

const p=emptyProgress();
const date='2026-12-31',tomorrow='2027-01-01';
const saved=new Set(['welcome','name','ice','wait']);
for(const id of saved)saveWord(p,encounter(id)!.source);
const start=structuredClone(p);
const order=transferOrder(p,undefined,date);
const topics=topicKeys.filter(k=>k!=='all'&&k!=='saved');
assert.equal(topics.length,6);
const combined=topics.flatMap(t=>topicQueue(order,saved,t,[]).ids);
assert.equal(combined.length,encounters.length);
assert.deepEqual(new Set(combined),new Set(order));
assert.deepEqual(new Set(topicQueue(order,saved,'saved',[]).ids),saved);
assert.equal(topicQueue(order,new Set(),'saved',[]).total,0);
const tab=new Map<string,string>();
const cache={getItem:(k:string)=>tab.get(k)??null,setItem:(k:string,v:string)=>{tab.set(k,v)}};
const guest='guest';
for(const topic of topics){
  const fresh=topicQueue(order,saved,topic,[]);
  assert(fresh.total>=6);
  const played:string[]=[];
  for(let n=0;n<fresh.total;n++){
    const recent=recentScenes(guest,date,cache);
    const q=topicQueue(order,saved,topic,recent);
    assert.equal(q.done,n);
    assert.deepEqual(q.ids,fresh.ids.slice(n));
    assert.equal(q.ids.slice(0,3).length,Math.min(3,fresh.total-n));
    const id=q.ids[0];
    assert.equal(encounter(id)?.topic,topic);
    played.push(id);rememberScene(guest,date,id,cache);
  }
  assert.deepEqual(topicQueue(order,saved,topic,recentScenes(guest,date,cache)).ids,played);
}
const seen=recentScenes(guest,date,cache);
assert.equal(new Set(seen).size,60);
assert.equal(topicQueue(order,saved,'all',seen).done,60);
rememberScene(guest,date,seen[0],cache);
assert.deepEqual(recentScenes(guest,date,cache),[...seen.slice(1),seen[0]]);
assert.deepEqual(recentScenes('pete-mock',date,cache),[]);
assert.deepEqual(recentScenes(guest,tomorrow,cache),[]);
rememberScene('pete-mock',date,'welcome',cache);
rememberScene('pete-mock',date,'../pete',cache);
rememberScene(null,date,'stock',cache);
assert.deepEqual(recentScenes('pete-mock',date,cache),['welcome']);
assert.deepEqual(recentScenes('punch-mock',date,cache),[]);
assert.equal(tab.size,2);
assert(!topicQueue(order,saved,'saved',['welcome']).ids.includes('welcome'));
assert.equal(topicQueue(order,saved,'all',['welcome'],'welcome').ids[0],'welcome');
assert(!topicQueue(order,saved,'team',['welcome'],'welcome').ids.includes('welcome'));
for(const raw of tab.values())assert.deepEqual(Object.keys(JSON.parse(raw)).sort(),['day','ids']);
const denied={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
assert.doesNotThrow(()=>rememberScene(guest,date,'welcome',denied));
assert.deepEqual(recentScenes(guest,date,denied),[]);
for(const raw of ['{}','corrupt','{"ids":false}',JSON.stringify({day:date,ids:Array(61).fill('box')})]){
  assert.deepEqual(recentScenes(guest,date,{...cache,getItem:()=>raw}),[]);
}
assert.deepEqual(p,start);
console.log('Conversation queue • six topics, fresh exercises, single remaining turn, full replay, account isolation, midnight and blocked storage');
