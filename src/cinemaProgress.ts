import type {Progress} from './types';

export const rounds=['ฟังเอาเรื่อง','ซับอังกฤษ','เก็บคำ','ฟังวน','พูดตาม','เล่าเอง'] as const;
export type MediaSource='story'|'publisher'|'youtube';
export type Span={a:number;b:number};
export type Viewing={
  at:number;seconds:number;source:MediaSource;step:number;done:number;loop?:Span;
  // Successive edits from a different device must not bring back forgotten history.
  cleared?:number;
};
export type CinemaState=Record<string,Viewing>;
const timestamp=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const validId=(id:string)=>/^(?:[CGIPTVX][0-9]{2}|mittens|window|platform|pause|jars|draft|tracks|house|midnight|postcard)$/.test(id);
export function validSpan(span:Span,duration=7200){
  return !!span&&typeof span==='object'&&Object.keys(span).every(k=>k==='a'||k==='b')&&Number.isFinite(span.a)&&Number.isFinite(span.b)&&span.a>=0&&span.b<=duration&&span.b-span.a>=.35;
}
export function validCinema(raw:unknown):raw is CinemaState{
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>710)return false;
  return Object.entries(raw).every(([key,v]:[string,Viewing])=>validId(key)&&v!==null&&typeof v==='object'&&!Array.isArray(v)
    &&Object.keys(v).every(k=>['at','seconds','source','step','done','loop','cleared'].includes(k))
    &&(v.source==='story')===/^[a-z]/.test(key)
    &&timestamp(v.at)&&Number.isFinite(v.seconds)&&v.seconds>=0&&v.seconds<=7200
    &&(v.cleared===undefined||timestamp(v.cleared)&&v.cleared<=v.at)
    &&Number.isInteger(v.step)&&v.step>=0&&v.step<rounds.length&&timestamp(v.done)&&v.done<64
    &&['story','publisher','youtube'].includes(v.source)&&(v.loop===undefined||validSpan(v.loop)));
}
const rank=(v:Viewing)=>JSON.stringify([v.source,v.seconds,v.step,v.loop?.a,v.loop?.b]);
export function joinCinema(a:CinemaState={},b:CinemaState={}):CinemaState{
  const out:CinemaState={};
  for(const k of [...new Set([...Object.keys(a),...Object.keys(b)])].sort()){
    if(!validId(k))continue;
    const x=a[k],y=b[k];
    if(!x||!y){out[k]=x??y;continue}
    const newer=x.at!==y.at?x.at>y.at?x:y:
      (x.cleared??0)!==(y.cleared??0)?(x.cleared??0)>(y.cleared??0)?x:y:
      rank(x)>=rank(y)?x:y;
    const cleared=Math.max(x.cleared??0,y.cleared??0);
    out[k]={...newer,done:(x.at>cleared?x.done:0)|(y.at>cleared?y.done:0),...(cleared?{cleared}:{})};
  }
  return out;
}
export function saveViewing(p:Progress,id:string,edit:Omit<Viewing,'at'|'done'|'cleared'>,stepDone?:number,now=Date.now()){
  const previous=p.cinema?.[id];
  const value:Viewing={...edit,seconds:Math.round(edit.seconds*100)/100,at:Math.max(now,(previous?.at??0)+1),
    done:(previous?.done??0)|(stepDone!==undefined?1<<stepDone:0),...(previous?.cleared?{cleared:previous.cleared}:{})};
  if(!validCinema({[id]:value}))return;
  (p.cinema??={})[id]=value;
}
export function forgetViewing(p:Progress,id:string,now=Date.now()){
  const before=p.cinema?.[id];
  if(!before||!validId(id))return;
  const at=Math.max(now,before.at+1);
  p.cinema![id]={seconds:0,done:0,step:0,source:before.source,cleared:at,at};
}
export function watchHistory(p:Progress){
  return Object.entries(p.cinema??{}).filter(([,v])=>v.at>(v.cleared??0)).sort((a,b)=>b[1].at-a[1].at);
}
export const resumeAt=(time:number,duration:number)=>Number.isFinite(time)&&time>0&&time<duration-.35?time:0;
export const watchedSteps=(mask:number)=>rounds.filter((_,i)=>mask&(1<<i)).length;
export function cueAt(cues:{start:number;end:number}[],time:number){
  const ms=Math.round(time*1000);
  return cues.findIndex(c=>ms>=c.start&&ms<c.end);
}
export function nextLoop(t:number,range:Span,repeat:boolean){
  return t+.008<range.b?'continue':repeat?'repeat':'pause';
}
export function personalSummary(text:string,script:string[]){
  const words=(v:string)=>v.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g)??[];
  const own=words(text);
  const copied=script.some(line=>words(line).join(' ')===own.join(' '));
  return {count:own.length,copied,ready:!copied&&own.length>=4&&new Set(own).size>=3};
}
