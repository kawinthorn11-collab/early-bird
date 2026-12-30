import {isISODate} from './dates';
import type {Progress} from './types';
import {AVATARS,POSES,type AvatarId,type PetPose} from './avatars';

export const rooms=['bedroom','study','library','terminal','cabin','diner','aurora'] as const;
export type RoomId=typeof rooms[number];
export const rugs={leaf:['ใบไม้',0],sun:['ดวงตะวัน',2],lake:['ทะเลสาบ',8],rose:['กุหลาบ',15]} as const;
export const objects={empty:['เว้นที่ว่าง',0],plant:['กระถางดอกไม้',0],tea:['โต๊ะน้ำชา',2],shelf:['ตู้หนังสือ',4],player:['วิทยุไม้',9],lantern:['ตะเกียง',18]} as const;
export const extras:Partial<Record<PetPose,number>>={hug:1,mic:3,sleep:6,parka:10};
type Slot='room'|'rug'|'item'|'light'|'look';
const lights=['auto','day','night'] as const;
const slots={room:rooms,rug:Object.keys(rugs),item:Object.keys(objects),light:lights,look:['auto',...Object.keys(POSES)]};
type Outfit='auto'|PetPose;
type Preferences={room:RoomId;rug:keyof typeof rugs;item:keyof typeof objects;light:typeof lights[number];look:Outfit};
export type Photograph={day:string;night:boolean;avatar:AvatarId;pose:PetPose;item:Preferences['item'];rug:Preferences['rug']};
type Setting<T>={at:number;value:T};
export type NestState={
  [K in Slot]?:Setting<Preferences[K]>;
}&{album?:Partial<Record<RoomId,Setting<Photograph|null>>>};
const has=(v:readonly string[],value:unknown)=>typeof value==='string'&&v.includes(value);
const only=(v:unknown,keys:string[])=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k));
const validEdit=(s:Setting<unknown>)=>only(s,['at','value'])&&Number.isSafeInteger(s.at)&&s.at>=0&&s.at<8640000000000000;
function validPhoto(x:Photograph|null){
  return x===null||only(x,['day','night','avatar','pose','item','rug'])&&isISODate(x.day)&&typeof x.night==='boolean'
    &&AVATARS.some(([id])=>id===x.avatar)&&has(Object.keys(POSES),x.pose)&&has(slots.item,x.item)&&has(slots.rug,x.rug);
}
export function validNest(raw:unknown):raw is NestState{
  if(!only(raw,[...Object.keys(slots),'album']))return false;
  const v=raw as NestState;
  for(const k of Object.keys(slots) as Slot[]){
    const entry=v[k];
    if(entry!==undefined&&(!validEdit(entry)||!has(slots[k],entry.value)))return false;
  }
  return v.album===undefined||only(v.album,[...rooms])&&Object.values(v.album).every(s=>validEdit(s)&&validPhoto(s.value));
}
// Each item and each album page has its own edit time. A removed photo leaves a
// tombstone so syncing an older phone cannot put the deleted frame back.
function recent<T>(a?:Setting<T>,b?:Setting<T>){
  if(!a||!b)return a??b;
  if(a.at!==b.at)return a.at>b.at?a:b;
  if(a.value===null||b.value===null)return a.value===null?a:b;
  return JSON.stringify(a.value)>=JSON.stringify(b.value)?a:b;
}
export function joinNest(a:NestState={},b:NestState={}):NestState{
  const next:NestState={};
  for(const k of Object.keys(slots) as Slot[]){
    const s=recent<string>(a[k],b[k]);
    if(s)Object.assign(next,{[k]:s});
  }
  if(a.album||b.album){
    const album=next.album={} as NonNullable<NestState['album']>;
    for(const id of rooms){
      const s=recent(a.album?.[id],b.album?.[id]);
      if(s)album[id]=s;
    }
  }
  return next;
}
export function design<K extends Slot>(p:Progress,key:K,value:Preferences[K],now=Date.now()){
  if(!has(slots[key],value))return;
  const next=p.nest??={};
  Object.assign(next,{[key]:{value,at:Math.max(now,(next[key]?.at??0)+1)}});
}
export function frameRoom(p:Progress,id:RoomId,value:Photograph|null,now=Date.now()){
  if(!has(rooms,id)||!validPhoto(value))return;
  const album=(p.nest??={}).album??={};
  album[id]={value,at:Math.max(now,(album[id]?.at??0)+1)};
}
export function roomPreferences(p:Progress,points:number):Preferences{
  const {room,rug,item,light,look}=p.nest??{};
  return {
    room:room?.value??'bedroom',light:light?.value??'auto',
    look:look&&look.value!=='auto'&&points>=(extras[look.value]??0)?look.value:'auto',
    item:item&&objects[item.value]?.[1]<=points?item.value:'plant',
    rug:rug&&rugs[rug.value]?.[1]<=points?rug.value:'leaf',
  };
}
export function isEvening(mode:Preferences['light'],hour:number){return mode==='night'||mode==='auto'&&(hour>=19||hour<6)}
export function roomPose(look:Outfit,defaultPose:PetPose|undefined,late:boolean,room:RoomId):PetPose{
  if(look!=='auto')return look;
  return late?'sleep':defaultPose??({study:'listen',library:'read',terminal:'hike',cabin:'parka',diner:'server',aurora:'hug',bedroom:'hello'} as const)[room];
}
