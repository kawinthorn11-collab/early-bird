import { useEffect, useRef, useState } from 'react';
import { asset } from './audio';
import { LoginGate } from './Account';
import { CourseVideo } from './CourseVideo';
import { Icon } from './Icon';
import { cacheKey, clipTime, fieldNotes, VIDEO_CACHE } from './lessonMedia';
import { FREE_DAYS, useSignedIn } from './membership';
import { LESSON_STOPS, stageNumber } from './path';
import { picsOf } from './pics';
import { episodes, TRACKS } from './studyOutline';
import { go, scrollStudy, studyY } from './ui';

const defaults = { query:'', topic:'', level:'', mode:'', limit:12 };
let last = defaults;
let previousScroll = 0;
const catalogue = episodes.map((ep,i) => {
  const {video,cue,focus,line} = fieldNotes[ep.id];
  const search = [ep.id,ep.title_th,ep.title_en,video.title,video.channel,focus,line,cue,TRACKS[ep.track].th].join(' ').toLowerCase();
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
      <h1>{stop.title}</h1>
      <CourseVideo note={note} poster={asset(picsOf(id)[0]?.file ?? 'denali/pete-punch.webp')} back={()=>go(stop.to)}/>
      <div className="cw-foot">
        <button className="eb-link" onClick={()=>go('/path/videos')}>เลือกคลิปอื่น</button>
        <button className="eb-primary" onClick={()=>go(stop.to)}>เรียนด่านนี้ <Icon name="arrow" size={17}/></button>
      </div>
    </article>
  </section>;
}

export default function VideoShelf({selected}:{selected?:string}) {
  return selected && LESSON_STOPS.some(s=>s.id===selected) ? <ClipRoom id={selected}/> : <Collection/>;
}

function Collection() {
  const signed=useSignedIn();
  const [f,set]=useState(last);
  const [stored,found]=useState(new Set<string>());
  const [ready,checked]=useState(false);
  const first=useRef(true);
  const update=(patch:Partial<typeof f>)=>{
    last={...f,limit:12,...patch};
    set(last);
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
    if (!first.current || !ready) return;
    const raf=requestAnimationFrame(()=>{
      if(previousScroll)scrollStudy(previousScroll);
      first.current=false;
      previousScroll=0;
    });
    return ()=>cancelAnimationFrame(raf);
  },[ready]);
  const q=f.query.trim().toLowerCase();
  const list = catalogue.filter(c=>{
    if(f.topic && c.ep.track!==f.topic || f.level && c.ep.level!==f.level) return false;
    if(f.mode==='available'&&!c.video.file || f.mode==='stored'&&!stored.has(c.ep.id) ||
        f.mode==='short'&&c.video.seconds>180 || f.mode==='free'&&c.day>FREE_DAYS) return false;
    return /^\d+$/.test(q) ? c.number===+q : q.split(/\s+/).every(word=>c.search.includes(word));
  });
  const open=(id:string)=>{
    previousScroll=studyY();
    go('/path/videos/'+id);
  };
  const modes=[
    ['', 'ทั้งหมด'], ['short','ไม่เกิน 3 นาที'], ['available','มี MP4'], ['stored','เก็บไว้ '+stored.size],
    ...(signed===false ? [['free','ลองฟรี']] : []),
  ];
  return <div className="path-lodge wayfinder video-shelf">
    <header className="way-header">
      <div><span className="eb-kicker">EARLY BIRD · LISTENING</span><h1>คลิปประจำด่าน</h1></div>
      <button className="eb-tool" onClick={()=>go('/path')}><Icon name="trail" size={17}/> บทเรียน</button>
    </header>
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
      <a className="eb-link" download="Early-Bird-Videos.csv" href={asset('course-videos.csv')}>รายชื่อและที่มา CSV ↓</a>
    </div>
    {list.length ? <div className="cinema-grid">
      {list.slice(0,f.limit).map(({ep,number,focus,video,day})=>{
        const saved=stored.has(ep.id);
        const gated=signed===false&&day>FREE_DAYS;
        return <button key={ep.id} className="cinema-item" data-track={ep.track} onClick={()=>open(ep.id)}>
          <span className="cinema-art"><span className="cinema-stamp">ด่าน {number} · {ep.level}</span>
            <strong lang="en">{focus}</strong>
            <span className="cinema-clock"><Icon name={gated?'lock':'play'} filled={!gated} size={15}/>{clipTime(video.seconds)}</span>
          </span>
          <span className="cinema-text">
            <b>{ep.title_th}</b>
            <span lang="en">{video.title}</span>
            <small>{video.channel}{saved?' · เก็บแล้ว':video.file?' · MP4':''}</small>
          </span>
        </button>;
      })}
    </div> : <div className="eb-paper eb-empty">
      <p>{f.mode==='stored'?'กด “เก็บในเครื่อง” ที่คลิป VOA เพื่อดูในเบราว์เซอร์นี้':'ไม่พบคลิปที่ตรงกัน ลองเปลี่ยนคำค้นหรือหัวข้อ'}</p>
      <button className="eb-tool" onClick={()=>update(defaults)}>ดูทุกคลิป</button>
    </div>}
    {list.length>f.limit && <button className="sb-all" onClick={()=>update({limit:f.limit+12})}>แสดงอีก {Math.min(12,list.length-f.limit)} คลิป ↓</button>}
    <p className="cinema-info">แสดงเวลาของคลิปบน YouTube · บางบทมี MP4 ฉบับที่ VOA เผยแพร่ให้ดาวน์โหลด ความยาวอาจต่างกัน</p>
  </div>;
}
