import {useEffect,useRef,useState} from 'react';
import {Icon} from './Icon';
import {playBlob,stopAll} from './audio';
import {asWav,encodeSamples} from './coupleAudio';
import {mappedExcerpt,type ClipMap} from './voiceMatch';
import Matcher from './voiceMatch.worker?worker';
import type {SoundCard} from './soundFocus';

const RATE=16000,PER_CS=RATE/100;
type Analysis={samples:Float32Array;alignment:ClipMap|null};
async function samples(blob:Blob){
  const context=new OfflineAudioContext(1,1,RATE);
  const buffer=await context.decodeAudioData(await blob.arrayBuffer());
  if(buffer.length>46*RATE||buffer.length<.3*RATE)throw Error('duration');
  return buffer.getChannelData(0).slice();
}
async function align(model:Blob,take:Float32Array,signal:AbortSignal):Promise<ClipMap|null>{
  const reference=await samples(model);
  if(signal.aborted)return null;
  const worker=new Matcher();
  try{
    return await new Promise(resolve=>{
      const timer=setTimeout(()=>finish(null),6000);
      function finish(result:ClipMap|null){
        clearTimeout(timer);
        signal.removeEventListener('abort',cancel);
        resolve(result);
      }
      const cancel=()=>finish(null);
      signal.addEventListener('abort',cancel,{once:true});
      worker.onmessage=event=>finish(event.data);
      worker.onmessageerror=worker.onerror=cancel;
      try{worker.postMessage({model:reference,take},[reference.buffer])}catch{cancel()}
    });
  }finally{worker.terminate()}
}

export function VoiceCompare({take,model,card}:{take:Blob;model?:Blob;card:SoundCard}){
  const [status,set]=useState<'idle'|'working'|'error'|'ready'>('idle');
  const [result,store]=useState<Analysis>();
  const run=useRef<AbortController>();
  useEffect(()=>()=>{run.current?.abort()},[]);
  const check=async()=>{
    if(status==='working')return;
    stopAll();
    const control=new AbortController();
    run.current=control;
    set('working');
    try{
      const audio=await samples(take);
      if(control.signal.aborted)return;
      const alignment=model?await align(model,audio,control.signal).catch(()=>null):null;
      if(control.signal.aborted)return;
      store({samples:audio,alignment});set('ready');
    }catch{if(!control.signal.aborted)set('error')}
  };
  if(result)return <WindowPlayer key={card.id} result={result} take={take} card={card}/>;
  return <div className="ear-compare">
    {status==='error'?<><p role="status">เครื่องนี้ตัดช่วงเสียงไม่ได้ ลองฟังทีละประโยคได้เลย</p>
      <button className="camp-quiet" onClick={()=>void playBlob(take)}>ฟังเสียงฉันทั้งประโยค</button></>:
      <><button className="camp-quiet" disabled={status==='working'} onClick={check}>
        <Icon name="wave" size={17}/>{status==='working'?'กำลังหาช่วงเสียง…':'เทียบกับเสียงฉัน'}</button>
      <small>หาช่วงที่คล้ายกันในเครื่องเพื่อฟังเทียบเอง ไม่มีคะแนนสำเนียง</small></>}
  </div>;
}

const secs=(value:number)=>(value/100).toFixed(2);
function WindowPlayer({take,result,card}:{take:Blob;result:Analysis;card:SoundCard}){
  const {samples,alignment}=result;
  const position=mappedExcerpt(alignment,card.audio);
  const duration=Math.floor(samples.length/PER_CS);
  const initial=position?{from:position.from,end:Math.min(duration,position.end)}:{from:0,end:Math.min(duration,400)};
  const [region,move]=useState(initial);
  const [adjust,open]=useState(false);
  const [playing,show]=useState('');
  const active=useRef(0);
  const {from,end}=region;
  const touched=from!==initial.from||end!==initial.end;
  useEffect(()=>()=>{if(active.current)stopAll();active.current=0},[]);
  const change=(range:typeof region)=>{stopAll();move(range)};
  const listen=async(all:boolean)=>{
    const label=all?'full':'cut';
    if(label===playing){stopAll();return}
    const id=++active.current;
    show(label);
    try{
      const blob=all?take:asWav(encodeSamples(samples.subarray(from*PER_CS,end*PER_CS)));
      await playBlob(blob);
    }finally{if(active.current===id){active.current=0;show('')}}
  };
  return <div className="ear-compare">
    <b role="status">{touched?'ช่วงที่เลือก':position?'ตำแหน่งโดยประมาณ':'ยังจับช่วงได้ไม่ชัด ลองฟังทั้งประโยค'}</b>
    {(position||adjust||touched)&&<>
      <div className="ear-bar" aria-hidden="true"><i style={{left:from/duration*100+'%',width:(end-from)/duration*100+'%'}}/></div>
      <div className="camp-row">
        <button className="camp-quiet" aria-pressed={playing==='cut'} onClick={()=>void listen(false)}>
          <Icon name="play" size={16} filled/>{playing==='cut'?'หยุด':'ฟังเสียงฉันช่วงนี้'}</button>
        <span>{secs(from)} – {secs(end)} วิ</span>
      </div>
      {position&&card.feature==='link'&&!touched&&position.silence>=25&&<small>มีช่วงเสียงเบาประมาณ {secs(position.silence)} วิ ลองเชื่อมทั้งสองคำในลมหายใจเดียว</small>}
    </>}
    <div className="day-actions">
      <button className="camp-link" aria-pressed={playing==='full'} onClick={()=>void listen(true)}>
        {playing==='full'?'หยุด':'ฟังเสียงฉันทั้งประโยค'}</button>
      <button className="camp-link" aria-expanded={adjust} onClick={()=>open(!adjust)}>{adjust?'ซ่อนแถบเลื่อน':'เลือกช่วงเอง'}</button>
    </div>
    {adjust&&<div className="ear-sliders">
      <label>เริ่มที่ {secs(from)} วิ<input type="range" min={0} max={duration-12} step={1} value={from} aria-valuetext={secs(from)+' วินาที'}
        onChange={e=>{const a=Number(e.target.value);change({from:a,end:Math.min(Math.max(end,a+12),a+1000)})}}/></label>
      <label>จบที่ {secs(end)} วิ<input type="range" min={from+12} max={Math.min(duration,from+1000)} step={1} value={end} aria-valuetext={secs(end)+' วินาที'}
        onChange={e=>change({from,end:Number(e.target.value)})}/></label>
      {touched&&<button className="camp-link" onClick={()=>change(initial)}>กลับช่วงเริ่มต้น</button>}
    </div>}
  </div>;
}
