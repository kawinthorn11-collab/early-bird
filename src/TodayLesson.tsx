import { useEffect, useState, type ComponentType } from 'react';
import { Icon } from './Icon';
import {petStatus} from './petCare';
import { Companion } from './Companion';
import { useStore } from './store';
import { asset } from './audio';
import { episodeById } from './studyOutline';
import { lessonHeading, stageTitle, type Stop } from './path';
import { progressLabel, type CourseDraft } from './courseProgress';
import { go } from './ui';

export function Preview({ id, onChange, number }: { id: string; onChange?:(v:boolean)=>void; number?:number }) {
  const [open,show]=useState(false);
  const [sample,load]=useState<ComponentType<{id:string; close:()=>void}>>();
  const [unavailable,warn]=useState(false);
  useEffect(()=>{
    if (!open) return;
    let active=true;
    onChange?.(true);
    if (!sample) void import('./LessonPreview').then(({default:PreviewLesson})=>{
      if (active) load(()=>PreviewLesson);
    }).catch(()=>{ if (active) { warn(true); show(false); } });
    return ()=>{ active=false; onChange?.(false); };
  },[open,onChange]);
  const Sample=sample;
  const label=open && !Sample ? 'กำลังเปิด…' : unavailable ? 'ลองฟังใหม่' : 'ฟังตัวอย่าง';
  return <>
    <button type="button" className="camp-sample" aria-haspopup="dialog" aria-expanded={open}
      title={number ? label : undefined} aria-label={number ? label+'ด่านที่ '+number : undefined}
      onClick={()=>{ warn(false); show(!open); }}>
      <Icon name="headset" size={18}/><span>{label}</span>
    </button>
    {open && Sample && <Sample key={id} id={id} close={()=>show(false)}/>}
  </>;
}

export function TodayLesson({ next, draft, gated, done }: {
  next: Stop;
  draft?: CourseDraft;
  gated: boolean;
  done: boolean;
}) {
  const lesson = episodeById(next.id);
  const heading = lessonHeading(next.id, next.title);
  const [playing, setPlaying] = useState(false);
  const { s,p } = useStore();
  const hour=new Date().getHours(),late=hour>=22||hour<6;
  const returning=petStatus(p).daysMissed>=2;
  const manual=p.nest?.look?.value;
  const pose=manual&&manual!=='auto'?manual:(manual?undefined:s.petStyle)??(late?'sleep':'hike');
  const action = gated ? 'เข้าสู่ระบบเรียนต่อ' : draft ? 'เรียนต่อ' : done ? 'ทบทวนบทเรียน' : lesson ? 'เริ่มบทเรียน' : 'เริ่มสอบจำลอง';
  return <section className="camp-hero" aria-labelledby="today-lesson-title">
    <img className="camp-vista" src={asset('camp/denali.webp')}
      srcSet={import.meta.env.PROD ? asset('thumbs/denali.webp') + ' 1152w, ' + asset('camp/denali.webp') + ' 2172w' : undefined}
      sizes="(max-width: 620px) 560px, (min-width: 1250px) 1120px, 100vw"
      alt="" width="2172" height="724" />
    <div className="camp-intro">
      <button className="camp-tag" type="button" onClick={() => go('/path')} title="ดูเส้นทางทั้งหมด">
        <Icon name="trail" size={17}/> {stageTitle(next)} <span>·</span> {next.note} <Icon name="next" size={14}/>
      </button>
      <h1 id="today-lesson-title" title={next.title} data-long={heading.length > 30}>{heading}</h1>
      {draft ? <p>{progressLabel(draft)}</p> :
        <p lang="en" title={lesson?.title_en}>{lesson?.title_en ?? 'Check your progress'}</p>}
      <div className="camp-start">
        <button type="button" className="camp-action" data-start-audio onClick={() => go(next.to)}>
          <Icon name={gated ? 'lock' : 'play'} size={19} filled/>{action}
        </button>
        {lesson && !gated && <Preview key={next.id} id={next.id} onChange={setPlaying} />}
      </div>
    </div>
    <div className="camp-traveller" data-welcome={returning}>
      <Companion pose={playing || s.music ? 'listen' : returning?'hello':pose} size={260} interactive/>
    </div>
  </section>;
}

/** Simple choices with a visible task and a known end. */
export function ShortPractices({ id }: { id?:string }) {
  const picks = [
    { icon: 'headset', title: 'ฟังแล้วเลือก', hint: 'เกมจับความหมาย', length: '3 ข้อ', to: id ? '/ear/' + id : '/ear' },
    { icon: 'cutlery', title: 'ฟังแล้วเสิร์ฟ', hint: 'จัดถาดตามเสียง', length: '3 โต๊ะ', to: '/games/orders' },
    { icon: 'speak', title: 'ซ้อมพูดที่ร้าน', hint: 'ฟังแล้วพูดตาม', length: '90 วิ', to: '/shift-loop' },
    { icon: 'speech', title: 'คุยกับ Mr.Pete', hint: 'ซ้อมบทสนทนากับ AI', length: 'อิสระ', to: '/tutor' },
  ] as const;
  return <section className="camp-practice" aria-labelledby="camp-short-title">
    <div className="camp-row">
      <h2 id="camp-short-title">ฝึกรอบสั้น</h2>
      <button className="camp-link" onClick={() => go('/shift-loop/rescue')}>มีแค่ 30 วินาที <Icon name="arrow" size={17}/></button>
    </div>
    <div className="camp-games">
      {picks.map(item => <button className="camp-paper camp-game" key={item.to} data-icon={item.icon}
        onClick={() => go(item.to)}>
        <i><Icon name={item.icon} size={25}/></i>
        <span><b>{item.title}</b><small>{item.hint} · {item.length}</small></span>
        <Icon name="next" size={17}/>
      </button>)}
    </div>
  </section>;
}
