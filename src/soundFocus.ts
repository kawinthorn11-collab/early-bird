import vocabulary from '../content/voice-lex.json';
import sounds from '../content/voice-sounds.json';
import type {VoiceLine} from './voiceLessons';
import {spokenTokens} from './storyTiming';
import {recordingCues} from './wordCues';
import {arrange,normalize} from './answerTools';
import type {AudioRange} from './audio';
import type {Progress} from './types';
import {todayISO} from './dates';
import {noteEvidence,recentEvidence,type Evidence} from './journey';

type Phone=keyof typeof sounds;
type Item=[string|null,string|null,number|null];
type Unit={i:number;word:string;raw:string;pos:number;codes?:Item};
export const soundLabels={end:'เสียงท้าย',stress:'ลงน้ำหนัก',link:'เชื่อมคำ'};
export type Feature=keyof typeof soundLabels;
export type SoundCard={
  id:string;source:string;feature:Feature;target:string;key:string;prompt:string;audio:AudioRange;
  correct:string;choices:string[];readout:string;tip:string;sample?:string;near?:string;
  score:number;first:number;last:number;
};
const lookup:Record<string,(string|number|null)[]>=vocabulary.words;
function pronunciation(word:string):Item|undefined{
  if(!Object.hasOwn(lookup,word))return;
  const [stress,ending,onset]=lookup[word];
  return [typeof stress==='string'?stress:null,typeof ending==='string'?ending:null,onset===1?1:0];
}
const phoneme=(s?:string|null):Phone|undefined=>{
  const key=s?.split(' ').at(-1);
  if(key&&Object.hasOwn(sounds,key))return key as Phone;
};
const weakWords=new Set("i he it is we me my to be on that there can may them does the was for are and with you do could have from would has an their him had let some in but you it a of your will more not don't our at as just who by when about how no yes one other his it's here get her two these please".split(' '));
function segment(words:Unit[],a:number,b:number,marks:number[],duration:number):AudioRange{
  // Keep a little surrounding sound: native connected words rarely have a clean silent boundary.
  const start=marks[2*a],end=marks[2*b+1];
  const lead=a===0?10:Math.min(10,Math.max(2,start-marks[2*a-1]));
  const tail=b===words.length-1?11:Math.min(11,Math.max(4,marks[2*b+2]-end));
  return [Math.max(0,start-lead),Math.min(Math.round(duration*100),end+tail)];
}
export function soundCards(line:Pick<VoiceLine,'id'|'src'|'line'>,missing:string[]=[],manyPauses=false){
  const cue=recordingCues(line.src);
  if(!cue)return [];
  const words=Array.from(line.line.matchAll(spokenTokens),(m,i):Unit=>{
    const word=normalize(m[0]);
    return {word,i,pos:m.index!,raw:m[0],codes:pronunciation(word)};
  });
  const {marks,duration}=cue;
  if(!words.length||marks.length!==2*words.length)return [];
  const cards:SoundCard[]=[];
  const adds=(feature:Feature,a:number,b:number,score:number,fields:Pick<SoundCard,'key'|'correct'|'choices'|'prompt'|'readout'|'tip'|'sample'|'near'>)=>{
    const part=words.slice(a,b+1),id=[line.id,feature,a].join('-');
    const touched=part.some(w=>missing.includes(w.word));
    const target=part.map(w=>w.raw).join(' ');
    cards.push({...fields,feature,first:a,last:b,target,id,source:line.id,score:score+(touched?55:0),
      audio:segment(words,a,b,marks,duration),choices:feature==='stress'?fields.choices:arrange(fields.choices,id)});
  };
  for(const t of words){
    if(!t.codes)continue;
    const {i,word}=t, [beats,coda]=t.codes;
    const weight=(weakWords.has(word)?-10:1)+Math.min(7,word.length)+(i===words.length-1?2:0);
    const elapsed=marks[2*i+1]-marks[2*i];
    const phone=phoneme(coda);
    if(beats&&elapsed>=17){
      const [n,accent]=beats.split('/').map(Number);
      if(n>=2&&n<=5&&accent>=1&&accent<=n)adds('stress',i,i,weight+5+(n===3?2:0),{
        key:beats,prompt:'พยางค์ไหนเด่นที่สุดในคำนี้',correct:String(accent),
        choices:Array.from({length:n},(_,j)=>String(j+1)),readout:'เน้นพยางค์ที่ '+accent+' จาก '+n+' พยางค์',
        tip:'ลองเคาะนิ้วตามทุกพยางค์ ยืดพยางค์ที่ '+accent+' นิดเดียว แล้วออกเสียงส่วนที่เหลือเบาลง',
      });
    }
    if(phone&&elapsed>=12){
      const focus=sounds[phone],near=sounds[focus.foil as Phone];
      const both=[focus.word,near.word];
      if(!both.includes(word))adds('end',i,i,weight+2+(coda?.includes(' ')?2:0),{
        key:phone,prompt:'คำไหนลงท้ายด้วยเสียงเดียวกัน',correct:focus.word,choices:both,
        readout:'เสียงสุดท้าย /'+focus.ipa+'/ เหมือน '+focus.word,tip:focus.tip,sample:focus.word,near:near.word,
      });
      const next=words[i+1];
      if(both.includes(word)||!next||!next.codes?.[2]||marks[2*i+2]-marks[2*i+1]>17)continue;
      const between=line.line.slice(t.pos+t.raw.length,next.pos);
      if(!/^\s+$/.test(between))continue;
      adds('link',i,i+1,Math.max(0,weight)+(manyPauses?25:4),{
        key:phone,prompt:'เสียงท้ายคำแรกตรงกับคำไหน ก่อนเชื่อมเข้าสระ',correct:focus.word,choices:both,
        readout:t.raw+'‿'+next.raw+' · เสียง /'+focus.ipa+'/ แบบท้ายคำว่า '+focus.word,
        tip:'ออกเสียงท้าย '+t.raw+' แล้วเคลื่อนเข้าหาสระต้น '+next.raw+' เลย ลองพูดสองคำในลมหายใจเดียว'+
          (phone==='T'||phone==='D'?' เวลาเจ้าของภาษาพูดเร็ว อาจแตะลิ้นสั้นจนเสียงนี้ฟังต่างจากท้ายคำเดี่ยว':''),

        sample:focus.word,near:near.word,
      });
    }
  }
  return cards.sort((a,b)=>b.score-a.score||a.first-b.first);
}
export const sampleOf=(w:string)=>'denali/sounds/'+w+'.webm';
export const soundTopic=(c:SoundCard)=>['phonics',c.feature,c.source,c.first].join(':');
export const soundRoute=(c:SoundCard)=>['','lab',c.source,c.feature,c.first].join('/');
export function reviewCard(lines:VoiceLine[],topic?:string){
  if(!topic)return;
  const source=topic.split(':')[2];
  const line=lines.find(example=>example.id===source);
  if(line)return soundCards(line).find(card=>soundTopic(card)===topic);
}
export function markSound(p:Progress,c:SoundCard,choice:string,plays:number,slow:boolean,at=Date.now()){
  if(!c.choices.includes(choice)||!Number.isSafeInteger(plays)||plays<1)return false;
  const day=todayISO(at);
  return noteEvidence(p,{day,at,kind:'voice',id:'hear.'+day+'.'+c.id,topic:soundTopic(c),
    skill:'listen',ok:choice===c.correct,help:slow?'hint':plays>1?'replay':'first'});
}
export function soundHistory(p:Progress,day=todayISO()){
  return soundSummary(recentEvidence(p,14,day));
}
export function soundSummary(rows:Evidence[]){
  const entries=rows.filter(e=>e.kind==='voice'&&e.skill==='listen'&&/^phonics:(end|link|stress):[\w-]+:\d+$/.test(e.topic));
  const resume=new Map<string,typeof entries[number]>();
  for(const e of entries){
    const old=resume.get(e.topic);
    if(!old||old.at<e.at)resume.set(e.topic,e);
  }
  const last=[...resume.values()].filter(e=>!e.ok||e.help!=='first').sort((a,b)=>b.at-a.at)[0];
  return {n:entries.length,got:entries.filter(e=>e.ok&&e.help==='first').length,
    pending:last?.topic.split(':')[2],retry:last?.topic};
}
export function soundPrompt(card:SoundCard){
  // Only this public lesson fragment and its target are used. No transcript, audio or history.
  const feature=card.feature==='stress'?'word stress':card.feature==='end'?'final consonant':'linking sounds';
  return 'Write ONE short natural English sentence for a learner to repeat while practicing '+feature+
    '. Include the exact words "'+card.target+'" together once. Use 4 to 12 simple words. Make it something a guest or a server might actually say, or use a travel or college context if that fits better. Return only that sentence on one line, with no explanation or quotes.';
}
export function safePromptLine(input:string,card:SoundCard){
  if(input.length>450)return null;
  const line=input.trim().split(/\n|(?<=[.?!])\s+/)[0].trim().replace(/^[“"]|[”"]$/g,'');
  if(!/^[A-Za-z][A-Za-z'’ ,\-]*[?.!]$/.test(line)||line.length>128)return null;
  const n=line.trim().split(/\s+/).length;
  if(n<4||n>14)return null;
  const phrase=normalize(card.target).split(' ');
  const words=normalize(line).split(' ');
  const count=words.filter((_,i)=>phrase.every((w,j)=>words[i+j]===w)).length;
  return count===1?line:null;
}
