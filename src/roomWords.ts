import entries from '../content/rooms.json';
import type {RoomId} from './nestProgress';
import type {WordExample} from './types';

export type Room=Omit<typeof entries[number],'id'>&{id:RoomId};
export const locations=entries as Room[];
export function place(id?:string){return locations.find(r=>r.id===id)}
export function roomFor(id:string|undefined,points:number){
  const r=place(id);
  return r&&r.need<=points?r:locations[0];
}
export function clueOrder(room:Room,day:string){
  const seed=Number(day.replaceAll('-',''))+locations.indexOf(room);
  const k=seed%3,inc=seed%2===0?1:2;
  return [k,(k+inc)%3,(k+2*inc)%3];
}
export function roomWord(r:Room,i:number):WordExample{
  const {word,meaning,sentence}=r.items[i];
  return {word,meaning,sentence,scene:'room-'+r.id+'-'+i};
}
export function sample(r:Room,i:number,part:'word'|'sentence'|'meaning'|'clue'){
  return 'camp/say/'+r.id+'-'+i+'-'+part+'.webm';
}
export function roomSource(scene?:string){
  if(!scene?.startsWith('room-'))return;
  const match=/^room-([a-z]+)-([012])$/.exec(scene);
  if(!match)return;
  const r=place(match[1]),i=Number(match[2]);
  if(!r)return;
  return {r,i,card:roomWord(r,i),title:'ห้องของน้อง · '+r.title,path:'/pet/'+r.id+'/'+(i+1)};
}
export function roomRecording(card:WordExample,part:'word'|'sentence'|'meaning'){
  const x=roomSource(card.scene);
  if(x&&card[part]===x.card[part])return sample(x.r,x.i,part);
}
