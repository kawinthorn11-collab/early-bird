import { useState, type CSSProperties } from 'react';
import { useStore } from './store';
import { COURSE_WEEKS, LESSON_STOPS, PATH, continueAt, stageNumber, stageTitle, type Stop } from './path';
import { courseDraft, progressLabel } from './courseProgress';
import { WEEK_TITLES } from './courseWeeks';
import { TRACKS, episodeById, mockById, type Track } from './studyOutline';
import { DenaliSky, Meadow } from './DenaliSky';
import { Icon, type SymbolName } from './Icon';
import { go, scrollStudy } from './ui';
import { asset } from './audio';
import { picsOf } from './pics';
import { FREE_DAYS, useSignedIn } from './membership';

const marks:Record<Track|'mock',SymbolName>={
  grammar:'layers',talk:'speech',slang:'coffee',sound:'headset',vocab:'book',
  toeic:'target',ielts:'journal',mock:'trophy',
};
const tone=(s:Stop)=>s.kind==='mock'?'mock':episodeById(s.id)!.track;
const tracks=[...Object.keys(TRACKS) as Track[], 'mock'] as const;
const shortTitle=(s:string)=>s.length<47?s:s.replace(/[:：].+$/, '').trim() || s;
const center=[36,22,35,69,78];
const zig=(i:number, count:number)=>count===2?[35,66][i]:center[i];
const photoOf=(s:Stop)=>picsOf(s.id)[0]?.file;

let rememberList=false;
export function PathPage({weekParam}:{weekParam?:number}) {
  const {p}=useStore();
  const signed=useSignedIn();
  const next=continueAt(p,s=>signed!==false || s.day<=FREE_DAYS);
  const [chosen,pickWeek]=useState<number|undefined>(weekParam && COURSE_WEEKS.includes(weekParam)?weekParam:undefined);
  const week=chosen ?? next.week;
  const [listing,list]=useState(rememberList);
  const [q,search]=useState('');
  const [track,filter]=useState('');
  const [type,select]=useState('');
  const [limit,show]=useState(16);
  const query=q.trim().toLowerCase();
  const all=!!(query||track||type);
  const done=p.b2?.eps??{};
  const resultCount=LESSON_STOPS.filter(s=>done[s.id]).length;
  const examCount=PATH.filter(s=>s.kind==='mock'&&done[s.id]).length;
  const countWeek=(n:number)=>PATH.filter(s=>s.week===n&&done[s.id]).length;
  const inWeek=PATH.filter(s=>s.week===week);
  const filtered=PATH.filter(s=>{
    if (!all) return s.week===week;
    const ep=episodeById(s.id);
    if (track && track!==tone(s)) return false;
    if (type==='done' && !done[s.id]) return false;
    if (type==='todo' && done[s.id]) return false;
    if (type==='again' && (!done[s.id] || done[s.id].best>=80)) return false;
    if (type==='progress' && !courseDraft(p,s.id)) return false;
    if (['ielts','toeic'].includes(query)) return ep?.track===query || (s.kind==='mock' && s.title.toLowerCase().includes(query));
    if (/^[abc][12]$/.test(query)) return ep?.level.toLowerCase()===query;
    if (/^\d+$/.test(query)) return s.kind==='ep' && stageNumber(s.id)===+query;
    return [s.title,s.note,s.id,ep?.title_en,ep && TRACKS[ep.track].en,ep?.goal_th,mockById(s.id)?.intro_th,
      WEEK_TITLES[s.week-1]].join(' ').toLowerCase().includes(query);
  });
  const reset=()=>{search('');filter('');select('');show(16);};
  const toggle=(v:boolean)=>{rememberList=v;list(v);reset();};
  const openWeek=(n:number)=>{
    pickWeek(n); reset(); scrollStudy();
    history.replaceState(history.state,'', '#/path/'+n);
  };
  const current=courseDraft(p,next.id);
  const start=signed===false&&next.day>FREE_DAYS?'เข้าสู่ระบบเพื่อเรียนต่อ':current?'ฝึกต่อ · '+progressLabel(current):done[next.id]?'ทวนด่านนี้':'เริ่มด่านนี้';
  return <div className="path-lodge wayfinder">
    <header className="way-header"><div><span className="eb-kicker">EARLY BIRD · BU ENGLISH</span><h1>เส้นทางบทเรียน</h1></div>
      <div className="way-toggle" role="group" aria-label="มุมมองบทเรียน">
        <button aria-pressed={!listing} onClick={()=>toggle(false)}><Icon name="trail" size={18}/> แผนที่</button>
        <button aria-pressed={false} onClick={()=>go('/path/videos')}><Icon name="play" size={16}/> คลิป</button>
        <button aria-pressed={listing} onClick={()=>toggle(true)}><Icon name="search" size={17}/> ค้นหา</button>
      </div>
    </header>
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
        {all?<div className="eb-between path-result"><b role="status">พบ {filtered.length} รายการ</b>
          <button className="eb-link" onClick={reset}>ล้างตัวกรอง</button></div>:
          <nav className="week-nav" aria-label="เลือกสัปดาห์">
            <button className="eb-tool" disabled={week<=1} aria-label="สัปดาห์ก่อนหน้า" onClick={()=>openWeek(week-1)}><Icon name="left" size={19}/></button>
            <select aria-label="สัปดาห์" value={week} onChange={e=>openWeek(+e.target.value)}>
              {COURSE_WEEKS.map(n=><option key={n} value={n}>สัปดาห์ {n} / {COURSE_WEEKS.length} · {countWeek(n)}/{PATH.filter(s=>s.week===n).length} ผ่านแล้ว</option>)}
            </select>
            <button className="eb-tool" disabled={week>=COURSE_WEEKS.length} aria-label="สัปดาห์ถัดไป" onClick={()=>openWeek(week+1)}><Icon name="arrow" size={19}/></button>
            {week!==next.week && <button className="eb-link way-back" onClick={()=>openWeek(next.week)}>กลับสัปดาห์ที่ {next.week}</button>}
          </nav>}
        {!listing ? <div className="trail-board eb-paper course-map">
          <div className="trail-head">
            <DenaliSky/>
            <div className="trail-copy">
              <span>สัปดาห์ที่ {week} · {week<=8?'A2 → B1':week<=15?'B1 → B2':week<=27?'B2':'C1'}</span>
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
                const mark=gate?'lock':now?'play':score?'check':marks[tone(s)];
                return <li key={s.id} style={{'--place':pos+'%'} as CSSProperties}
                  className={[pos>50?'west':'',score?'passed':'',mock?'gate':'',now?'current':'',gate?'locked':''].join(' ')}>
                  <button className="station" aria-current={now?'step':undefined} onClick={()=>go(s.to)} title={s.title}
                    aria-label={stageTitle(s)+' '+s.title+' · '+status}>
                    <i className="medallion"><Icon name={mark} filled={mark==='play'} size={27}/></i>
                    <span className="station-name"><small>{mock?'สอบจำลอง':stageNumber(s.id)+' · '+TRACKS[episodeById(s.id)!.track].th} · {status}</small><b>{shortTitle(s.title)}</b></span>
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
              const result=done[s.id], image=photoOf(s), draft=courseDraft(p,s.id);
              return <li key={s.id}>
                <button className={next.id===s.id?'now':result?'done':''} onClick={()=>go(s.to)}>
                  <span className="chapter-num">{result?<Icon name="check" size={17}/>:s.kind==='ep'?stageNumber(s.id):<Icon name="trophy"/>}</span>
                  {image?<img width={84} height={66} alt="" src={asset(image)} loading="lazy"/>:<i><Icon name={marks[tone(s)]}/></i>}
                  <span className="chapter-text"><small>สัปดาห์ {s.week} · {s.note}</small><b>{s.title}</b></span>
                  <span className="chapter-score">{draft?progressLabel(draft):result?result.best+'%':signed===false && s.day>FREE_DAYS?'เข้าระบบ':''}</span>
                  <Icon name="next" size={17}/>
                </button>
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
          <img src={asset('denali/pete-punch.webp')} alt="พีทกับพั้นช์ที่เดนาลี"/>
          <div><span className="eb-kicker">{stageTitle(next)} · {next.note}</span>
            <h2>{next.title}</h2>
            <p>{next.kind==='ep'?'ฟังฉากสั้น จับจุด ดูคลิป แล้วลองตอบ':mockById(next.id)?.intro_th}</p>
            <button className="eb-primary" onClick={()=>go(next.to)}><Icon name="play" filled size={16}/>{start}</button>
          </div>
        </article>
        <section className="eb-paper way-record">
          <div><h2>เส้นทางของฉัน</h2><Icon name="trophy" size={22}/></div>
          <div><span>บทเรียน</span><b>{resultCount} / {LESSON_STOPS.length} ด่าน</b></div>
          <progress aria-label="จำนวนด่านที่ผ่าน" max={LESSON_STOPS.length} value={resultCount}/>
          <div><span>ข้อสอบจำลอง</span><b>{examCount} / {PATH.length-LESSON_STOPS.length} ชุด</b></div>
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
