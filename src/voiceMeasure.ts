import {tokens,unheard} from './speech';
import {wavePath} from './wordCues';

export type Signal={bars:string;length:number;talk:number;gaps:number;clipped:boolean;quiet:boolean;gapsAt:number[];onset:number;longest:number;flat:boolean};
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
/** Level envelopes use decoded samples, in 20 ms frames. Skip the leading and
 * trailing room tone. Internal pauses count only when bounded by speech. */
export function envelope(audio:Float32Array,rate:number,narrative=false):Signal{
  const duration=audio.length/rate;
  if(!Number.isFinite(duration)||duration<.32||duration>(narrative?121:46)||rate<8000)throw Error('duration');
  const size=Math.max(1,Math.round(rate*.02)), frames:number[]=[];
  let clips=0;
  for(let i=0;i<audio.length;i+=size){
    let energy=0;
    const end=Math.min(i+size,audio.length);
    for(let j=i;j<end;j++){
      const sample=audio[j];
      if(Math.abs(sample)>.99)clips++;
      energy+=sample*sample;
    }
    frames.push(Math.sqrt(energy/(end-i)));
  }
  const amplitudes=frames.slice().sort((a,b)=>a-b);
  const high=amplitudes[Math.floor(.96*frames.length)];
  const low=amplitudes[Math.floor(.12*frames.length)];
  if(!Number.isFinite(high)||high<.0006)throw Error('silent');
  const gate=Math.max(.0005,high*.047,Math.min(low*2.8,high*.27));
  const raw=frames.map(x=>x>=gate);
  const active=raw.map((v,i)=>v&&(raw[i-1]||raw[i+1]));
  const first=active.findIndex(Boolean),last=active.lastIndexOf(true);
  if(first<0||last-first<6)throw Error('silent');
  const gapsAt:number[]=[];
  let gap=0,segment=first,longest=0;
  for(let i=first;i<=last;i++){
    if(!active[i])gap++;
    else{
      if(gap>=23)gapsAt.push(Math.round((i-gap)*20)/1000);
      // A natural breath can separate phrases. Only a longer break splits a retelling.
      if(gap>=75){longest=Math.max(longest,i-gap-segment);segment=i}
      gap=0;
    }
  }
  const bars=Array.from({length:80},(_,i)=>{
    const a=Math.floor(frames.length*i/80),end=Math.ceil(frames.length*(i+1)/80);
    const rms=Math.max(...frames.slice(a,end));
    return clamp(Math.round(35*Math.sqrt(rms/high)),1,35).toString(36);
  }).join('');
  longest=Math.max(longest,last+1-segment);
  return {onset:first*size/rate,longest:longest*size/rate,flat:low>high*.62,length:duration,talk:(last-first+1)*size/rate,gaps:gapsAt.length,gapsAt,bars,
    clipped:clips/audio.length>.002,quiet:high<.018};
}
export const voiceWave=(data:Signal)=>wavePath(data.bars);
export async function decodeTake(blob:Blob,narrative=false) {
  if(!blob.size||blob.size>6_000_000)throw Error('size');
  const context=new OfflineAudioContext(1,1,24000);
  const buffer=await context.decodeAudioData(await blob.arrayBuffer());
  return envelope(buffer.getChannelData(0),buffer.sampleRate,narrative);
}
const easyTokens=(s:string)=>tokens(s.toLowerCase().replace(/[’]/g,"'").replaceAll("i'm","i am").replaceAll("i'd","i would")
  .replaceAll("we'll","we will").replaceAll("it's","it is").replaceAll("can't","cannot")
  .replace(/\b[0-9]\b/g,x=>['zero','one','two','three','four','five','six','seven','eight','nine'][+x])).join(' ');
export function voiceReadout(reference:string,heard:string,take:Signal,model?:Signal,manual=false){
  const source=easyTokens(reference),line=easyTokens(heard);
  const target=tokens(source);
  const misses=line?unheard(source,line):undefined;
  const missing=misses?[...misses].map(i=>target[i]):[];
  // Never estimate fluency from a target word count. A short typed note cannot establish speed.
  const wpm=!manual&&line&&take.talk>=1?Math.round(60*tokens(line).length/take.talk):undefined;
  const delta=model&&model.talk?Math.round(100*(take.talk-model.talk)/model.talk):undefined;
  const tip=take.clipped?'ไมค์รับเสียงดังจนแตก ลองถอยออกจากไมค์เล็กน้อย':
    take.quiet?'ระดับเสียงค่อนข้างเบา ลองขยับใกล้ไมค์ขึ้น':
    missing.length?'ฟังช่วงที่มีคำว่า “'+missing[0]+'” แล้วอัดอีกครั้ง':
    model&&take.gaps>model.gaps?'ลองพูดคำที่อยู่ในกลุ่มเดียวกันต่อกันโดยไม่หยุดกลางกลุ่ม':
    delta!==undefined&&delta<-18?'ลองลดความเร็วลงนิดหนึ่ง แล้วออกเสียงท้ายคำให้ครบ':
    'ลองพูดทั้งประโยคอีกครั้งโดยไม่มองข้อความ';
  return {missing,checked:!!line,wpm,delta,tip};
}
export type TakeLog={id:string;topic:string;at:number;day:string;signal:Signal;wpm?:number;blob:Blob};
export const takeShelf=(list:TakeLog[],entry:TakeLog)=>[entry,...list.filter(r=>r.id!==entry.id)]
  .sort((a,b)=>b.at-a.at).filter((entry,i,arr)=>arr.findIndex(r=>r.topic===entry.topic&&r.day===entry.day)===i).slice(0,36);
export function previousMonth(takes:TakeLog[],topic:string,day:string){
  const eligible=takes.filter(r=>r.topic===topic&&r.day<day).sort((x,y)=>y.at-x.at);
  return eligible.find(r=>r.day.slice(0,7)!==day.slice(0,7))??eligible[0];
}
