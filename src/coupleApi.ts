import {fb} from './firebase';
import type {PairResponse} from './coupleModel';

const base=import.meta.env.VITE_NOTION_PROXY?.replace(/\/$/,'');
export type PairCall={action:string;[name:string]:unknown};
export async function pairRequest(member:string,body:PairCall,controller=new AbortController()):Promise<PairResponse>{
  if(!base)throw Error('รุ่นนี้เปิดได้เฉพาะบทซ้อม');
  const {a}=await fb();
  const user=a.currentUser;
  if(!user||user.uid!==member)throw Error('กรุณาเข้าสู่ระบบอีกครั้ง');
  const token=await user.getIdToken();
  if(a.currentUser?.uid!==member)throw Error('บัญชีเปลี่ยนแล้ว');
  const timer=setTimeout(()=>controller.abort(),20000);
  try{
    const r=await fetch(base+'/couple',{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
      credentials:'omit',cache:'no-store',body:JSON.stringify(body),signal:controller.signal,
    });
    if(r.status===429)throw Error('ส่งคำขอติดกันหลายครั้ง กรุณารอหนึ่งนาที');
    if(r.status===401)throw Error('กรุณาเข้าสู่ระบบอีกครั้ง');
    if(!r.ok&&r.status!==409)throw Error('เชื่อมต่อห้องไม่ได้ ลองใหม่อีกครั้ง');
    const reply=await r.json() as PairResponse;
    if(a.currentUser?.uid!==member)throw Error('บัญชีเปลี่ยนแล้ว');
    if(!Number.isFinite(reply.now)||!reply.day)throw Error('อ่านข้อมูลในห้องไม่ได้');
    return reply;
  }finally{clearTimeout(timer)}
}

export async function clearPair(uid:string){
  const reply=await pairRequest(uid,{action:'erase-me'});
  if(reply.error||reply.pair)throw Error('ลบห้องคู่ไม่ได้');
}
