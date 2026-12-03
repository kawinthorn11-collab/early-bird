// Home, the full path and the "more" page: open the app and see one thing to do today.
import { useMemo, useState } from 'react';
import { useStore } from './store';
import { PATH, todayOf } from './path';
import { studyDays, streaks } from './Portfolio';
import { go } from './ui';

export function TodayPage() {
  const { p, s } = useStore();
  const t = todayOf(p);
  const { current } = useMemo(() => streaks(studyDays(p)), [p.days]);
  const best = p.b2?.eps[t.now.id]?.best;
  return (
    <div className="today">
      {s.name && <p className="today-hi">สวัสดี {s.name}</p>}
      <section className={`today-card ${t.doneToday ? 'is-done' : ''}`} aria-labelledby="today-h">
        <p className="today-day">วันที่ {t.now.day} <span>จาก {PATH.length}</span></p>
        <h1 id="today-h" className="today-title">{t.now.title}</h1>
        <p className="today-note">{t.now.note}</p>
        {t.doneToday
          ? <p className="today-done">✅ วันนี้เรียนครบแล้ว{best != null && ` · ได้ ${best}%`}</p>
          : <button className="today-go" onClick={() => go(t.now.to)}>เริ่มวันนี้ ▶</button>}
      </section>

      <ul className="today-stats">
        <li><span aria-hidden="true">🔥</span><b>{current}</b> วันติดกัน</li>
        <li><span aria-hidden="true">{t.doneToday ? '✅' : '⬜'}</span>วันนี้ {t.doneToday ? 'เสร็จแล้ว' : 'ยังไม่ได้เรียน'}</li>
        <li><span aria-hidden="true">📚</span>เรียนแล้ว <b>{t.doneCount}</b> / {PATH.length} วัน</li>
      </ul>

      {t.next && (
        <button className="today-next" onClick={() => go('/path')}>
          <span aria-hidden="true">📅</span>
          <span><small>พรุ่งนี้เรียน · วันที่ {t.next.day}</small><b>{t.next.title}</b></span>
        </button>
      )}
      {t.doneToday && t.next && <p className="today-hint">อยากเรียนต่อเลยก็ได้ <button className="link" onClick={() => go(t.next!.to)}>เปิดวันที่ {t.next.day}</button></p>}

      <button className="today-all" onClick={() => go('/path')}>ดูทั้งหมด</button>
    </div>
  );
}

export function PathPage() {
  const { p } = useStore();
  const t = todayOf(p);
  const done = p.b2?.eps ?? {};
  const [shown, setShown] = useState(Math.max(30, t.now.day + 10));
  return (
    <div className="path">
      <h1 className="path-h">บทเรียนทั้งหมด</h1>
      <p className="muted">เรียนตามลำดับ วันละ 1 บท บทที่ทำแล้วเปิดดูซ้ำได้</p>
      <ol className="path-list">
        {PATH.slice(0, shown).map((st) => {
          const isNow = st.id === t.now.id && !t.doneToday;
          const open = !!done[st.id] || isNow;
          const mark = done[st.id] ? '✅' : isNow ? '▶' : '🔒';
          return (
            <li key={st.id} className={`${done[st.id] ? 'done' : ''} ${isNow ? 'now' : ''}`}>
              <button disabled={!open} onClick={() => go(st.to)} aria-current={isNow ? 'step' : undefined}>
                <span className="path-mark" aria-hidden="true">{mark}</span>
                <span className="path-text"><small>วันที่ {st.day} · {st.note}</small><b>{st.title}</b></span>
                {done[st.id] && <span className="path-score">{done[st.id].best}%</span>}
              </button>
            </li>
          );
        })}
      </ol>
      {shown < PATH.length && <button className="today-all" onClick={() => setShown((n) => n + 50)}>ดูเพิ่มอีก 50 วัน</button>}
    </div>
  );
}

const MORE: { to: string; icon: string; label: string; note: string }[] = [
  { to: '/portfolio', icon: '📄', label: 'แฟ้มผลงานยื่นทุน', note: 'วันที่เรียน คะแนน พิมพ์เป็น PDF' },
  { to: '/run', icon: '⏱️', label: 'ฝึกเร็ว 2 นาที', note: 'โจทย์ไว ๆ กับพูด 1 ประโยค' },
  { to: '/speak', icon: '🎤', label: 'ฝึกพูด', note: 'ซ้อมสำหรับคลาส EN101 · ENL111' },
  { to: '/plan', icon: '🗺️', label: 'แผน 4 ปี', note: 'วิชาที่ต้องลงแต่ละเทอม' },
  { to: '/calendar', icon: '📆', label: 'ปฏิทินการศึกษา', note: 'วันลงทะเบียน วันเปิดภาค' },
  { to: '/settings', icon: '⚙️', label: 'ตั้งค่า', note: 'ชื่อ เสียง ธีม' },
];

export function MorePage() {
  return (
    <div className="more">
      <h1 className="path-h">เพิ่มเติม</h1>
      <ul className="more-list">
        {MORE.map((m) => (
          <li key={m.to}><button onClick={() => go(m.to)}><span aria-hidden="true">{m.icon}</span><span><b>{m.label}</b><small>{m.note}</small></span></button></li>
        ))}
      </ul>
    </div>
  );
}
