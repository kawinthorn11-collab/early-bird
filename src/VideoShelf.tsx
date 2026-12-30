import { useEffect, useState } from 'react';
import { Companion } from './Companion';
import { asset } from './audio';
import { LoginGate } from './Account';
import { CourseVideo } from './CourseVideo';
import { Icon } from './Icon';
import { cacheKey, clipDuration, clipTime, fieldNotes, youtubeThumb, VIDEO_CACHE } from './lessonMedia';
import { FREE_DAYS, useSignedIn } from './membership';
import { lessonHeading, LESSON_STOPS, stageNumber } from './path';
import { CourseTabs } from './CourseTabs';
import { episodeById, episodes, TRACKS } from './studyOutline';
import { go, listState, openFromList, scrollStudy } from './ui';

const defaults = { query:'', topic:'', level:'', mode:'', limit:12 };
let previousClip = '';
const catalogue = episodes.map((ep,i) => {
  const {video,cue,focus,line} = fieldNotes[ep.id];
  const search = [ep.id,lessonHeading(ep.id,ep.title_th),ep.title_th,ep.title_en,video.title,video.channel,focus,line,cue,TRACKS[ep.track].th].join(' ').toLowerCase();
  return { ep,video,search,focus,number:i+1,day:LESSON_STOPS[i].day };
});

function ClipRoom({ id }: {id:string}) {
  const signed = useSignedIn();
  const stop = LESSON_STOPS.find(s=>s.id===id)!;
  const note = fieldNotes[id];
  if (stop.day>FREE_DAYS && signed!==true) return <LoginGate day={stop.day} checking={signed===null} back="/path/videos"/>;
  return <section className="course-room cinema-room">
    <div className="cw-bar">
      <button className="eb-link" onClick={()=>go('/path/videos')}><Icon name="left" size={17}/> คลังคลิป</button>
      <span>ด่านที่ {stageNumber(id)} · {stop.note}</span>
    </div>
    <article className="cw-card eb-paper">
      <h1 title={stop.title}>{lessonHeading(id, stop.title)}</h1>
      <CourseVideo track={episodeById(id)!.track} note={note} back={()=>go(stop.to)}/>
      <button className="camp-link" onClick={()=>go('/cinema/'+id)}><Icon name="repeat" size={16}/> ฝึก 6 รอบและวนช่วง A–B</button>
      <div className="cw-foot">
        <button className="eb-link" onClick={()=>go('/path/videos')}>เลือกคลิปอื่น</button>
        <button className="eb-primary" onClick={()=>go(stop.to)}>เรียนด่านนี้ <Icon name="arrow" size={17}/></button>
      </div>
    </article>
  </section>;
}

export default function VideoShelf({selected}:{selected?:string}) {
  return selected && LESSON_STOPS.some(s=>s.id===selected) ? <ClipRoom id={selected}/> : <Collection short={selected==='short'}/>;
}

function Collection({short}:{short:boolean}) {
  const signed=useSignedIn();
  const [entry]=useState(()=>listState('/path/videos',short ? {...defaults,mode:'short'} : defaults));
  const [f,set]=useState(entry.filters);
  const [stored,found]=useState(new Set<string>());
  const [ready,checked]=useState(false);
  const update=(patch:Partial<typeof f>)=>{
    const next={...f,limit:12,...patch};
    set(next);
    if (next.mode!==f.mode) history.replaceState(history.state,'','#/path/videos'+(next.mode==='short'?'/short':''));
  };
  useEffect(()=>{
    let active=true;
    async function readCache(){
      try {
        if (!window.isSecureContext || !('caches' in window) || !await caches.has(VIDEO_CACHE)) return;
        const cache=await caches.open(VIDEO_CACHE);
        const keys=new Set((await cache.keys()).map(k=>k.url));
        if (active) found(new Set(catalogue.filter(c=>c.video.file && keys.has(cacheKey(c.video))).map(c=>c.ep.id)));
      } catch { /* Video playback also works without the Cache API. */ }
      finally { if(active) checked(true); }
    }
    void readCache();
    return ()=>{ active=false; };
  },[]);
  useEffect(()=>{
    if (!ready || entry.y===undefined) return;
    const raf=requestAnimationFrame(()=>scrollStudy(entry.y));
    return ()=>cancelAnimationFrame(raf);
  },[ready,entry]);
  const q=f.query.trim().toLowerCase();
  const list = catalogue.filter(c=>{
    if(f.topic && c.ep.track!==f.topic || f.level && c.ep.level!==f.level) return false;
    if(f.mode==='available'&&!c.video.file || f.mode==='stored'&&!stored.has(c.ep.id) ||
        f.mode==='short'&&clipDuration(c.video)>180 || f.mode==='free'&&c.day>FREE_DAYS) return false;
    return /^\d+$/.test(q) ? c.number===+q : q.split(/\s+/).every(word=>c.search.includes(word));
  });
  const open=(id:string)=>{
    previousClip=id;
    openFromList('/path/videos',f,'/path/videos/'+id);
  };
  const canPlay = list.filter(c=>signed===true || c.day<=FREE_DAYS);
  const shuffle=()=>{
    const choices=canPlay.filter(c=>c.ep.id!==previousClip);
    const pool=choices.length?choices:canPlay;
    if (pool.length) open(pool[Math.floor(Math.random()*pool.length)].ep.id);
  };
  const modes=[
    ['', 'ทั้งหมด'], ['short','≤ 3 นาที'], ['available','ฝึกพูดตาม'], ['stored','เก็บไว้ '+stored.size],
    ...(signed===false ? [['free','ฟรี']] : []),
  ];
  return <div className="path-lodge wayfinder video-shelf">
    <header className="way-header">
      <div className="way-title"><h1>คลิปประจำด่าน</h1><span>{catalogue.length} คลิป</span></div>
      <CourseTabs active="videos"/>
      <button className="camp-link" onClick={()=>go('/cinema')}><Icon name="film" size={18}/> English Cinema · ดูต่อและฝึกทีละประโยค</button>
    </header>
    <div className="cinema-spot">
      <Companion size={107} pose="listen"/>
      <div>
        <h2>วันนี้ฟังอะไรดี</h2>
        <p>{canPlay.length?'สุ่มจากคลิปที่เปิดได้ในรายการนี้':'ลองเปลี่ยนตัวกรองเพื่อสุ่มฟัง'}</p>
      </div>
      <button className="eb-primary" disabled={!canPlay.length} onClick={shuffle}><Icon name="dice" size={20}/> สุ่มคลิป</button>
    </div>
    <div className="path-filters">
      <label className="stacks-search"><Icon name="search"/>
        <input type="search" aria-label="ค้นหาคลิป" value={f.query} onChange={e=>update({query:e.target.value})} placeholder="เลขด่าน วลี ชื่อเรื่อง หรือช่อง"/>
      </label>
      <select aria-label="เลือกหัวข้อคลิป" value={f.topic} onChange={e=>update({topic:e.target.value})}>
        <option value="">ทุกหัวข้อ</option>
        {Object.entries(TRACKS).map(([key,t])=><option key={key} value={key}>{t.th}</option>)}
      </select>
      <select aria-label="เลือกระดับคลิป" value={f.level} onChange={e=>update({level:e.target.value})}>
        <option value="">ทุกระดับ</option>
        {['A2','B1','B2','C1'].map(l=><option key={l} value={l}>{l}</option>)}
      </select>
    </div>
    <div className="cinema-filters" role="group" aria-label="ประเภทวิดีโอ">
      {modes.map(([mode,label])=><button key={mode} aria-pressed={f.mode===mode} onClick={()=>update({mode})}>{label}</button>)}
    </div>
    <div className="cinema-total">
      <span role="status">{!ready && f.mode==='stored'?'กำลังตรวจคลิป…':list.length+' คลิป'}</span>
      {f.mode||f.level||f.query||f.topic
        ? <button className="eb-link" onClick={()=>update(defaults)}><Icon name="close" size={16}/> ล้างตัวกรอง</button>
        : <a className="eb-link" download="Early-Bird-Videos.csv" href={asset('course-videos.csv')}>รายชื่อและที่มา CSV ↓</a>}
    </div>
    {list.length ? <div className="cinema-grid">
      {list.slice(0,f.limit).map(({ep,number,focus,video,day})=>{
        const saved=stored.has(ep.id);
        const gated=signed===false&&day>FREE_DAYS;
        return <button key={ep.id} className="cinema-item" data-track={ep.track} onClick={()=>open(ep.id)}>
          <span className="cinema-visual">
            <span className="cinema-art">
              <Icon name="headset" size={42}/>
              <img alt="" loading="lazy" decoding="async" width={320} height={180}
                src={youtubeThumb(video)} referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true;}}/>
              <span className="cinema-clock"><Icon name={gated?'lock':'play'} filled={!gated} size={14}/>{clipTime(clipDuration(video))}</span>
            </span>
            <span className="cinema-stamp">ด่าน {number} · {ep.level}</span>
          </span>
          <span className="cinema-text">
            <b title={ep.title_th}>{lessonHeading(ep.id,ep.title_th)}</b>
            <span lang="en">{video.title}</span>
            <strong lang="en"><Icon name="headset" size={15}/>{focus}</strong>
            <small>{video.channel}{saved?' · เก็บแล้ว':video.file?' · ฝึกพูดตาม':''}</small>
          </span>
        </button>;
      })}
    </div> : <div className="eb-paper eb-empty">
      <p>{f.mode==='stored'?'กด “เก็บในเครื่อง” ที่คลิป VOA เพื่อดูในเบราว์เซอร์นี้':'ไม่พบคลิปที่ตรงกัน ลองเปลี่ยนคำค้นหรือหัวข้อ'}</p>
      <button className="eb-tool" onClick={()=>update(defaults)}>ดูทุกคลิป</button>
    </div>}
    {list.length>f.limit && <button className="sb-all" onClick={()=>update({limit:f.limit+12})}>แสดงอีก {Math.min(12,list.length-f.limit)} คลิป ↓</button>}
    <p className="cinema-info">คลิปที่มีป้าย “ฝึกพูดตาม” เปิดจากไฟล์ MP4 ของ VOA เลือกฟังซ้ำได้ 3, 5 หรือ 10 วินาที เวอร์ชันบน YouTube อาจยาวต่างกัน</p>
  </div>;
}
