import coach from '../content/shift-reply-coach.json';
import conversations from '../content/shift-transfer.json';
import {arrange} from './answerTools';
import {restaurantPhrases,guestWords} from './guestWords';
import {todayISO} from './dates';
import type {Progress} from './types';

export const encounters=restaurantPhrases.map(source=>({
  ...conversations[source.scene as keyof typeof conversations],source,
  coach:coach[source.scene as keyof typeof coach],
}));
const byId=new Map(encounters.map(pair=>[pair.source.scene,pair]));
export type Encounter=(typeof encounters)[number];
export const replyLabels={
  first:'เลือกถูกครั้งแรก',help:'เลือกถูกเมื่อใช้ตัวช่วย',self:'เช็กเองว่าครบ',guided:'เช็กเองว่าครบหลังใช้ตัวช่วย',again:'ลองอีกครั้ง',
} as const;
export type TransferResult=keyof typeof replyLabels;
export type ReplyMode='pick'|'speak'|'type'|'record';
export type OwnMode=Exclude<ReplyMode,'pick'>;
export function canCompare(mode:OwnMode,draft:string,hasClip:boolean){
  if(mode==='type')return /[a-z]/i.test(draft);
  return mode==='speak'||hasClip;
}
export function retryReply(mark:TransferResult){
  return mark!=='first'&&mark!=='self';
}
// Free speech belongs to the learner. Even an exact match is only a self-check.
export function selfCheck(complete:boolean,plays:number,assisted:boolean):TransferResult{
  return !complete?'again':plays===1&&!assisted?'self':'guided';
}

// Only resolve IDs from the public catalogue. A deep link never supplies recording names.
export const encounter=(id?:string)=>id?byId.get(id):undefined;

export function transferOrder(p:Progress,scene?:string,day=todayISO()){
  const target=encounter(scene);
  const saved=guestWords(p,day).all.map(w=>w.scene!);
  const prioritised=new Set(saved);
  const remaining=encounters.map(c=>c.source.scene).filter(id=>!prioritised.has(id));
  const all=arrange(saved,day+'-saved').concat(arrange(remaining,day+'-more'));
  if(!target)return all;
  return [target.source.scene,...all.filter(id=>id!==target.source.scene)];
}

export function transferOptions(c:Encounter,seed:string){
  return arrange([c.reply,c.other],seed);
}
export function transferResult(c:Encounter,said:string,plays:number,read:boolean):TransferResult{
  return said!==c.reply?'again':plays===1&&!read?'first':'help';
}
export function transferSummary(results:TransferResult[]){
  const counts:Record<TransferResult,number>={first:0,help:0,self:0,guided:0,again:0};
  for(const mark of results)counts[mark]++;
  return counts;
}

export const transferTopics={
  all:'รวมทุกเรื่อง',saved:'วลีที่เก็บไว้',table:'บริการที่โต๊ะ',food:'อาหารและเครื่องดื่ม',
  team:'ทำงานเป็นทีม',trip:'เที่ยวและเดินทาง',people:'ที่พักและผู้คน',issue:'รับมือปัญหา',
} as const;
export type TransferTopic=keyof typeof transferTopics;
export const topicKeys=Object.keys(transferTopics) as TransferTopic[];

// Keep a short, per-tab list of public scene IDs. Never persist replies, transcripts or results.
type TabStore=Pick<Storage,'getItem'|'setItem'>;
const key=(member:string)=>'eb-practice-phrases-1/'+member;
export function recentScenes(member:string|null,day:string,storage?:TabStore):string[]{
  if(!member)return [];
  try{
    const record=JSON.parse((storage??sessionStorage).getItem(key(member))??'null');
    if(!record||record.day!==day||!Array.isArray(record.ids)||record.ids.length>encounters.length)return [];
    return Array.from(new Set<string>(record.ids.filter((id:unknown)=>typeof id==='string'&&byId.has(id))));
  }catch{return []}
}
export function rememberScene(member:string|null,day:string,id:string,storage?:TabStore){
  if(!member||!byId.has(id))return;
  try{
    const ids=recentScenes(member,day,storage).filter(s=>s!==id);
    (storage??sessionStorage).setItem(key(member),JSON.stringify({day,ids:[...ids,id]}));
  }catch{/* A blocked tab store must not stop offline practice. */}
}

// Prefer unseen items, then the least recently practiced. Explicit links always start
// with the requested scene, even if it was already heard in another topic.
export function topicQueue(order:string[],saved:Set<string>,topic:TransferTopic,recent:string[],target?:string){
  const choices=order.filter(id=>topic==='all'||(topic==='saved'?saved.has(id):encounter(id)?.topic===topic));
  const available=new Set(choices);
  const seen=new Set(recent.filter(id=>available.has(id)));
  const remaining=choices.filter(id=>!seen.has(id));
  let ids=remaining.length?remaining:Array.from(seen);
  if(target&&available.has(target))ids=[target,...ids.filter(id=>id!==target)];
  return {ids,done:seen.size,total:choices.length};
}
