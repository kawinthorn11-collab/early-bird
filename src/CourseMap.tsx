import { StudySheets } from './StudySheets';
import { useEffect, useState, type CSSProperties } from 'react';
import { useCourseQueue } from './courseQueue';
import { CourseTabs } from './CourseTabs';
import { useStore } from './store';
import { lessonHeading, COURSE_WEEKS, LESSON_STOPS, PATH, continueAt, stageNumber, stageTitle, type Stop } from './path';
import { courseDraft, progressLabel } from './courseProgress';
import { WEEK_TITLES } from './courseWeeks';
import { TRACKS, episodeById, mockById, type Track } from './studyOutline';
import { Companion } from './Companion';
import { Preview } from './TodayLesson';
import { Meadow } from './DenaliSky';
import { Icon, type SymbolName } from './Icon';
import { go, listState, openFromList, scrollStudy } from './ui';
import { asset } from './audio';
import { FieldArt, type Drawing } from './FieldArt';
import { FREE_DAYS, useSignedIn } from './membership';

const briefTrack=(k:Track)=>k==='slang'?'สแลง':k==='sound'?'ออกเสียง':TRACKS[k].th;
const marks:Record<Track|'mock',SymbolName>={
  grammar:'layers',talk:'speech',slang:'coffee',sound:'headset',vocab:'book',
  toeic:'target',ielts:'journal',mock:'trophy',
};
const tone=(s:Stop)=>s.kind==='mock'?'mock':episodeById(s.id)!.track;
const tracks=[...Object.keys(TRACKS) as Track[], 'mock'] as const;
const center=[36,22,35,69,78];
const zig=(i:number, count:number)=>count===2?[35,66][i]:center[i];
const subjectArt:Record<Track,Drawing>={
  grammar:'books', talk:'chat', slang:'coffee', sound:'film', vocab:'words', toeic:'words', ielts:'books',
};

export function PathPage({weekParam,listing=false}:{weekParam?:number; listing?:boolean}) {
  const {p}=useStore();
  const signed=useSignedIn();
  const {due}=useCourseQueue();
  const next=continueAt(p,s=>signed!==false || s.day<=FREE_DAYS);
  const [chosen,pickWeek]=useState<number|undefined>(weekParam && COURSE_WEEKS.includes(weekParam)?weekParam:undefined);
  const week=chosen ?? next.week;
  const [entry]=useState(()=>listState('/path/find',{q:'',track:'',type:'',limit:16}));
  const [q,search]=useState(entry.filters.q);
  const [track,filter]=useState(entry.filters.track);
  const [type,select]=useState(entry.filters.type);
  const [limit,show]=useState(entry.filters.limit);
  useEffect(()=>{
    if (!listing || entry.y===undefined) return;
    const raf=requestAnimationFrame(()=>scrollStudy(entry.y));
    return ()=>cancelAnimationFrame(raf);
  },[entry,listing]);
  const query=q.trim().toLowerCase();
  const hasFilters=!!(query||track||type);
  const done=p.b2?.eps??{};
  const resultCount=LESSON_STOPS.filter(s=>done[s.id]).length;
  const examCount=PATH.filter(s=>s.kind==='mock'&&done[s.id]).length;
  const countWeek=(n:number)=>PATH.filter(s=>s.week===n&&done[s.id]).length;
  const inWeek=PATH.filter(s=>s.week===week);
  const weeklyLessons = inWeek.flatMap(s=>episodeById(s.id) ?? []);
  const levels = Array.from(new Set(weeklyLessons.map(s=>s.level))).sort().join(' · ');
  const currentLesson=episodeById(next.id);
  const here=weeklyLessons.find(ep=>!done[ep.id]) ?? weeklyLessons[0];
  const scene=here?.track ?? 'ielts';
  const [previewing, preview] = useState(false);
  const unlocked = signed === true || next.day<=FREE_DAYS;
  const filtered=PATH.filter(s=>{
    if (!listing) return false;
    const ep=episodeById(s.id);
    if (track && track!==tone(s)) return false;
    if (type==='done' && !done[s.id]) return false;
    if (type==='todo' && done[s.id]) return false;
    if (type==='again' && (!done[s.id] || done[s.id].best>=80)) return false;
    if (type==='progress' && !courseDraft(p,s.id)) return false;
    if (['ielts','toeic'].includes(query)) return ep?.track===query || (s.kind==='mock' && s.title.toLowerCase().includes(query));
    if (/^[abc][12]$/.test(query)) return ep?.level.toLowerCase()===query;
    if (/^\d+$/.test(query)) return s.kind==='ep' && stageNumber(s.id)===+query;
    return [lessonHeading(s.id,s.title),s.title,s.note,s.id,ep?.title_en,ep && TRACKS[ep.track].en,ep?.goal_th,mockById(s.id)?.intro_th,
      WEEK_TITLES[s.week-1]].join(' ').toLowerCase().includes(query);
  });
  const reset=()=>{search('');filter('');select('');show(16);};
  const openWeek=(n:number)=>{
    pickWeek(n); reset(); scrollStudy();
    history.replaceState(history.state,'', '#/path/'+n);
  };
  const current=courseDraft(p,next.id);
  const start=signed===false&&next.day>FREE_DAYS?'เข้าสู่ระบบเพื่อเรียนต่อ':current?'ฝึกต่อ · '+progressLabel(current):done[next.id]?'ทวนด่านนี้':'เริ่มด่านนี้';
  return <div className="path-lodge wayfinder">
    <header className="way-header"><div className="way-title"><h1>บทเรียน</h1>
        <span>{resultCount} / {LESSON_STOPS.length} ด่าน</span>
        <a className="path-bu" href="#/plan"><Icon name="path" size={18}/>หลักสูตร BU<Icon name="next" size={14}/></a>
      </div>
      <CourseTabs active={listing?'find':'map'} week={week}/>
    </header>
    {due.length>0 && <button className="review-link" onClick={()=>go('/path/review')}>
      <Icon name="repeat" size={20}/><span>มี {due.length} ข้อรอทวน · เริ่มรอบสั้น {Math.min(3,due.length)} ข้อ</span><Icon name="next" size={16}/>
    </button>}
    <div className="way-layout">
      <section className="way-main" aria-label="บทเรียนรายสัปดาห์">
        {listing && <div className="path-filters">
          <label className="stacks-search"><Icon name="search"/><input type="search" aria-label="ค้นหาบทเรียน" value={q}
            onChange={e=>{search(e.target.value);show(16);}} placeholder="ชื่อด่าน เลขด่าน หรือระดับ"/></label>
          <select aria-label="หัวข้อ" value={track} onChange={e=>{filter(e.target.value);show(16);}}>
            <option value="">ทุกหัวข้อ</option>
            {tracks.map(k=><option key={k} value={k}>{k==='mock'?'ข้อสอบจำลอง':TRACKS[k].th}</option>)}
          </select>
          <select aria-label="สถานะบทเรียน" value={type} onChange={e=>{select(e.target.value);show(16);}}>
            <option value="">ทุกสถานะ</option><option value="progress">กำลังเรียน</option>
            <option value="todo">ยังไม่จบ</option><option value="done">เรียนจบแล้ว</option><option value="again">คะแนนต่ำกว่า 80%</option>
          </select>
        </div>}
        {listing?<div className="eb-between path-result">
          <b role="status">{hasFilters?'พบ '+filtered.length+' รายการ':LESSON_STOPS.length+' ด่าน · ข้อสอบจำลอง '+(PATH.length-LESSON_STOPS.length)+' ชุด'}</b>
          {hasFilters && <button className="eb-link" onClick={reset}>ล้างตัวกรอง</button>}</div>:
          <nav className="week-nav" aria-label="เลือกสัปดาห์">
            <button className="eb-tool" disabled={week<=1} aria-label="สัปดาห์ก่อนหน้า" onClick={()=>openWeek(week-1)}><Icon name="left" size={19}/></button>
            <select aria-label="สัปดาห์" value={week} onChange={e=>openWeek(+e.target.value)}>
              {COURSE_WEEKS.map(n=><option key={n} value={n}>สัปดาห์ {n} / {COURSE_WEEKS.length}{countWeek(n)===PATH.filter(s=>s.week===n).length?' ✓':''}</option>)}
            </select>
            <button className="eb-tool" disabled={week>=COURSE_WEEKS.length} aria-label="สัปดาห์ถัดไป" onClick={()=>openWeek(week+1)}><Icon name="arrow" size={19}/></button>
            {week!==next.week && <button className="eb-link way-back" onClick={()=>openWeek(next.week)}>กลับสัปดาห์ที่ {next.week}</button>}
          </nav>}
        {!listing ? <div key={week} className="trail-board eb-paper course-map">
          <div className="trail-head">
            <img src={asset('camp/scenes/' + scene + '.webp')} className="camp-map-land" alt=""/>
            <div className="camp-map-pal"><Companion pose={countWeek(week)===inWeek.length?'win':'hike'} size={130}/></div>
            <div className="trail-copy">
              <span>สัปดาห์ที่ {week} · {levels || 'สอบจำลอง'}</span>
              <h2>{WEEK_TITLES[week-1]}</h2>
              <div className="trail-meter"><div>{inWeek.map(s=><i key={s.id} className={done[s.id]?'filled':''}/>)}</div>
                <small>{countWeek(week)} / {inWeek.length} ผ่านแล้ว</small></div>
            </div>
          </div>
          <div className="alpine">
            <Meadow/>
            <svg className="route-line" viewBox={`0 0 1000 ${inWeek.length*100}`} preserveAspectRatio="none" aria-hidden="true">
              {inWeek.slice(1).map((s,i)=>{
                const x=zig(i,inWeek.length)*10,y=i*100,z=zig(i+1,inWeek.length)*10;
                return <path key={s.id} d={`M${x} ${y+50}C${x} ${y+115} ${z} ${y+85} ${z} ${y+150}`}
                  className={done[inWeek[i].id]?'travelled':''} fill="none" vectorEffect="non-scaling-stroke"/>;
              })}
            </svg>
            <ol className="alpine-steps" aria-label={'ด่านสัปดาห์ที่ '+week}>
              {inWeek.map((s,i)=>{
                const pos=zig(i,inWeek.length), run=courseDraft(p,s.id), score=done[s.id];
                const now=next.id===s.id, mock=s.kind==='mock', gate=s.day>FREE_DAYS && signed===false;
                const status=gate?'เข้าสู่ระบบ':run?progressLabel(run):score?score.best+'%':now?'เริ่มตรงนี้':mock?s.note.split(' · ').pop():episodeById(s.id)?.level;
                const mark=gate?'lock':score?'check':now?'play':marks[tone(s)];
                return <li key={s.id} style={{'--place':pos+'%'} as CSSProperties}
                  className={[pos>50?'west':'',score?'passed':'',mock?'gate':'',now?'current':'',gate?'locked':''].join(' ')}>
                  <button className="station" data-start-audio aria-current={now?'step':undefined} onClick={()=>go(s.to)} title={s.title}
                    aria-label={stageTitle(s)+' '+lessonHeading(s.id,s.title)+' · '+status}>
                    <i className="medallion"><Icon name={mark} filled={mark==='play'} size={27}/></i>
                    <span className="station-name"><small>{mock?'สอบจำลอง':stageNumber(s.id)+' · '+briefTrack(episodeById(s.id)!.track)} · {status}</small><b>{lessonHeading(s.id,s.title)}</b></span>
                  </button>
                </li>;
              })}
            </ol>
          </div>
          <div className="trail-switch">
            <button className="eb-link" onClick={()=>go('/b2')}><Icon name="layers" size={15}/> หลักสูตร</button>
            <button className="eb-link" onClick={()=>week<COURSE_WEEKS.length?openWeek(week+1):openWeek(next.week)}>
              {week<COURSE_WEEKS.length?'สัปดาห์ถัดไป':'กลับจุดที่เรียน'} <Icon name="next" size={16}/></button>
          </div>
        </div> : <>
          <ol className="chapter-list">
            {filtered.slice(0,limit).map(s=>{
              const result=done[s.id], subject=tone(s), draft=courseDraft(p,s.id);
              const sample=s.kind==='ep' && (s.day<=FREE_DAYS || signed===true);
              return <li key={s.id} data-sample={sample}>
                <button className={next.id===s.id?'now':result?'done':''} onClick={()=>openFromList('/path/find',{q,track,type,limit},s.to)}>
                  <span className="chapter-num">{result?<Icon name="check" size={17}/>:s.kind==='ep'?stageNumber(s.id):<Icon name="trophy"/>}</span>
                  <i>{subject==='mock'?<Icon name="trophy" size={28}/>:<FieldArt name={subjectArt[subject]}/>}</i>
                  <span className="chapter-text"><small>สัปดาห์ {s.week} · {s.note}</small><b>{s.title}</b></span>
                  <span className="chapter-score">{draft?progressLabel(draft):result?result.best+'%':signed===false && s.day>FREE_DAYS?'เข้าระบบ':''}</span>
                  {!sample && <Icon name="next" size={17}/>}
                </button>
                {sample && <Preview id={s.id} number={stageNumber(s.id)}/>}
              </li>;
            })}
          </ol>
          {filtered.length>limit && <button className="sb-all" onClick={()=>show(limit+16)}>แสดงอีก {Math.min(16,filtered.length-limit)} รายการ ↓</button>}
          {!filtered.length && <div className="eb-empty eb-paper"><p>{type==='again'?'ยังไม่มีด่านที่ได้คะแนนต่ำกว่า 80%':'ไม่พบด่านในชุดนี้'}</p>
            <button className="eb-tool" onClick={reset}>เลือกใหม่</button></div>}
        </>}
      </section>
      <aside className="way-side">
        <article className="eb-paper way-next">
          <div className="way-picture">
            <img className="way-landscape" src={asset('camp/denali.webp')} alt=""/>
            <Companion pose={previewing?'listen':'read'} size={148}/>
          </div>
          <div><span className="eb-kicker">{stageTitle(next)} · {next.note}</span>
            <h2 title={next.title}>{lessonHeading(next.id,next.title)}</h2>
            <p lang={currentLesson ? 'en' : 'th'}>{currentLesson?.title_en ?? mockById(next.id)?.intro_th}</p>
            <button className="eb-primary" data-start-audio onClick={()=>go(next.to)}><Icon name={unlocked?'play':'lock'} filled size={16}/>{start}</button>
            {currentLesson && unlocked && <div className="camp-try">
              <Preview key={next.id} id={next.id} onChange={preview}/>
              <button type="button" className="camp-link" data-start-audio onClick={()=>go('/ear/' + next.id)}>
                <Icon name="game" size={17}/> เกมฝึกฟัง
              </button>
            </div>}
          </div>
        </article>
        <section className="eb-paper way-record">
          <div><h2>เส้นทางของฉัน</h2><Icon name="trophy" size={22}/></div>
          <div><span>บทเรียน</span><b>{resultCount} / {LESSON_STOPS.length} ด่าน</b></div>
          <progress aria-label="จำนวนด่านที่ผ่าน" max={LESSON_STOPS.length} value={resultCount}/>
          <div><span>ข้อสอบจำลอง</span><b>{examCount} / {PATH.length-LESSON_STOPS.length} ชุด</b></div>
          <StudySheets/>
          {signed===false && <p>เริ่มฟรี {FREE_DAYS} ด่านแรก เข้าสู่ระบบเพื่อเรียนครบทุกด่าน</p>}
        </section>
        <div className="path-switch">
          <button onClick={()=>go('/mini')}><Icon name="coffee"/> ฝึก 3 นาที</button>
          <button onClick={()=>go('/clips')}><Icon name="headset"/> คลิปเสริม</button>
          <button onClick={()=>go('/placement')}><Icon name="target"/> วัดระดับ</button>
          <button onClick={()=>go('/games')}><Icon name="reward"/> มินิเกม</button>
          <button onClick={()=>go('/toeic')}><Icon name="pdf"/> TOEIC</button>
          <button onClick={()=>go('/b2')}><Icon name="book"/> หลักสูตร</button>
        </div>
      </aside>
    </div>
  </div>;
}
