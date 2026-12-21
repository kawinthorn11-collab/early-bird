// Home, the full path and the "more" page, laid out like a scrapbook: open the app and see one thing to do today.
import { lazy, Suspense } from 'react';
import { useStore } from './store';
import { todayOf } from './path';
import { Lodge } from './Lodge';
import { Icon, type SymbolName } from './Icon';
import { BOOKS } from './bookCatalog';
import { todayISO } from './dates';
import { go } from './ui';
import { KINDS, clipDone, clipsForDay } from './clips';
import { Ring } from './fx';
const Phrases = lazy(()=>import('./Phrases'));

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
