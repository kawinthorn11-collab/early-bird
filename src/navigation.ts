import type {SymbolName} from './Icon';

export type MainTab={path:string;icon:SymbolName;label:string;routes:string[]};

// Every public destination has one home, including deep links and old bookmarks.
export const destinations:MainTab[]=[
  {path:'',icon:'home',label:'วันนี้',routes:['','session','daily']},
  {path:'path',icon:'trail',label:'บทเรียน',routes:['path','b2','ep','course','lesson','plan','calendar','advisor','learn','mock','guide','check']},
  {path:'practice',icon:'headset',label:'ฝึกภาษา',routes:['practice','life','unit','lab','write','ear','shift','shift-loop','radio','mini','speak','survival','interview','builder','tutor','calm','games','run','toeic']},
  {path:'books',icon:'book',label:'ห้องสมุด',routes:['books','read','words','memory','cinema','clips','clip','videos','video','vocab']},
  {path:'me',icon:'user',label:'ตัวฉัน',routes:['me','journal','placement','skills','voice-progress','pet','portfolio','notion-done','account','settings','friends','couple','privacy','admin','more']},
];
export const tabFor=(route:string)=>destinations.find(t=>t.routes.includes(route))??destinations[0];
