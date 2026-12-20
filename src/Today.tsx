// Home, the full path and the "more" page, laid out like a scrapbook: open the app and see one thing to do today.
import { lazy, Suspense, useState } from 'react';
import { useStore } from './store';
import { PATH, todayOf, type Stop } from './path';
import { episodeById, mockById, TRACKS } from './studyOutline';
import { Lodge } from './Lodge';
import { Icon, type SymbolName } from './Icon';
import { BOOKS } from './bookCatalog';
import { picsOf } from './pics';
import { asset } from './audio';
import { todayISO } from './dates';
import { go } from './ui';
import { FREE_DAYS, useSignedIn } from './membership';
import { KINDS, clipDone, clipsForDay } from './clips';
import { Ring } from './fx';
const Phrases = lazy(()=>import('./Phrases'));

const picOf = (st: Stop) => { const f = picsOf(st.id)[0]?.file; return f ? asset(f) : null; };
const toneOf = (st: Stop) => (st.kind === 'mock' ? 'mock' : episodeById(st.id)?.track ?? 'grammar');
const aboutOf = (st: Stop) => (st.kind === 'mock' ? mockById(st.id)?.intro_th : episodeById(st.id)?.goal_th) ?? '';

export function TodayPage({ unit }: {unit?:string}) {
  const { p } = useStore();
  const t = todayOf(p);
  return <Lodge unitId={unit} extras={<Suspense fallback={null}><DayPlan day={t.now.day} lessonDone={t.doneToday} /><Phrases /></Suspense>} />;
}

/** Today's list: the path lesson plus one shadowing clip, one teaching clip and one song. */
function DayPlan({ day, lessonDone }: { day: number; lessonDone: boolean }) {
  const { p } = useStore();
  const today = todayISO();
  const clips = clipsForDay(day);
  if (!clips.length) return null;
  const done = [lessonDone, ...clips.map((c) => clipDone(p, c.id, today))];
  return (
    <section className="sb-plan" aria-labelledby="plan-h">
      <h2 id="plan-h">แผนวันนี้ <Ring value={done.filter(Boolean).length} max={done.length} label={`ทำแล้ว ${done.filter(Boolean).length} จาก ${done.length}`}>{done.filter(Boolean).length}/{done.length}</Ring></h2>
      <ol>
        <li className={lessonDone ? 'done' : ''}><div className="plan-row"><span className="plan-tick" aria-hidden="true">{lessonDone ? '✓' : '1'}</span><span><b>บทเรียนหลัก</b><small>ตามเส้นทาง วันที่ {day}</small></span></div></li>
        {clips.map((c, i) => (
          <li key={c.id} className={done[i + 1] ? 'done' : ''}>
            <button className="plan-row fx-glow" onClick={() => go(`/clip/${c.id}`)}>
              <span className="plan-tick" aria-hidden="true">{done[i + 1] ? '✓' : i + 2}</span>
              <img src={`https://i.ytimg.com/vi/${c.id}/mqdefault.jpg`} alt="" loading="lazy" width={96} height={54} />
              <span><b>{KINDS[c.kind].icon} {c.title_th}</b><small>{KINDS[c.kind].th} · {c.minutes} นาที · {c.level}</small></span>
            </button>
          </li>
        ))}
      </ol>
      <button className="link" onClick={() => go('/clips')}>ดูคลิปทั้งหมด →</button>
    </section>
  );
}

export function PathPage() {
  const { p } = useStore();
  const signed = useSignedIn();
  const t = todayOf(p);
  const done = p.b2?.eps ?? {};
  const next = t.doneToday && t.next ? t.next : t.now;
  const firstWeek = next.week;
  const [week,setWeek] = useState(firstWeek);
  const [q,search] = useState('');
  const [track,filter] = useState('');
  const [type,select] = useState('');
  const [limit,show] = useState(16);
  const term = q.trim().toLowerCase();
  const all = !!(term || track || type);
  const weeks = [...new Set(PATH.map(st=>st.week))];
  const doneInWeek = (n:number) => PATH.filter(st=>st.week === n && done[st.id]).length;
  const filtered = PATH.filter(st => {
    if (!all) return st.week === week;
    const ep = episodeById(st.id);
    if (track && track !== toneOf(st)) return false;
    if (type === 'done' && !done[st.id]) return false;
    if (type === 'todo' && done[st.id]) return false;
    if (type === 'again' && (!done[st.id] || done[st.id].best >= 80)) return false;
    if (term === 'ielts' || term === 'toeic') return ep?.track === term || (st.kind === 'mock' && st.title.toLowerCase().includes(term));
    if (/^[ab][12]$/.test(term)) return ep?.level.toLowerCase() === term;
    return [st.title,st.note,st.id,st.day,ep?.title_en,ep?.level,ep && TRACKS[ep.track].en,aboutOf(st)].join(' ').toLowerCase().includes(term);
  });
  const reset = (n:number) => { setWeek(n); search(''); filter(''); select(''); show(16); };
  const options = (['grammar','talk','toeic','ielts','vocab','sound','slang','mock'] as const);
  const pic = picOf(next);
  return <div className="path-lodge">
    <div className="path-title">
      <div><span className="eyeline"><Icon name="path" size={18}/> EARLY BIRD · A2 — B2</span><h1>บทเรียนของฉัน</h1></div>
      <button className="eb-tool" onClick={()=>go('/placement')}><Icon name="target" size={18}/>วัดระดับภาษา</button>
    </div>
    <section className="path-current eb-paper">
      {pic && <img src={pic} alt="" />}
      <div>
        <span className="eb-kicker">{done[next.id]?'ทบทวน':'เรียนต่อ'} · บทที่ {next.day} · {next.note}</span>
        <h2>{next.title}</h2><p>{aboutOf(next)}</p>
        <button className="eb-primary" onClick={()=>go(next.to)}><Icon name="play" size={16} filled/>{next.day>FREE_DAYS && signed!==true?'เข้าสู่ระบบเพื่อเรียนต่อ':done[next.id]?'ทบทวนบทนี้':'เริ่มบทนี้'}</button>
      </div>
      <div className="path-stats">
        <small>เรียนจบแล้ว</small><b>{t.doneCount}<span> / {PATH.length} บท</span></b>
        <progress aria-label="บทที่เรียนจบ" max={PATH.length} value={t.doneCount}/>
        <button className="eb-link" onClick={()=>go('/b2')}>โครงสร้างหลักสูตร <Icon name="arrow" size={15}/></button>
      </div>
    </section>
    <div className="path-switch">
      <button onClick={()=>go('/mini')}><Icon name="coffee"/> ฝึก 3 นาที</button>
      <button onClick={()=>go('/clips')}><Icon name="headset"/> คลิปฝึก</button>
      <button onClick={()=>go('/toeic')}><Icon name="pdf"/> TOEIC</button>
      <button onClick={()=>go('/games')}><Icon name="reward"/> มินิเกม</button>
    </div>
    <div className="chapter-heading">
      <h2>เลือกบทเรียน</h2>
      {signed===false && <small>ลองฟรี {FREE_DAYS} บทแรก · เข้าสู่ระบบเพื่อเรียนครบทุกบท</small>}
    </div>
    <div className="path-filters">
      <label className="stacks-search"><Icon name="search"/><input type="search" aria-label="ค้นหาบทเรียน" value={q} onChange={e=>{search(e.target.value);show(16);}} placeholder="ค้นชื่อ หัวข้อ หรือระดับ เช่น A2"/></label>
      <select aria-label="หัวข้อ" value={track} onChange={e=>{filter(e.target.value);show(16);}}>
        <option value="">ทุกหัวข้อ</option>
        {options.map(k=><option value={k} key={k}>{k==='mock'?'ข้อสอบจำลอง':TRACKS[k].th}</option>)}
      </select>
      <select aria-label="สถานะบทเรียน" value={type} onChange={e=>{select(e.target.value);show(16);}}>
        <option value="">ทุกสถานะ</option><option value="todo">ยังไม่จบ</option><option value="done">เรียนจบแล้ว</option><option value="again">คะแนนต่ำกว่า 80%</option>
      </select>
    </div>
    {all?<div className="eb-between path-result"><b role="status">พบ {filtered.length} บท</b><button className="eb-link" onClick={()=>reset(firstWeek)}>กลับสัปดาห์ปัจจุบัน</button></div>:
      <div className="week-nav">
        <button className="eb-tool" disabled={week===1} aria-label="สัปดาห์ก่อนหน้า" onClick={()=>reset(week-1)}><Icon name="left" size={18}/></button>
        <select aria-label="สัปดาห์" value={week} onChange={e=>reset(+e.target.value)}>
          {weeks.map(w=><option key={w} value={w}>สัปดาห์ที่ {w} · {doneInWeek(w)}/{PATH.filter(st=>st.week===w).length} บท</option>)}
        </select>
        <button className="eb-tool" disabled={week===weeks.at(-1)} aria-label="สัปดาห์ถัดไป" onClick={()=>reset(week+1)}><Icon name="arrow" size={18}/></button>
        {week!==firstWeek && <button className="eb-link" onClick={()=>reset(firstWeek)}>กลับสัปดาห์ปัจจุบัน</button>}
      </div>}
    <ol className="chapter-list">
      {filtered.slice(0,limit).map(st=>{
        const result = done[st.id], image = picOf(st);
        const now = !result && next.id===st.id;
        return <li key={st.id}>
          <button className={now?'now':result?'done':''} onClick={()=>go(st.to)} aria-current={now?'step':undefined}>
            <span className="chapter-num">{result?<Icon name="check" size={17}/>:String(st.day).padStart(2,'0')}</span>
            {image?<img width={84} height={66} alt="" src={image} loading="lazy"/>:<i><Icon name="pdf" size={25}/></i>}
            <span className="chapter-text"><small>{all?'สัปดาห์ '+st.week+' · ':''}{st.note}</small><b>{st.title}</b></span>
            <span className="chapter-score">{result?result.best+'%':signed===false && st.day>FREE_DAYS?'เข้าระบบ':now?'เริ่มตรงนี้':''}</span>
            <Icon name="next" size={17}/>
          </button>
        </li>;
      })}
    </ol>
    {filtered.length>limit && <button className="sb-all" onClick={()=>show(limit+16)}>แสดงอีก {Math.min(16,filtered.length-limit)} บท ↓</button>}
    {!filtered.length && <div className="eb-empty eb-paper"><p>{type==='again'?'ยังไม่มีบทที่ได้คะแนนต่ำกว่า 80% ในชุดนี้':'ไม่พบบทเรียนที่ตรงกัน'}</p><button className="eb-tool" onClick={()=>reset(firstWeek)}>กลับไปที่บทปัจจุบัน</button></div>}
  </div>;
}

export const MORE: { to: string; icon: string; mark: SymbolName; label: string; note: string }[] = [
  { to: '/mini', mark: 'coffee', icon: '☕', label: 'ฝึก 3 นาที', note: 'ฟัง เติมคำ ตอบลูกค้า แล้วทวนข้อที่พลาด' },
  { to: '/books', mark: 'book', icon: '📖', label: 'ห้องสมุด', note: `หนังสือภาษาอังกฤษ ${BOOKS.length} เล่ม · ยืมได้ 7 วัน` },
  { to: '/placement', mark: 'target', icon: '🎯', label: 'วัดระดับภาษา', note: 'หาจุดเริ่มของคุณด้วยแบบทดสอบ 40 ข้อ' },
  { to: '/words', mark: 'save', icon: '🔖', label: 'สมุดคำศัพท์', note: 'ความหมายภาษาอังกฤษและรอบทวน' },
  { to: '/shift', mark: 'speech', icon: '💬', label: 'เดนาลี', note: 'ฟัง พูด พิมพ์ตอบลูกค้าในร้าน' },
  { to: '/tutor', mark: 'headset', icon: '🎓', label: 'ถาม Mr.Pete', note: 'ติวเตอร์ AI ตอบเรื่องเรียนและปรึกษาเรื่องชีวิต' },
  { to: '/games', mark: 'game', icon: '🎮', label: 'มินิเกม', note: 'จับคู่ เรียงประโยค ฟังแล้วพิมพ์ แข่งเวลา' },
  { to: '/toeic', mark: 'pdf', icon: '📝', label: 'ข้อสอบจำลอง TOEIC', note: 'เต็มชุด 200 ข้อ จับเวลาเหมือนสอบจริง' },
  { to: '/friends', mark: 'group', icon: '🤝', label: 'เพื่อน', note: 'แอดเพื่อนด้วยรหัส ดูอันดับสัปดาห์นี้' },
  { to: '/pet', mark: 'paw', icon: '🐾', label: 'สัตว์เลี้ยงของฉัน', note: 'ป้อนอาหารจากบทเรียน เลเวลและรางวัล' },
  { to: '/journal', mark:'journal', icon:'📓', label:'บันทึกการเรียน', note:'ทวนด่าน ดูเหรียญ และบันทึกลง Notion' },
  { to: '/account', mark: 'user', icon: '👤', label: 'บัญชีและข้อมูลส่วนตัว', note: 'เข้าสู่ระบบ เชื่อม Notion และสำรองข้อมูล' },
  { to: '/clips', mark: 'play', icon: '🎬', label: 'คลิปฝึกจาก YouTube', note: 'shadowing คลิปสอน เพลงคริสต์มาส' },
  { to: '/portfolio', mark: 'reward', icon: '📄', label: 'แฟ้มผลงานยื่นทุน', note: 'วันที่เรียน คะแนน พิมพ์เป็น PDF' },
  { to: '/run', mark: 'clock', icon: '⏱️', label: 'ฝึกเร็ว 2 นาที', note: 'โจทย์ไว ๆ กับพูด 1 ประโยค' },
  { to: '/speak', mark: 'speak', icon: '🎤', label: 'ฝึกพูดในคลาส', note: 'ซ้อมสำหรับคลาส EN101 · ENL111' },
  { to: '/plan', mark: 'path', icon: '🗺️', label: 'แผน 4 ปี', note: 'วิชาที่ต้องลงแต่ละเทอม' },
  { to: '/calendar', mark: 'calendar', icon: '📆', label: 'ปฏิทินการศึกษา', note: 'วันลงทะเบียน วันเปิดภาค' },
  { to: '/settings', mark: 'filter', icon: '⚙️', label: 'ตั้งค่า', note: 'ชื่อ เสียง ธีม' },
];

const LOOKS = [{ id: '3d', label: '3D' }, { id: 'modern', label: 'โมเดิร์น' }, { id: 'scrapbook', label: 'สมุดภาพ' }] as const;
const groups = {
  'อ่านและฝึกใช้': ['/mini', '/books', '/words', '/shift', '/tutor', '/placement'],
  'ฝึกทักษะ': ['/run', '/clips', '/speak', '/games', '/toeic'],
  'ชีวิตที่ BU': ['/pet', '/friends', '/plan', '/calendar', '/portfolio'],
  'บัญชีและการตั้งค่า': ['/journal', '/account', '/settings'],
};
export function MorePage({ find }: { find: () => void }) {
  const { s, setSettings } = useStore();
  const look = s.look ?? '3d';
  return <div className="study-map">
    <div className="eb-between">
      <h1>เพิ่มเติม</h1>
      <button className="eb-tool" onClick={find}><Icon name="search" size={18}/> ค้นหาทั้งเว็บ</button>
    </div>
    <div className="map-groups">
      {Object.entries(groups).map(([name, routes]) => <section className="map-group" key={name}>
        <h2>{name}</h2>
        <ul className="eb-paper">
          {routes.map(route => {
            const item=MORE.find(m=>m.to===route)!;
            return <li key={item.to}><button className="map-action" onClick={()=>go(item.to)}>
              <i><Icon name={item.mark} size={22}/></i>
              <span><b>{item.label}</b><small>{item.note}</small></span>
              <Icon name="next" size={16}/>
            </button></li>;
          })}
        </ul>
      </section>)}
    </div>
    <div className="map-looks" role="group" aria-label="หน้าตาแอป">
      <span>หน้าตาแอป</span>
      {LOOKS.map(l=><button className="eb-tool" key={l.id} aria-pressed={look===l.id}
        onClick={()=>setSettings({look:l.id})}>{look===l.id && <Icon name="check" size={15}/>}{l.label}</button>)}
    </div>
  </div>;
}
