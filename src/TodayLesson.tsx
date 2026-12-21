import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { FieldArt, type Drawing } from './FieldArt';
import { asset, speak, stopAll } from './audio';
import { episodeById } from './studyOutline';
import { minutePath, stageTitle, type Stop } from './path';
import { progressLabel, type CourseDraft } from './courseProgress';
import { go } from './ui';

function Preview({id}:{id:string}) {
  const [playing, play]=useState(false);
  const [unavailable, warn]=useState(false);
  useEffect(()=>{
    if(!playing)return;
    let active=true;
    const cancel=()=>play(false);
    addEventListener('eb-listen',cancel);
    void (async()=>{
      try {
        const {fieldNotes, courseVoice}=await import('./lessonMedia');
        if(!active)return;
        let started=false;
        await speak(fieldNotes[id].line,'will',{src:courseVoice(id),onStart:()=>{started=true;},onUnavailable:()=>{started=false;}});
        if(active&&!started)warn(true);
      } catch {if(active)warn(true);}
      finally {if(active)play(false);}
    })();
    return ()=>{active=false;removeEventListener('eb-listen',cancel);stopAll();};
  },[id,playing]);
  const label=playing?'หยุดเสียง':unavailable?'ลองฟังใหม่':'ฟังตัวอย่าง';
  return <button className="start-sample" title={label} aria-label={label} aria-pressed={playing} onClick={()=>{
    if(!playing)dispatchEvent(new Event('eb-listen'));
    warn(false);play(!playing);
  }}>
    <Icon name={playing?'wave':'headset'} size={18}/><span>{label}</span>
  </button>;
}

export function TodayLesson({next,draft,gated,done}:{next:Stop;draft?:CourseDraft;gated:boolean;done:boolean}) {
  const lesson=episodeById(next.id);
  const title=lesson?.title_th ?? next.title;
  const label=gated?'เข้าสู่ระบบเพื่อเรียนต่อ':draft?'ฝึกต่อ':done?'ทบทวนบทนี้':lesson?'เริ่มด่านนี้':'เปิดข้อสอบ';
  const topic=title.length>48 ? title.split(/[:：]/)[0]:title;
  return <section className="today-lesson" aria-labelledby="today-lesson-title">
    <img className="today-scenery" src={asset('denali/morning.webp')} alt="" width="1920" height="640" />
    <img className="today-pair" src={asset('denali/listen-pals.webp')} width="896" height="598" alt="พีทและพั้นช์สวมหูฟัง ฝึกภาษาอังกฤษด้วยกัน" />
    <div className="today-lead">
      <button className="today-link" onClick={()=>go('/path/'+next.week)}>
        <Icon name="trail" size={17}/> {stageTitle(next)} <span/> {lesson?.level ?? next.note} <Icon name="next" size={14}/>
      </button>
      <h1 id="today-lesson-title" className={topic.length>31?'long-topic':''} title={title}>{topic}</h1>
      {draft ? <p>{progressLabel(draft)}</p> : lesson?<p lang="en">{lesson.title_en}</p>:<p>สัปดาห์ที่ {next.week}</p>}
      <div className="today-controls">
        <button className="start-main" onClick={()=>go(next.to)}><Icon name={gated?'lock':'play'} size={18} filled={!gated}/>{label}</button>
        {lesson&&!gated&&<>
          <button className="start-minute" onClick={()=>go(minutePath(next.id))}><Icon name="clock" size={17}/>ฝึก 1 นาที</button>
          <Preview id={next.id}/>
        </>}
      </div>
    </div>
  </section>;
}

export function Shortcuts({due,words,mini}:{due:number;words:number;mini:string}) {
  const picks:[Drawing,string,string,string][]=[
    ['coffee','ฝึก 3 นาที','สถานการณ์ในร้าน',mini],
    ['film','คลิปสั้น','ไม่เกิน 3 นาที','/path/videos/short'],
    ['words',due?'ทวนศัพท์':'สมุดศัพท์',due?due+' คำรอทวน':words?'เก็บแล้ว '+words+' คำ':'อังกฤษเป็นอังกฤษ',due?'/words/review':'/words'],
    ['chat','ถาม Mr.Pete','คุยกับติวเตอร์ AI','/tutor'],
  ];
  return <nav className="today-quick" aria-label="ทางลัดฝึกภาษา">
    {picks.map(([art,title,hint,to])=><button key={art} onClick={()=>go(to)}>
      <FieldArt name={art}/><span><b>{title}</b><small>{hint}</small></span>
      <Icon name="next" size={16}/>
    </button>)}
  </nav>;
}
