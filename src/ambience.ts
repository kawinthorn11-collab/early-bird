import type {TrackId} from './music';

export const vistas={
  dawn:'แสงเช้า',day:'แดดใส',snow:'วันหิมะตก',sunset:'แสงเย็น',aurora:'แสงเหนือ',
} as const;
export type Vista=keyof typeof vistas;
export type Sky='auto'|'alaska'|Vista;
export const skies={auto:'ตามเวลาเครื่อง',alaska:'ตามเวลาอลาสกา',...vistas} as const;
export const isVista=(s:unknown):s is Vista=>typeof s==='string'&&Object.hasOwn(vistas,s);
export const backdrop=(id:Vista)=>id==='day'?'camp/denali.webp':'camp/light/'+id+'.webp';

// These are illustrated scenes, never a weather report. Use the device's
// calendar by default. Anchorage keeps the Denali option correct across DST.
export function skyAt(time:Date,pref?:Sky):Vista{
  if(isVista(pref))return pref;
  let hour=time.getHours(),month=time.getMonth()+1;
  if(pref==='alaska'){
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Anchorage',month:'numeric',hour:'numeric',hourCycle:'h23'}).formatToParts(time);
    hour=Number(parts.find(p=>p.type==='hour')?.value);
    month=Number(parts.find(p=>p.type==='month')?.value);
  }
  if(hour<5||hour>=20)return 'aurora';
  if(hour<9)return 'dawn';
  if(hour>=17)return 'sunset';
  return month<=3||month>=11?'snow':'day';
}

export const songFor=(path:string):'sky'|'trail'|'cafe'=>{
  const [route,sub]=path.replace(/^#?\//,'').split('/');
  if(route==='practice'&&(sub==='read'||sub==='write'))return 'sky';
  if(['books','read','memory','words','journal','plan','course','vocab','portfolio','calm','toeic','mock','placement','skills','write'].includes(route))return 'sky';
  if(['lab','couple','life','tutor','shift','shift-loop','speak','interview','survival','builder','unit','radio','mini','voice-progress'].includes(route)||
    route==='path'&&sub==='roles'||route==='practice'&&sub==='speak')return 'cafe';
  return 'trail';
};
export function trackFor(choice:{adaptiveMusic?:boolean;musicTrack:TrackId},path:string){
  return choice.adaptiveMusic?songFor(path):choice.musicTrack;
}
