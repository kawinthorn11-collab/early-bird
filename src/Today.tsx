// Home, the full path and the "more" page, laid out like a scrapbook: open the app and see one thing to do today.
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useStore } from './store';
import { PATH, todayOf, type Stop } from './path';
import { episodeById, mockById } from './studyOutline';
import { studyStreak } from './streak';
import { picsOf, marco } from './pics';
import { asset } from './audio';
import { addDays, thaiDate, todayISO } from './dates';
import { go } from './ui';
import { FREE_DAYS, useAccountEmail, useSignedIn } from './membership';
import { WelcomePage } from './Account';
import { DenaliHome } from './Denali';
import { KINDS, clipDone, clipsForDay } from './clips';
import { PetCard } from './Pet';
import { Aurora, Beam, Marquee, Ring, Shine, WordRotate } from './fx';
import { CountUp } from './motion';
import { poolFor, shuffle } from './gamePool';
import { christmasOn } from './season';

/** A countdown to Christmas in December, then a new-year greeting until the season ends. */
function xmasLine(today: string) {
  const left = Math.round((Date.parse(`${today.slice(0, 4)}-12-25`) - Date.parse(today)) / 864e5);
  if (today.slice(5, 7) === '12' && left > 0) return `🎄 อีก ${left} วันถึงคริสต์มาส`;
  return left === 0 ? '🎄 Merry Christmas!' : '🎆 สวัสดีปีใหม่ เรียนต่อกันนะ';
}

const picOf = (st: Stop) => { const f = picsOf(st.id)[0]?.file; return f ? asset(f) : null; };
const toneOf = (st: Stop) => (st.kind === 'mock' ? 'mock' : episodeById(st.id)?.track ?? 'grammar');
const aboutOf = (st: Stop) => (st.kind === 'mock' ? mockById(st.id)?.intro_th : episodeById(st.id)?.goal_th) ?? '';

export function TodayPage() {
  const { p, s, setSettings } = useStore();
  const t = todayOf(p);
  const { current } = useMemo(() => studyStreak(p), [p.days]);
  const signed = useSignedIn();
  const email = useAccountEmail();
  useEffect(() => { if (signed && !s.welcomed) setSettings({ welcomed: true }); }, [signed]);
  if (!s.welcomed && signed === false && t.doneCount === 0 &&
      !Object.values(p.books ?? {}).some(book => book.at) && !Object.keys(p.practice ?? {}).length) return <WelcomePage />;
  const needSignIn = t.now.day > FREE_DAYS && signed !== true;
  const best = p.b2?.eps[t.now.id]?.best;
  const pic = picOf(t.now);
  const pct = Math.round((100 * t.doneCount) / PATH.length);
  const trail = PATH.slice(Math.max(0, t.now.day - 2), Math.max(0, t.now.day - 2) + 6);
  return (
    <div className="sb">
      <p className="sb-hello">สวัสดี{s.name && <> <Aurora>{s.name}</Aurora></>} <span className="sb-hello-sub">· <WordRotate words={[
        thaiDate(todayISO()),
        ...(christmasOn(s.season) ? [xmasLine(todayISO())] : []),
        current > 0 ? `🔥 เรียนติดกัน ${current} วัน` : '🌱 เริ่มนับวันติดกันได้วันนี้',
        t.doneToday ? '✨ วันนี้เรียนครบแล้ว' : 'อีก 1 บท วันนี้ก็ครบ',
        `🗺️ เดินมาแล้ว ${pct}% ของเส้นทาง`,
      ]} /></span></p>
      {email && <button className="sb-cloud" onClick={() => go('/account')} title="ความคืบหน้าซิงก์กับบัญชีนี้ทุกเครื่อง">☁️ ซิงก์กับ {email}</button>}

      <DenaliHome />
      {!p.placement?.length && <button className="sb-test" onClick={() => go('/placement')}><Beam /><span aria-hidden="true">🏅</span><span><b>ยังไม่ได้วัดระดับภาษา</b><small>ทำแบบทดสอบ 40 ข้อ รู้เลยว่าตอนนี้อยู่ระดับไหน</small></span><span aria-hidden="true">→</span></button>}
      <div className="sb-grid">
      <div className="sb-col">
      <div className={`sb-hero-wrap tone-${toneOf(t.now)}`}>
      <section className={`sb-hero ${t.doneToday ? 'is-done' : ''}`} aria-labelledby="today-h">
        {!t.doneToday && <Beam slow />}
        <span className="sb-tape sb-tape-l" aria-hidden="true" /><span className="sb-tape sb-tape-r" aria-hidden="true" />
        <div className="sb-photo">
          {pic ? <img src={pic} alt="" /> : <span className="sb-photo-empty" aria-hidden="true">{t.now.icon}</span>}
          <span className="sb-stamp">วันที่<b>{t.now.day}</b></span>
        </div>
        <img className="sb-marco" src={marco(t.doneToday ? 'wow' : 'talk')} alt="" width={96} height={96} />
        <div className="sb-body">
          <p className="sb-chip"><span aria-hidden="true">{t.now.icon}</span>{t.now.note}</p>
          <h1 id="today-h" className="sb-title">{t.now.title}</h1>
          <p className="sb-about">{aboutOf(t.now)}</p>
          {t.doneToday
            ? <p className="sb-done"><span aria-hidden="true">✅</span>วันนี้เรียนครบแล้ว{best != null && ` · ได้ ${best}%`}</p>
            : needSignIn
              ? <button className="sb-go" onClick={() => go(t.now.to)}><span>เข้าสู่ระบบเพื่อเรียนต่อ</span><span className="sb-go-play" aria-hidden="true">🔑</span></button>
              : <button className="sb-go" onClick={() => go(t.now.to)}><Shine /><span>เริ่มวันนี้</span><span className="sb-go-play" aria-hidden="true">▶</span></button>}
        </div>
      </section>
      </div>


      <DayPlan day={t.now.day} lessonDone={t.doneToday} />
      <Phrases />

      <section className="sb-progress" aria-label={`เรียนแล้ว ${pct} เปอร์เซ็นต์`}>
        <p className="sb-label">ทางที่เดินมา <span>{t.doneCount} / {PATH.length} วัน</span></p>
        <div className="sb-bar"><i style={{ width: `${Math.max(2, pct)}%` }} /></div>
        <ol className="sb-trail">
          {trail.map((st) => {
            const done = !!p.b2?.eps[st.id];
            const now = st.id === t.now.id;
            return <li key={st.id} className={`${done ? 'done' : ''} ${now ? 'now' : ''}`} title={st.title}><span aria-hidden="true">{done ? '✓' : now ? st.icon : st.day}</span><small>วัน {st.day}</small></li>;
          })}
        </ol>
      </section>

      {t.next && (
        <button className={`sb-postcard tone-${toneOf(t.next)}`} onClick={() => go('/path')}>
          <span className="sb-postcard-pic">{picOf(t.next) ? <img src={picOf(t.next)!} alt="" /> : <span aria-hidden="true">{t.next.icon}</span>}</span>
          <span className="sb-postcard-text"><small>📅 พรุ่งนี้ · วันที่ {t.next.day}</small><b>{t.next.title}</b><em>{t.next.icon} {t.next.note}</em></span>
        </button>
      )}
      {t.doneToday && t.next && <p className="sb-hint">ยังไหวอยู่? <button className="link" onClick={() => go(t.next!.to)}>เรียนวันที่ {t.next.day} ต่อเลย</button></p>}
      </div>
      <div className="sb-col">
      <PetCard />
      <ul className="sb-stickers">
        <li className="sk sk-fire fx-glow"><span className="sk-emoji" aria-hidden="true">🔥</span><b><CountUp to={current} id="streak" /></b><small>วันติดกัน</small></li>
        <li className={`sk sk-today fx-glow ${t.doneToday ? 'on' : ''}`}><span className="sk-emoji" aria-hidden="true">{t.doneToday ? '✅' : '⏳'}</span><b>{t.doneToday ? 'เสร็จ' : 'รอเรียน'}</b><small>วันนี้</small></li>
        <li className="sk sk-books fx-glow"><span className="sk-emoji" aria-hidden="true">📚</span><b><CountUp to={t.doneCount} id="days-done" /></b><small>จาก {PATH.length} วัน</small></li>
      </ul>
      <DeskSide now={t.now} />
      </div>
      </div>

      <button className="sb-all" onClick={() => go('/path')}>📚 ดูทั้งหมด</button>
    </div>
  );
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

/** A ribbon of phrases from finished lessons (new learners see the first lessons'), tap one to practise in the games. */
function Phrases() {
  const { p } = useStore();
  const rows = useMemo(() => { const xs = shuffle(poolFor(p, 24)).slice(0, 24); return [xs.slice(0, 12), xs.slice(12)]; }, [p.b2]);
  if (rows[0].length < 6) return null;
  const chip = (x: { en: string; th: string }) => <button key={x.en} className="phrase fx-glow" onClick={() => go('/games')} title="ไปฝึกในมินิเกม"><b>{x.en}</b><small>{x.th}</small></button>;
  return (
    <section className="sb-phrases" aria-labelledby="phr-h">
      <h2 id="phr-h">วลีที่เคยเจอ <button className="link" onClick={() => go('/games')}>🎮 ฝึกในมินิเกม →</button></h2>
      <Marquee label="วลีจากบทเรียน" seconds={60}>{rows[0].map(chip)}</Marquee>
      {rows[1].length >= 6 && <Marquee label="วลีจากบทเรียน แถวสอง" reverse seconds={70}>{rows[1].map(chip)}</Marquee>}
    </section>
  );
}

const WEEKDAYS = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
const TOOLS = [
  { to: '/clips', icon: '🎬', label: 'คลิปฝึก YouTube' },
  { to: '/friends', icon: '🤝', label: 'เพื่อนและอันดับ' },
  { to: '/toeic', icon: '📝', label: 'สอบจำลอง TOEIC' },
  { to: '/games', icon: '🎮', label: 'มินิเกม' },
  { to: '/run', icon: '⏱️', label: 'ฝึกเร็ว 2 นาที' },
  { to: '/speak', icon: '🎤', label: 'ฝึกพูด' },
  { to: '/portfolio', icon: '📄', label: 'แฟ้มผลงาน' },
];

/** The wide-screen side column: this week at a glance, what comes next, and the tools that would otherwise hide under "more". */
function DeskSide({ now }: { now: Stop }) {
  const { p } = useStore();
  const today = todayISO();
  const monday = addDays(today, -((new Date(`${today}T00:00:00`).getDay() + 6) % 7));
  const week = WEEKDAYS.map((label, i) => { const d = addDays(monday, i); const day = p.days[d]; return { label, d, on: !!day && (day.done.length > 0 || (day.min ?? 0) > 0), min: day?.min ?? 0 }; });
  const minutes = week.reduce((n, w) => n + w.min, 0);
  const soon = PATH.slice(now.day, now.day + 4);
  return (
    <aside className="sb-side" aria-label="สรุปสัปดาห์นี้">
      <section className="side-card side-week fx-glow">
        <h2>สัปดาห์นี้ <span>{week.filter((w) => w.on).length}/7 วัน · {Math.round(minutes)} นาที</span></h2>
        <ol>{week.map((w) => <li key={w.d} className={`${w.on ? 'on' : ''} ${w.d === today ? 'today' : ''}`}><small>{w.label}</small><span aria-label={w.on ? 'เรียนแล้ว' : 'ยังไม่เรียน'}>{w.on ? '⭐' : w.d > today ? '' : '·'}</span></li>)}</ol>
      </section>
      <section className="side-card side-soon fx-glow">
        <h2>ต่อจากนี้</h2>
        <ol>{soon.map((st) => <li key={st.id} className={`tone-${toneOf(st)}`}><span aria-hidden="true">{st.icon}</span><b>{st.title}</b><small>วันที่ {st.day}</small></li>)}</ol>
      </section>
      <nav className="side-tools" aria-label="ทางลัด">
        {TOOLS.map((x) => <button key={x.to} className="fx-glow" onClick={() => go(x.to)}><span aria-hidden="true">{x.icon}</span>{x.label}</button>)}
      </nav>
    </aside>
  );
}

export function PathPage() {
  const { p } = useStore();
  const signed = useSignedIn();
  const t = todayOf(p);
  const done = p.b2?.eps ?? {};
  const [shown, setShown] = useState(Math.max(30, t.now.day + 10));
  const list = PATH.slice(0, shown);
  return (
    <div className="trail">
      <h1 className="sb-page-h">เส้นทางของฉัน</h1>
      <p className="sb-page-sub">เดินทีละวัน วันละ 1 บท · บทที่ผ่านแล้วกลับมาดูซ้ำได้ · <button className="link" onClick={() => go('/clips')}>🎬 คลิปฝึกจาก YouTube</button></p>
      <ol className="trail-list">
        {list.map((st, i) => {
          const isNow = st.id === t.now.id && !t.doneToday;
          const ok = done[st.id];
          const open = !!ok || isNow;
          const pic = open ? picOf(st) : null;
          return (
            <li key={st.id} className={`trail-stop ${i % 2 ? 'r' : 'l'} ${ok ? 'done' : ''} ${isNow ? 'now' : ''} ${open ? '' : 'locked'} tone-${toneOf(st)}`}>
              {(i === 0 || list[i - 1].week !== st.week) && <p className="trail-week"><span>สัปดาห์ {st.week}</span></p>}
              <button disabled={!open} onClick={() => go(st.to)} aria-current={isNow ? 'step' : undefined} aria-label={`วันที่ ${st.day} ${st.title}${ok ? ' ผ่านแล้ว' : isNow ? ' วันนี้' : ' ยังล็อกอยู่'}`}>
                <span className="trail-dot" aria-hidden="true">{ok ? '✓' : isNow ? (st.day > FREE_DAYS && signed !== true ? '🔑' : '▶') : st.day}</span>
                <span className="trail-card">
                  {pic && <img src={pic} alt="" loading="lazy" />}
                  <span className="trail-text"><small>{st.icon} วันที่ {st.day} · {st.note}</small><b>{st.title}</b></span>
                  {ok ? <span className="trail-score">{ok.best}%</span> : !open && <span className="trail-lock" aria-hidden="true">🔒</span>}
                </span>
                {isNow && <img className="trail-marco" src={marco('talk')} alt="" width={56} height={56} />}
              </button>
            </li>
          );
        })}
      </ol>
      {shown < PATH.length && <button className="sb-all" onClick={() => setShown((n) => n + 50)}>ดูเพิ่มอีก 50 วัน ↓</button>}
    </div>
  );
}

export const MORE: { to: string; icon: string; label: string; note: string }[] = [
  { to: '/books', icon: '📖', label: 'ห้องสมุด', note: 'หนังสือภาพ 200 เล่ม ระดับ A1–B2' },
  { to: '/words', icon: '🔖', label: 'สมุดคำศัพท์', note: 'ความหมายภาษาอังกฤษและรอบทวน' },
  { to: '/shift', icon: '💬', label: 'เดนาลี', note: 'ฟัง พูด พิมพ์ตอบลูกค้าในร้าน' },
  { to: '/tutor', icon: '🎓', label: 'ถาม Mr.Pete', note: 'ติวเตอร์ AI ตอบเรื่องเรียนและปรึกษาเรื่องชีวิต' },
  { to: '/games', icon: '🎮', label: 'มินิเกม', note: 'จับคู่ เรียงประโยค ฟังแล้วพิมพ์ แข่งเวลา' },
  { to: '/toeic', icon: '📝', label: 'ข้อสอบจำลอง TOEIC', note: 'เต็มชุด 200 ข้อ จับเวลาเหมือนสอบจริง' },
  { to: '/friends', icon: '🤝', label: 'เพื่อน', note: 'แอดเพื่อนด้วยรหัส ดูอันดับสัปดาห์นี้' },
  { to: '/pet', icon: '🐾', label: 'สัตว์เลี้ยงของฉัน', note: 'ป้อนอาหารจากบทเรียน เลเวลและรางวัล' },
  { to: '/account', icon: '👤', label: 'บัญชีและข้อมูลส่วนตัว', note: 'เข้าสู่ระบบ เชื่อม Notion และสำรองข้อมูล' },
  { to: '/clips', icon: '🎬', label: 'คลิปฝึกจาก YouTube', note: 'shadowing คลิปสอน เพลงคริสต์มาส' },
  { to: '/portfolio', icon: '📄', label: 'แฟ้มผลงานยื่นทุน', note: 'วันที่เรียน คะแนน พิมพ์เป็น PDF' },
  { to: '/run', icon: '⏱️', label: 'ฝึกเร็ว 2 นาที', note: 'โจทย์ไว ๆ กับพูด 1 ประโยค' },
  { to: '/speak', icon: '🎤', label: 'ฝึกพูดในคลาส', note: 'ซ้อมสำหรับคลาส EN101 · ENL111' },
  { to: '/plan', icon: '🗺️', label: 'แผน 4 ปี', note: 'วิชาที่ต้องลงแต่ละเทอม' },
  { to: '/calendar', icon: '📆', label: 'ปฏิทินการศึกษา', note: 'วันลงทะเบียน วันเปิดภาค' },
  { to: '/settings', icon: '⚙️', label: 'ตั้งค่า', note: 'ชื่อ เสียง ธีม' },
];

const LOOKS = [{ id: '3d', label: '🧊 3D' }, { id: 'modern', label: '✨ โมเดิร์น' }, { id: 'scrapbook', label: '📒 สมุดภาพ' }] as const;

export function MorePage() {
  const { s, setSettings } = useStore();
  const look = s.look ?? '3d';
  return (
    <div className="more">
      <h1 className="sb-page-h">เพิ่มเติม</h1>
      <p className="sb-page-sub">เลือกวิธีฝึกให้เหมาะกับเวลาที่มีวันนี้</p>
      <div className="look-switch" role="radiogroup" aria-label="หน้าตาแอป">
        <span>หน้าตาแอป</span>
        {LOOKS.map((l) => <button key={l.id} role="radio" aria-checked={look === l.id} className={look === l.id ? 'on' : ''} onClick={() => setSettings({ look: l.id })}>{l.label}</button>)}
      </div>
      {Object.entries({
        'อ่านและฝึกใช้': ['/books', '/words', '/shift', '/tutor'],
        'ฝึกทักษะ': ['/run', '/clips', '/speak', '/games', '/toeic'],
        'ชีวิตที่ BU': ['/plan', '/calendar', '/portfolio', '/friends', '/pet'],
        'บัญชีและการตั้งค่า': ['/account', '/settings'],
      }).map(([name, routes]) => <section className="more-section" key={name}>
      <h2>{name}</h2>
      <ul className="notes">
        {MORE.filter(m => routes.includes(m.to)).map((m, i) => (
          <li key={m.to} style={{ '--i': i } as CSSProperties}>
            <button className={`note note-${i % 4} fx-glow`} onClick={() => go(m.to)}>
              <span className="note-pin" aria-hidden="true" />
              <span className="note-icon" aria-hidden="true">{m.icon}</span>
              <b>{m.label}</b><small>{m.note}</small>
            </button>
          </li>
        ))}
      </ul>
      </section>)}
    </div>
  );
}
