import {useEffect,useRef,useState} from 'react';
import {useOnline} from './connection';
import {useStore} from './store';
import {Icon} from './Icon';
import {companionId} from './avatars';
import {canStoreDrills,DRILL_CHANGED,listDrillFiles,preparePractice} from './drillCache';
import {packSize,storedGuests} from './guestPack';

const supported=()=>canStoreDrills()&&!!document.createElement('audio').canPlayType('audio/webm; codecs="opus"');

export function useGuestDownload(){
  const online=useOnline();
  const [state,set]=useState({count:0,ready:false});
  useEffect(()=>{
    if(!supported())return;
    let serial=0;
    const lookup=async()=>{
      const token=++serial;
      try{
        const count=storedGuests(await listDrillFiles()).length;
        if(token!==serial)return;
        // Warm the current screens on return visits after a release. The
        // offline path succeeds only if this build is already present.
        const ready=count===packSize&&await preparePractice().then(()=>true,()=>false);
        if(serial===token)set({count,ready});
      }catch{if(serial===token)set({count:0,ready:false})}
    };
    void lookup();
    addEventListener(DRILL_CHANGED,lookup);
    addEventListener('focus',lookup);
    return ()=>{serial++;removeEventListener(DRILL_CHANGED,lookup);removeEventListener('focus',lookup)};
  },[online]);
  return {...state,online};
}

export function GuestDownload(){
  const {s}=useStore();
  const {count,ready,online}=useGuestDownload();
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
      {busy==='remove'?'กำลังลบเสียง':busy?'กำลังเก็บเสียง':ready?'พร้อมฝึกออฟไลน์':'ฟังได้แม้ไม่มีเน็ต'}</strong>
      <small>{busy&&busy!=='remove'?done:count} / {packSize} ไฟล์</small></div>
    {busy&&busy!=='remove'&&<progress aria-label="จำนวนไฟล์ที่เก็บแล้ว" max={packSize} value={done}/>}
    <small>{confirm?'ลบเฉพาะเสียงลูกค้าในเบราว์เซอร์นี้ ผลฝึกและด่านอื่นยังอยู่':
      ready?'ไปที่ “วันนี้” แล้วกด “ฟังลูกค้า” ได้แม้ไม่มีเน็ต':
        !online?'เชื่อมต่ออินเทอร์เน็ตเพื่อเก็บไฟล์ที่เหลือ':
          'เสียง 3.9 MB รวมคำอธิบาย ตัวอย่างตอบ และแบบฝึกแยกเสียง ครั้งแรกจะเก็บหน้าฝึกและภาพเพิ่มด้วย'}</small>
    <div className="day-actions">
      {busy?busy!=='remove'&&<button type="button" className="camp-link" disabled={busy==='stop'} onClick={()=>{
        work('stop');controller.current?.abort();
      }}>{busy==='stop'?'กำลังพัก…':'พักการโหลด'}</button>:confirm?<>
        <button className="camp-link" onClick={()=>ask(false)}>ยกเลิก</button>
        <button className="camp-link" onClick={()=>void change(true)}>ยืนยันลบชุดเสียงลูกค้า</button>
      </>:<>
        {!ready&&<button className="camp-quiet" disabled={!online} onClick={()=>void change()}>
          {count===packSize?'เตรียมหน้าฝึก':count?'เก็บเสียงต่อ':'เก็บเสียงลูกค้า'}</button>}
        {!!count&&<button className="camp-link" onClick={()=>{tell('');ask(true)}}><Icon name="trash" size={16}/>ลบชุดเสียงลูกค้า</button>}
      </>}
    </div>
    <span role="status">{message}</span>
  </section>;
}
