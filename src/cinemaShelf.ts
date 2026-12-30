import {LESSON_STOPS, lessonHeading} from './path';
import {episodes} from './studyOutline';
import {clipDuration,fieldNotes, type FieldNote} from './lessonMedia';
import {originals,type ShortFilm} from './cinemaLines';
import {FREE_DAYS} from './membership';
import {watchHistory} from './cinemaProgress';
import type {Progress} from './types';

export const filmTopics={
  daily:['ชีวิตประจำวัน','American Daily Life'],
  restaurant:['ร้านอาหาร','Restaurant English'],
  travel:['เดินทาง','Travel & Adventure'],
  psychology:['จิตวิทยา','Psychology'],
  money:['เงินและงาน','Money & Business'],
  university:['มหาวิทยาลัย','English for University'],
  nature:['วิทยาศาสตร์','Science & Nature'],
  funny:['บทสนทนาชวนยิ้ม','Funny Conversations'],
  alaska:['ชีวิตใน Alaska','Alaska Life'],
  stories:['เรื่องเล่าสั้น','Short English Stories'],
} as const;
export type FilmTopic=keyof typeof filmTopics;
export const topics=Object.keys(filmTopics) as FilmTopic[];
// A topic can be the actual clip or the original follow-up exercise. The player
// identifies which language is ours instead of attributing our example to a speaker.
const picks:Record<FilmTopic,string>={
  daily:'C01 C03 C08 C10 C15 C22 T01 T13 T26 T27 P04 P12 V21 V26',
  restaurant:'T03 T08 T14 X15 C11 G01 G03 G11 G13 G17 G31 G36 G39 G47 V33',
  travel:'T02 X09 X11 X12 X14 X08 C04 C20 G05 G21 G27 G30 G34 P16 V05 V32',
  psychology:'V27 C07 C12 C13 C19 G29 G53 T05 T17 P06 P11 P23 V12 V30',
  money:'V04 V08 V24 V35 T07 T11 T12 T15 T31 G23 G38 X10 X18 X20',
  university:'V29 T16 T20 T23 T29 T32 T33 G33 G35 G36 G54 G55 G57 G60 X19',
  nature:'I35 P15 P16 V07 V18 V30 V31 T24 G19 C14 X22',
  funny:'C02 C04 C06 C07 C09 C14 C18 G12 G49 T09 T21 X21',
  alaska:'C04 G01 G07 G13 G19 G21 G31 G32 G34 G44 C12 C19 X22',
  stories:'C02 G12 T01 T04 T21 T28 V17 V20 X07',
};
const tagged=topics.map(topic=>({topic,ids:new Set(picks[topic].split(' '))}));
export type FilmTile={
  id:string;title:string;name:string;level:string;length:number;topics:FilmTopic[];
  story?:ShortFilm;note?:FieldNote;lesson?:string;day:number;index?:number;
};
export const shorts:FilmTile[]=originals.map(story=>({
  id:story.id,title:story.title,name:story.name,level:story.level,length:story.seconds,
  topics:[story.topic as FilmTopic],story,day:0,
}));
const lessons=episodes.map((ep,i)=>{
  const note=fieldNotes[ep.id],video=note.video;
  const slots=tagged.filter(({ids})=>ids.has(ep.id)).map(v=>v.topic);
  if(!slots.length)slots.push(['ielts','grammar'].includes(ep.track)?'university':ep.track==='toeic'?'money':'daily');
  return {
    id:ep.id,title:video.title,name:lessonHeading(ep.id,ep.title_th),level:ep.level,length:clipDuration(video),
    topics:slots,note,day:LESSON_STOPS[i].day,lesson:LESSON_STOPS[i].to,index:i+1,
  } as FilmTile;
});
export const cinemaItems=[...shorts,...lessons];
const items=new Map(cinemaItems.map(b=>[b.id,b]));
export const filmById=(id?:string)=>id?items.get(id):undefined;
export const canWatch=(film:FilmTile,signed:boolean|null)=>film.day<=FREE_DAYS||signed===true;
export const defaultFilters={q:'',type:'',level:'',topic:'',max:16};
export type FilmFilters=typeof defaultFilters;
export const recentFilms=(p:Progress)=>watchHistory(p).flatMap(([id])=>items.has(id)?[items.get(id)!]:[]);
const normalize=(s:string)=>s.toLowerCase().replace(/[‘’']/g,'').replace(/[^\p{L}\p{M}0-9]+/gu,' ').trim();
const index=new Map(cinemaItems.map(b=>[b.id,normalize([b.title,b.name,b.id,b.level,b.index,b.note?.video.channel,
  b.note?.focus,b.note?.line,b.story?.cue,b.story?.phrase.text,...Object.keys(b.story?.terms??{}),
  ...b.topics.flatMap(t=>filmTopics[t])].join(' '))]));
export function browseFilms(filters:FilmFilters,p:Progress,signed:boolean|null){
  const {type,level,topic}=filters;
  const words=normalize(filters.q).split(' ').filter(Boolean);
  return (type==='history'?recentFilms(p):cinemaItems).filter(f=>
    (!level||f.level===level)&&(!topic||f.topics.some(t=>t===topic))
    &&(type!=='original'||!!f.story)&&(type!=='short'||f.length<=180)
    &&(type!=='free'||canWatch(f,signed))&&(type!=='course'||!!f.note)
    &&words.every(w=>index.get(f.id)!.includes(w)));
}
export function filmTitle(topic:string){
  return Object.hasOwn(filmTopics,topic)?filmTopics[topic as FilmTopic][1]:'English Cinema';
}
