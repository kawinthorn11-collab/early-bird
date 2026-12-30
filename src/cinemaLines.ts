import senses from '../content/cinema-senses.json';
import shorts from '../content/cinema.json';
import common from '../content/cinema-words.json';
import type {WordExample} from './types';
import {audioKey} from './audio';

export type Caption={start:number;end:number;line:string};
export type ShortFilm={id:string;title:string;name:string;topic:string;level:string;seconds:number;
  terms:Record<string,string>;cues:Caption[];phrase:{text:string;meaning:string;cue:number};
  prompt:string;starter:string;recap:string;cue:string};
export const originals:ShortFilm[]=shorts as unknown as ShortFilm[];
export const captionWords=/[a-z]+(?:['’][a-z]+)*/gi;
const form=(s:string)=>s.toLowerCase().replace('’',"'");
// Override words whose most useful meaning depends on this particular sentence.
const context:Record<string,Record<string,string>>=senses;
export function cinemaWord(film:ShortFilm,i:number,word:string):WordExample|undefined{
  const cue=film.cues[i];
  if(!cue)return;
  const key=form(word);
  const phrase=i===film.phrase.cue&&key===form(film.phrase.text);
  if(!phrase&&![...cue.line.matchAll(captionWords)].some(m=>form(m[0])===key))return;
  const usage=context[film.id+'-'+i];
  const meaning=phrase?film.phrase.meaning:usage&&Object.hasOwn(usage,key)?usage[key]:
    Object.hasOwn(film.terms,key)?film.terms[key]:Object.hasOwn(common,key)?common[key as keyof typeof common]:'';
  if(!meaning)return;
  const label=phrase?film.phrase.text:word;
  return {word:label,meaning,sentence:cue.line,scene:'cinema-'+film.id+'-'+i+'-'+(phrase?'phrase':key.replaceAll("'",'_'))};
}
export function filmSource(scene?:string){
  if(!scene?.startsWith('cinema-'))return;
  const match=/^cinema-([a-z]+)-([0-7])-([a-z_]+)$/.exec(scene);
  if(!match)return;
  const film=originals.find(v=>v.id===match[1]);
  const index=Number(match[2]);
  if(!film)return;
  const label=match[3]==='phrase'?film.phrase.text:match[3].replaceAll('_',"'");
  const card=cinemaWord(film,index,label);
  if(card?.scene!==scene)return;
  return {film,index,card,title:film.title+' · '+(index+1),path:'/cinema/'+film.id+'/'+(index+1),src:'cinema/lines/'+film.id+'-'+index+'.webm'};
}
export function filmVoice(card:WordExample,kind:'word'|'meaning'){
  const ref=filmSource(card.scene);
  if(!ref)return;
  const value=kind==='word'?ref.card.word:ref.card.meaning;
  if(kind==='meaning'&&value!==card.meaning)return;
  const text=kind==='word'&&value!==ref.film.phrase.text?form(value):value;
  return 'cinema/words/'+audioKey('screen-'+kind,text)+'.webm';
}
