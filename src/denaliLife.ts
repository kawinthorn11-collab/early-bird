import chapters from '../content/denali-life.json';
import {normalize,arrange} from './answerTools';
import {newPlanId,noteEvidence,type Evidence} from './journey';
import {todayISO} from './dates';
import {addXp,markDone} from './store';
import type {Progress} from './types';
import type {Fork,LifeAttempt} from './lifeProgress';

export const lifeChapters=chapters;
export type Chapter=typeof chapters[number];
export const chapterFor=(id:string)=>chapters.find(s=>s.id===id);
export const panorama=(scene:string)=>['ielts','shift','rush'].includes(scene)?
  'camp/scenes/'+(scene==='rush'?'shift':scene)+'.webp':'journey/scenes/'+scene+'.webp';
export function beginLife(p:Progress,id:string,at=Date.now(),restart=false){
  if(!chapterFor(id))return;
  const record=(p.life??={})[id];
  if(record&&!restart)return;
  p.life[id]={mask:record?.mask??0,run:{uid:newPlanId(at),at,started:at,turn:0,heard:0}};
}
export function lifeCount(p:Progress){
  const done=chapters.filter(c=>p.life?.[c.id]?.mask).length;
  const routes=chapters.reduce((n,c)=>n+[0,1,1,2][p.life?.[c.id]?.mask??0],0);
  const active=chapters.filter(c=>p.life?.[c.id]?.run&&p.life[c.id].run.turn<3)
    .sort((x,y)=>p.life![y.id].run.at-p.life![x.id].run.at)[0];
  const next=active??chapters.find(c=>!p.life?.[c.id]?.mask)??chapters.find(c=>p.life?.[c.id]?.mask!==3)??chapters[0];
  return {done,routes,next,active};
}
export const lifeVoice=(c:Chapter,part:string)=>'journey/life/'+c.id+'-'+part+'.webm';
export function sceneAt(c:Chapter,r:LifeAttempt){
  const step=r.turn&&r.turn<3&&r.path!==undefined?c.paths[r.path].steps[r.turn-1]:undefined;
  const part=step?r.path+'-'+(r.turn-1):'welcome';
  const choices=step?[step.answer,step.wrong]:[...c.paths.map(p=>p.reply),c.repair];
  return {step,part,line:step?.line??c.line,src:lifeVoice(c,part),options:arrange(choices,r.uid+'-'+r.turn)};
}
const has=(line:string,key:string)=>(' '+line+' ').includes(' '+normalize(key)+' ');
export type LifeDecision={accepted:boolean;path?:Fork;missing:string[];warning?:string};
export type LifeMethod='choose'|'speech'|'text';
export function decide(c:Chapter,run:LifeAttempt,value:string):LifeDecision{
  const v=normalize(value);
  const failed={accepted:false,missing:[]};
  if(!v||run.turn>2)return failed;
  if(c.id==='allergies'&&(/\b(guarantee|safe|free of nuts|no peanuts|no nuts)\b/.test(v)&&
      !/\b(can't|cannot|can not|unable to) guarantee\b/.test(v)||/\b(definitely|absolutely|perfectly) safe\b/.test(v)))
    return {...failed,warning:'ห้ามรับประกันว่าอาหารปลอดภัยจากการแพ้ ให้หยุดรายการและแจ้งผู้จัดการหรือครัวเพื่อยืนยัน'};
  if(run.turn===0){
    if(value===c.repair)return failed;
    const exact=c.paths.findIndex(p=>p.reply===value);
    if(exact!==-1)return {accepted:true,path:exact as Fork,missing:[]};
    const paths=c.paths.map(branch=>branch.keys.some(k=>has(v,k)));
    const found=paths.filter(Boolean).length;
    if(found!==1||v.split(' ').length<2||/\b(?:don't|never|wouldn't|do not|not the)\b/.test(v))return {...failed,warning:'ลองเลือกใจความเดียวกับประโยคสั้น ๆ เพื่อให้คู่สนทนารู้ว่าคุณเลือกทางไหน'};
    return {accepted:true,path:paths.indexOf(true) as Fork,missing:[]};
  }
  const step=sceneAt(c,run).step;
  if(!step||value===step.wrong)return failed;
  if(value===step.answer)return {accepted:true,path:run.path,missing:[]};
  const missing=step.needs.filter(g=>!g.some(k=>has(v,k))).map(g=>g[0]);
  if(c.id==='order'&&run.turn===2){
    if(run.path===0&&/\b(lemonade|fries)\b/.test(v)||run.path===1&&/\b(salad|tea)\b/.test(v))return {...failed,warning:'มีรายการเดิมกับรายการใหม่ปนกัน ลองทวนเฉพาะออร์เดอร์สุดท้าย'};
  }
  return {accepted:!missing.length,path:run.path,missing};
}
export const currentLife=(p:Progress,c:Chapter,r:LifeAttempt)=>{
  const current=p.life?.[c.id]?.run;
  return current&&current.uid===r.uid&&current.turn===r.turn?current:undefined;
};
export function listenLife(p:Progress,c:Chapter,r:LifeAttempt,help:boolean,heard=true){
  const current=currentLife(p,c,r);
  if(!current||current.turn===3)return;
  if(heard)current.heard++;
  if(help)current.aided=true;
  current.at=Date.now();
}
export function actLife(p:Progress,c:Chapter,r:LifeAttempt,text:string,method:LifeMethod,at=Date.now()){
  const run=currentLife(p,c,r);
  if(!run||run.turn===3)return;
  const day=todayISO(at);
  const decision=decide(c,run,text);
  const topic='life:'+c.id+':'+(run.turn===0?'open':run.path+'-'+run.turn);
  const aid=run.aided?'hint':run.heard>1?'replay':'first';
  const entry:Evidence={kind:'life',id:run.uid+'.'+run.turn,at,day,topic,ok:decision.accepted,
    help:aid,skill:method==='speech'?'speak':method==='text'?'write':'listen'};
  noteEvidence(p,entry);
  run.at=at;
  if(!decision.accepted){
    run.aided=true;run.repaired=true;
    return decision;
  }
  const key='life-turn:'+topic;
  if(!p.days[day]?.done.includes(key)){markDone(p,key);addXp(p,run.repaired?2:5)}
  if(run.turn===0)run.path=decision.path!;
  run.turn++;
  run.heard=0;delete run.aided;delete run.repaired;
  if(run.turn===3){
    p.life![c.id].mask|=1<<run.path!;
    markDone(p,'life:'+c.id);
  }
  return decision;
}
