import {useEffect,useRef,useState} from 'react';
import {useOnline} from './connection';
import {useStore} from './store';
import {Icon} from './Icon';
import {companionId} from './avatars';
import {canStoreDrills,DRILL_CHANGED,listDrillFiles,preparePractice} from './drillCache';
import {conversations,coreReady,packSize,storedGuests} from './guestPack';

const noFiles=new Set<string>();
const supported=()=>canStoreDrills()&&!!document.createElement('audio').canPlayType('audio/webm; codecs="opus"');

export function useGuestDownload(){
  const online=useOnline();
  const [state,set]=useState({count:0,ready:false,files:noFiles,checked:false});
  useEffect(()=>{
    if(!supported()){set({count:0,ready:false,files:noFiles,checked:true});return}
    let serial=0;
    const lookup=async()=>{
      const token=++serial;
      try{
        const files=await listDrillFiles();
        const count=storedGuests(files).length;
        if(token!==serial)return;
        // Warm the current screens on return visits after a release. The
        // offline path succeeds only if this build is already present.
        const ready=coreReady(files)&&await preparePractice().then(()=>true,()=>false);
        if(serial===token)set({count,ready,files,checked:true});
      }catch{if(serial===token)set({count:0,ready:false,files:noFiles,checked:true})}
    };
    void lookup();
    addEventListener(DRILL_CHANGED,lookup);
    addEventListener('focus',lookup);
    return ()=>{serial++;removeEventListener(DRILL_CHANGED,lookup);removeEventListener('focus',lookup)};
  },[online]);
  return {count:state.count,ready:state.ready,online,complete:state.ready&&state.count===packSize,
    checked:state.checked,hasDialogs:state.ready&&conversations.every(f=>state.files.has(f)),canPlay:(file:string)=>online||state.files.has(file)};
}

export function GuestDownload(){
  const {s}=useStore();
  const {count,ready,online,complete,hasDialogs}=useGuestDownload();
  const [available]=useState(supported);
  const [busy,work]=useState<'save'|'stop'|'remove'>();
  const [done,report]=useState(0);
  const [confirm,ask]=useState(false);
  const [message,tell]=useState('');
  const controller=useRef<AbortController>();
  useEffect(()=>()=>{controller.current?.abort()},[]);
  if(!available)return null;
  const change=async(remove=false)=>{
    if(busy||controller.current)return;
    const request=controller.current=new AbortController();
    work(remove?'remove':'save');report(count);tell('');ask(false);
    try{
      const api=await import('./drillMedia');
      if(remove){
        await api.removeGuests();
        tell('ลบเฉพาะไฟล์เสียงลูกค้าจากเครื่องนี้แล้ว');
      }else{
        await api.downloadGuests(companionId(s.avatar),report,request.signal);
        if(request.signal.aborted)tell('พักการโหลดแล้ว กลับมาเก็บต่อได้');
      }
    }catch(e){
      tell(remove?'ลบได้ไม่ครบ ลองอีกครั้ง':(e as Error)?.name==='QuotaExceededError'?'พื้นที่ไม่พอ ลองเพิ่มพื้นที่ว่างแล้วเก็บต่อ':
        'เก็บได้บางส่วน ลองกดเก็บต่อเมื่อเน็ตพร้อม ถ้ายังไม่ได้ให้โหลดหน้านี้ใหม่');
    }finally{controller.current=undefined;work(undefined)}
  };
  return <section className="guest-download" aria-label="เก็บเสียงลูกค้าออฟไลน์">
    <div className="camp-row"><strong><Icon name={ready?'check':'download'} size={17}/>
      {busy==='remove'?'กำลังลบเสียง':busy?'กำลังเก็บเสียง':complete?'พร้อมฝึกออฟไลน์':ready?'ชุดเดิมใช้ออฟไลน์ได้':'ฟังได้แม้ไม่มีเน็ต'}</strong>
      <small>{busy&&busy!=='remove'?done:count} / {packSize} ไฟล์</small></div>
    {busy&&busy!=='remove'&&<progress aria-label="จำนวนไฟล์ที่เก็บแล้ว" max={packSize} value={done}/>}
    <small>{confirm?'ลบเฉพาะเสียงลูกค้าในเบราว์เซอร์นี้ ผลฝึกและด่านอื่นยังอยู่':
      complete?'ไปที่ “วันนี้” แล้วกด “ฟังลูกค้า” ได้แม้ไม่มีเน็ต':
        hasDialogs?'เพิ่มเสียงตอบอีกสำนวนได้อีก '+(packSize-count)+' ไฟล์ ชุดเดิมยังใช้ได้':
        ready?'เพิ่มเสียงสำหรับสถานการณ์ใหม่อีก '+(packSize-count)+' ไฟล์ได้เมื่อมีเน็ต เสียงเดิมยังใช้ได้':
        !online?'เชื่อมต่ออินเทอร์เน็ตเพื่อเก็บไฟล์ที่เหลือ':
          'เสียงประมาณ 6.1 MB รวมทวนวลี แยกเสียง และบทสนทนาพร้อมคำตอบสองแบบ ครั้งแรกจะเก็บหน้าฝึกกับภาพด้วย'}</small>
    <div className="day-actions">
      {busy?busy!=='remove'&&<button type="button" className="camp-link" disabled={busy==='stop'} onClick={()=>{
        work('stop');controller.current?.abort();
      }}>{busy==='stop'?'กำลังพัก…':'พักการโหลด'}</button>:confirm?<>
        <button className="camp-link" onClick={()=>ask(false)}>ยกเลิก</button>
        <button className="camp-link" onClick={()=>void change(true)}>ยืนยันลบชุดเสียงลูกค้า</button>
      </>:<>
        {!complete&&<button className="camp-quiet" disabled={!online} onClick={()=>void change()}>
          {count===packSize?'เตรียมหน้าฝึก':hasDialogs?'เก็บเสียงตอบอีกแบบ':ready?'เก็บเสียงสถานการณ์ใหม่':count?'เก็บเสียงต่อ':'เก็บเสียงลูกค้า'}</button>}
        {!!count&&<button className="camp-link" onClick={()=>{tell('');ask(true)}}><Icon name="trash" size={16}/>ลบชุดเสียงลูกค้า</button>}
      </>}
    </div>
    <span role="status">{message}</span>
  </section>;
}
