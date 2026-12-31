import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {backdrop,skies,skyAt,vistas,type Sky,type Vista} from './ambience';
import {asset} from './audio';
import {useStore} from './store';
import {Icon} from './Icon';
import './daylight.css';

export function useVista(){
  const {s}=useStore();
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{
    let timer=0;
    const tick=()=>{
      window.clearTimeout(timer);
      if(document.hidden)return;
      const time=new Date();
      setNow(time);
      timer=window.setTimeout(tick,(60-time.getMinutes())*60_000-time.getSeconds()*1000);
    };
    tick();
    document.addEventListener('visibilitychange',tick);
    return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',tick)};
  },[]);
  return skyAt(now,s.sky);
}

function Snowfall(){
  // Two depths of flakes. Negative phase offsets populate the whole scene
  // on the first frame without simulating wind in a JavaScript render loop.
  return <div className="vista-flurries">{Array.from({length:32},(_,i)=>
    <i key={i} style={{left:(i*37%101)+'%',animationDelay:'-'+((i*3.41)%14)+'s',
      animationDuration:(6+i%9)+'s','--drift':((i*11)%47-34)+'px'} as CSSProperties}/>
  )}</div>;
}

export function Landscape({mode}:{mode:Vista}){
  const {s}=useStore();
  const [failed,setFailed]=useState<Vista>();
  const here=failed===mode?'day':mode;
  const source=asset(backdrop(here));
  const sizes=import.meta.env.PROD?asset('thumbs/'+(here==='day'?'denali':'light-'+here)+'.webp')+' 1152w, '+source+(here==='day'?' 2172w':' 1536w'):undefined;
  return <div className="vista-window" aria-hidden="true">
    <img className="camp-vista" key={source} src={source} srcSet={sizes}
      sizes="(max-width: 700px) 800px, (min-width: 1250px) 1120px, 100vw"
      alt="" width="1536" height="512" onError={()=>{if(here!=='day')setFailed(here)}}/>
    {here==='aurora'?<div className="vista-lights"><i/><i/></div>:
      here==='snow'?null:<div className="vista-sun"/>}
    {!s.still&&(here==='snow'||here==='aurora')&&<Snowfall/>}
  </div>;
}

export function ScenePicker(){
  const {s,setSettings}=useStore();
  return <div className="vista-choices" role="group" aria-label="ภาพหน้าแรก">
    {(Object.keys(skies) as Sky[]).map(value=>{
      const clock=value==='auto'||value==='alaska';
      const active=(s.sky??'auto')===value;
      return <button type="button" key={value} data-clock={clock} aria-pressed={active} onClick={()=>setSettings({sky:value})}>
        {clock?<Icon name={value==='auto'?'clock':'mountain'} size={18}/>:<img loading="lazy" src={asset(import.meta.env.PROD?'thumbs/'+(value==='day'?'denali':'light-'+value)+'.webp':backdrop(value))} alt=""/>}
        <span>{skies[value]}</span>{active&&<i><Icon name="check" size={14}/></i>}
      </button>;
    })}
  </div>;
}

export function DisplayComfort(){
  const {s,setSettings}=useStore();
  return <div className="vista-comfort">
    <div className="vista-size"><span>ขนาดอักษรทั้งเว็บ</span>
      <div role="group" aria-label="ขนาดอักษรทั้งเว็บ">
        {([100,112,125] as const).map(n=>
          <button key={n} type="button" aria-pressed={(s.textScale??100)===n} onClick={()=>setSettings({textScale:n})}>{n}%</button>)}
      </div>
    </div>
    <label><input type="checkbox" checked={!!s.still} onChange={e=>setSettings({still:e.target.checked})}/>ลดการเคลื่อนไหว</label>
    <label><input type="checkbox" checked={!!s.nightPaper} onChange={e=>setSettings({nightPaper:e.target.checked})}/>ใช้โหมดกลางคืนเมื่อเปิดหนังสือ</label>
  </div>;
}

export function ChangeScene({mode}:{mode:Vista}){
  const dialog=useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="vista-trigger" aria-haspopup="dialog"
      aria-label={'ปรับหน้าจอ · '+vistas[mode]} onClick={()=>dialog.current?.showModal()}>
      <Icon name={mode==='snow'?'snow':mode==='aurora'?'moon':'sun'} size={17}/><span>{vistas[mode]}</span>
      <Icon name="down" size={14}/>
    </button>
    <dialog ref={dialog} className="vista-dialog" aria-labelledby="vista-title"
      onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      <div className="camp-page">
        <div className="camp-row">
          <h2 id="vista-title">บรรยากาศที่เดนาลี</h2>
          <button type="button" aria-label="ปิดการปรับหน้าจอ" className="camp-link" onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
        </div>
        <p>เลือกให้ภาพเปลี่ยนตามเวลา หรือตรึงฉากที่ชอบไว้ ภาพจำลองนี้ไม่ได้แสดงสภาพอากาศจริง</p>
        <ScenePicker/>
        <DisplayComfort/>
        <button className="camp-action" onClick={()=>dialog.current?.close()}>กลับไปเรียน <Icon name="arrow" size={17}/></button>
      </div>
    </dialog>
  </>;
}
