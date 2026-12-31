import {useEffect,useRef,useState} from 'react';
import {hasVoice,useRecorder} from './speech';
import {playBlob,stopAll} from './audio';
import {Icon} from './Icon';

export type SpokenClip=Awaited<ReturnType<ReturnType<typeof useRecorder>['stop']>>;
/** Press to start, press to stop. A hidden tab, timeout, or unmount always releases the mic. */
export function VoiceTry({clip,onClip,onBusy,recognize=false,limit=40,canType=true,autoTake=0,showTime=false}:{autoTake?:number;showTime?:boolean;canType?:boolean;clip?:SpokenClip;onClip:(clip?:SpokenClip)=>void;onBusy?:(v:boolean)=>void;recognize?:boolean;limit?:number}){
  const mic=useRecorder(recognize);
  const [message,warn]=useState('');
  const [busy,lock]=useState(false);
  const stopping=useRef(false);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
  const stop=async()=>{
    if(stopping.current||!mic.rec)return;
    stopping.current=true;lock(true);
    try{
      const take=await mic.stop();
      if(!mounted.current)return;
      if(!hasVoice(take)){warn('ยังไม่ได้ยินเสียงชัด ลองพูดใกล้ไมค์ขึ้น'+(canType?'หรือเลือกพิมพ์':'หรือพูดเองโดยไม่อัดเสียง'));return}
      onClip(take);
    }catch{warn(canType?'เก็บเสียงไม่สำเร็จ ลองพิมพ์คำตอบแทนได้':'เก็บเสียงไม่สำเร็จ พูดเองโดยไม่อัดเสียงได้')}
    finally{stopping.current=false;if(mounted.current){lock(false);onBusy?.(false)}}
  };
  useEffect(()=>{
    if(!mic.rec)return;
    const timer=window.setTimeout(stop,limit*1000);
    const hide=()=>{if(document.hidden)void stop()};
    document.addEventListener('visibilitychange',hide);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',hide)};
  },[mic.rec]);
  const begin=async()=>{
    if(busy||mic.rec)return;
    stopAll();warn('');lock(true);onBusy?.(true);
    const ok=await mic.start();
    if(!mounted.current)return;
    if(ok)onClip(undefined);else onBusy?.(false);
    lock(false);
  };
  const lastAuto=useRef(0);
  const [elapsed,setTime]=useState(0);
  useEffect(()=>{
    if(!autoTake||autoTake<=lastAuto.current)return;
    lastAuto.current=autoTake;
    void begin();
  },[autoTake]);
  useEffect(()=>{
    if(!showTime||!mic.rec)return;
    const start=performance.now();
    setTime(0);
    const timer=setInterval(()=>setTime(Math.floor((performance.now()-start)/1000)),500);
    return ()=>clearInterval(timer);
  },[showTime,mic.rec]);
  return <div className="voice-try">
    <div className="day-actions">
      <button type="button" className="camp-quiet" disabled={busy} aria-pressed={mic.rec} onClick={mic.rec?stop:begin}>
        <Icon name="speak" size={18}/>{mic.rec?'หยุดอัด':clip?'อัดใหม่':'เริ่มอัดเสียง'}</button>
      {mic.rec&&<meter min="-65" max="-5" value={mic.db} aria-label="ระดับเสียงพูด"/>}
      {clip&&!mic.rec&&<button type="button" className="camp-link" onClick={()=>{stopAll();void playBlob(clip.blob).catch(()=>warn('เปิดเสียงที่อัดไว้ไม่ได้'))}}>
        <Icon name="play" size={15} filled/>ฟังตัวเอง · {Math.round(clip.seconds)} วิ</button>}
    </div>
    {showTime&&mic.rec&&<small><b role="status">พูดได้เลย</b> · {elapsed} / {limit} วิ</small>}
    {!mic.rec&&!clip&&<small>{recognize?'ระบบรู้จำเสียงของเบราว์เซอร์อาจส่งเสียงไปประมวลผลภายนอก':'อัดและฟังเฉพาะบนเครื่อง'} · สูงสุด {limit} วินาที</small>}
    {(message||mic.err)&&<p role="alert">{message||'เปิดไมค์ไม่ได้ ลองตรวจสิทธิ์ไมค์'+(canType?'หรือเลือกพิมพ์':'หรือพูดเองโดยไม่อัดเสียง')}</p>}
  </div>;
}
