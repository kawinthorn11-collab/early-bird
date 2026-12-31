import {useCallback,useEffect,useRef,useState} from 'react';
import {pairRequest,type PairCall} from './coupleApi';
import type {PairResponse,SharedPair,PairData} from './coupleModel';
import {asWav} from './coupleAudio';
import {playBlob,stopAll} from './audio';

const messages:Record<string,string>={
  code:'รหัสเชิญใช้ไม่ได้ ห้องอาจเต็มหรือหมดเวลาแล้ว ลองขอรหัสใหม่',
  pin:'เลขยืนยันไม่ตรงกัน ลองเช็กอีกครั้งกับอีกคน',
  nickname:'ใช้ชื่อเล่น 1–20 ตัวอักษร เว้นวรรคได้เฉพาะระหว่างคำ',
  changed:'อีกฝ่ายเพิ่งอัปเดตห้อง ตรวจข้อมูลล่าสุดแล้วลองอีกครั้ง',
  day:'เริ่มวันใหม่ตามเวลาไทยแล้ว กลับไปดูภารกิจวันนี้ได้เลย',
  plan:'ตรวจจำนวนวันและวันเดินทางอีกครั้ง',
  pending:'รอให้อีกคนตอบรายการก่อนหน้านี้ก่อน',
  gift:'ส่งของขวัญได้วันละครั้ง',
  limit:'ส่งครบ 6 ใบของวันนี้แล้ว ส่งอีกได้พรุ่งนี้',
  locked:'ยังไม่ได้ปลดล็อกของชิ้นนี้',
  turn:'ลองเช็กลำดับของทั้งคู่อีกครั้ง',
  retry:'ยังไม่ตรงกับคำนี้ ลองนึกถึงประโยคตัวอย่างอีกครั้ง',
  consent:'ตรวจข้อความและยืนยันว่าต้องการแชร์รายการนี้',
  audio:'เก็บเสียงนี้ไม่ได้ ลองอัดใหม่ หรือเลือกพูดเอง',
  gone:'เสียงนี้หมดอายุหรือเจ้าของลบออกแล้ว',
};
export type Partner=SharedPair&{data:PairData};
export type Channel={
  busy:boolean;post:(b:PairCall)=>Promise<boolean>;play:(id:string)=>Promise<void>;
  playing:string;refresh:()=>void;notice:string;now:number;
};
export type Connected=Channel&{pair:Partner};

export function usePair(member:string){
  const [reply,snapshot]=useState<PairResponse>();
  const [notice,inform]=useState(''),[busy,lock]=useState(false),[playing,sound]=useState('');
  const current=useRef<PairResponse>(),pending=useRef<AbortController>(),reading=useRef<AbortController>();
  const clip=useRef<AbortController>(),mounted=useRef(false),pauseUntil=useRef(0);
  const update=useCallback((result:PairResponse)=>{
    if(!mounted.current)return;
    const old=current.current;
    const lost=old?.pair?.active&&!result.pair;
    if(old?.pair?.id!==result.pair?.id||old?.day!==result.day){
      clip.current?.abort();stopAll();sound('');
    }
    if(old?.pair?.data?.voices.some(v=>!result.pair?.data?.voices.some(next=>v.id===next.id))&&clip.current){
      clip.current.abort();stopAll();sound('');
    }
    if(lost)inform('ปิดห้องคู่แล้ว ประวัติการเรียนส่วนตัวยังอยู่เหมือนเดิม');
    else if(old?.pair&&!result.pair)inform('คำเชิญหมดอายุหรือถูกยกเลิกแล้ว');
    if(result.error)inform(messages[result.error]??'ทำรายการไม่ได้ ลองอัปเดตห้อง');
    current.current=result;snapshot(result);
  },[]);
  const error=useCallback((e:unknown)=>{
    if(!mounted.current)return;
    const message=e instanceof Error?e.message:'';
    const slow=message.includes('หนึ่งนาที');
    pauseUntil.current=Date.now()+(slow?60000:16000);
    inform(/[ก-๙]/.test(message)?message:'ยังเชื่อมต่อไม่ได้ ลองอัปเดตห้องอีกครั้ง');
  },[]);
  const refresh=useCallback(async(auto=false)=>{
    if(!mounted.current||pending.current||reading.current||document.hidden)return;
    if(auto&&(!current.current?.pair||Date.now()<pauseUntil.current))return;
    if(!auto)inform('');
    const controller=new AbortController();reading.current=controller;
    try{
      const result=await pairRequest(member,{action:'read'},controller);
      if(reading.current!==controller)return;
      update(result);
      if(pauseUntil.current){inform('');pauseUntil.current=0}
    }catch(e){if(reading.current===controller)error(e)}
    finally{if(reading.current===controller)reading.current=undefined}
  },[member,update,error]);
  useEffect(()=>{
    mounted.current=true;void refresh();
    const show=()=>{if(!document.hidden)void refresh(!!current.current?.pair);else{clip.current?.abort();stopAll();sound('')}};
    document.addEventListener('visibilitychange',show);
    window.addEventListener('online',show);
    const timer=window.setInterval(()=>void refresh(true),8000);
    return ()=>{
      mounted.current=false;clearInterval(timer);
      document.removeEventListener('visibilitychange',show);
      window.removeEventListener('online',show);
      for(const ref of [pending,reading,clip]){ref.current?.abort();ref.current=undefined}
      stopAll();
    };
  },[refresh]);
  const post=async(b:PairCall)=>{
    if(!mounted.current||pending.current)return false;
    reading.current?.abort();reading.current=undefined;
    const controller=new AbortController();pending.current=controller;
    const r=reply,room=r?.pair;
    if(room?.id!==current.current?.pair?.id||room?.rev!==current.current?.pair?.rev||r?.day!==current.current?.day){
      pending.current=undefined;inform(messages.changed);return false;
    }
    const keys=room?{id:room.id,...(room.active&&b.action!=='leave'?{rev:room.rev,day:r?.day}:{})}:{};
    lock(true);inform('');
    try{
      const result=await pairRequest(member,{...keys,...b},controller);
      if(pending.current!==controller)return false;
      if('pair'in result||!result.error||result.error==='changed')update(result);else inform(messages[result.error]??'ลองอีกครั้ง');
      return !result.error;
    }catch(e){if(pending.current===controller)error(e);return false}
    finally{if(pending.current===controller){pending.current=undefined;lock(false)}}
  };
  const play=async(id:string)=>{
    const pair=current.current?.pair;
    if(!pair?.active||!mounted.current)return;
    clip.current?.abort();stopAll();
    if(playing===id){sound('');return}
    const controller=new AbortController();clip.current=controller;sound(id);inform('');
    try{
      const result=await pairRequest(member,{action:'listen',id:pair.id,clip:id},controller);
      if(!mounted.current||controller.signal.aborted)return;
      if(result.error||!result.audio){inform(messages.gone);void refresh(true);return}
      if(current.current?.pair?.data?.voices.some(c=>c.id===id))await playBlob(asWav(result.audio));
    }catch(e){if(clip.current===controller&&!controller.signal.aborted)error(e)}
    finally{if(clip.current===controller&&mounted.current){clip.current=undefined;sound('')}}
  };
  return {reply,channel:{busy,notice,post,play,playing,refresh:()=>void refresh(),now:reply?.now??0}};
}
