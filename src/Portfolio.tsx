// Learning portfolio for the BU Global Explorer scholarship (English Language stream asks for evidence of steady effort):
// study days, streaks, minutes, lessons finished with scores, mock tests and the student's own teach-back notes. Prints to A4 PDF.
import { useMemo } from 'react';
import { episodes, mocks, TRACKS } from './b2';
import { useStore, dateKey } from './store';
import { addDays, daysBetween, thaiDate, todayISO, type ISODate } from './dates';
import type { Progress } from './types';
import { Back, Card } from './ui';

/** Days with real study: something finished or at least one active minute. */
export const studyDays = (p: Progress) => Object.entries(p.days).filter(([, d]) => d.done.length > 0 || (d.min ?? 0) > 0).map(([k]) => k).sort();

export function streaks(days: ISODate[], today: ISODate = todayISO()) {
  const set = new Set(days);
  let best = 0, run = 0, prev: ISODate | null = null;
  for (const d of days) { run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  let cur = 0, d = set.has(today) ? today : addDays(today, -1);
  while (set.has(d)) { cur++; d = addDays(d, -1); }
  return { current: cur, best };
}

/** BU scholarship, English Language Stream: what to submit, and which part Early Bird can show. */
const CRITERIA: { no: string; th: string; app?: string }[] = [
  { no: '1', th: 'ใบแสดงผลการศึกษา (Transcript)' },
  { no: '2.1', th: 'หลักฐานการเข้าร่วมกิจกรรมของ SALLC' },
  { no: '2.2', th: 'กิจกรรมที่ใช้ภาษาอังกฤษ ทั้งในและนอกมหาวิทยาลัย' },
  { no: '2.3', th: 'ใช้แอปพัฒนาทักษะภาษาอังกฤษอย่างต่อเนื่อง', app: 'หน้านี้ (บันทึกเป็น PDF) และหน้า "รายงานความต่อเนื่อง" ใน Notion' },
  { no: '2.4', th: 'เรียนภาษาอังกฤษเพิ่มนอกหลักสูตร' },
  { no: '2.5', th: 'การประกวดการใช้ภาษาอังกฤษ (ตั้งแต่มัธยมต้น)' },
  { no: '2.6', th: 'ใช้สื่อภาษาอังกฤษต่อเนื่อง (หนังสือ เกม ซีรีส์)' },
  { no: '2.7', th: 'หลักฐานอื่นที่แสดงความมุ่งมั่น', app: 'บทเรียนที่ "อธิบายด้วยคำของตัวเอง" และคะแนนข้อสอบจำลองในหน้านี้' },
  { no: '3', th: 'บทความไม่เกิน 1 หน้า A4: มหาวิทยาลัยควรส่งเสริมภาษาอังกฤษอย่างไร และคุณมีบทบาทอะไร' },
  { no: '4', th: 'หนังสือรับรองความประพฤติจากอาจารย์ที่ปรึกษา' },
  { no: '5', th: 'คะแนนวัดระดับภาษาอังกฤษ (ถ้ามี)' },
];

function CriteriaCard() {
  return (
    <Card className="pf-criteria no-print">
      <h3>🎓 ใช้กับทุน English Language Stream ข้อไหนได้บ้าง</h3>
      <p className="small muted">✅ = Early Bird ทำหลักฐานให้ · 📝 = เตรียมเอง · เขียนข้อ 2 และ 3 เป็นไทยหรืออังกฤษก็ได้ ไม่มีผลต่อการพิจารณา</p>
      <ul className="pf-crit">
        {CRITERIA.map((c) => (
          <li key={c.no} className={c.app ? 'yes' : ''}>
            <span className="pf-crit-mark" aria-hidden="true">{c.app ? '✅' : '📝'}</span>
            <span><b>ข้อ {c.no}</b> {c.th}{c.app && <small>ใช้: {c.app}</small>}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const LEVEL_BY_SHARE: [number, string][] = [[0.85, 'B2 (ตามแผน)'], [0.6, 'B1+'], [0.35, 'B1'], [0.1, 'A2+'], [0, 'A2']];

export function PortfolioPage() {
  const { p, s } = useStore();
  const days = useMemo(() => studyDays(p), [p.days]);
  const { current, best } = streaks(days);
  const minutes = Object.values(p.days).reduce((a, d) => a + (d.min ?? 0), 0);
  const done = p.b2?.eps ?? {};
  const eps = episodes.filter((e) => done[e.id]).sort((a, b) => done[a.id].done.localeCompare(done[b.id].done));
  const mk = mocks.filter((m) => done[m.id]);
  const avg = eps.length ? Math.round(eps.reduce((a, e) => a + done[e.id].best, 0) / eps.length) : 0;
  const share = eps.length / Math.max(1, episodes.length);
  const level = LEVEL_BY_SHARE.find(([x]) => share >= x)![1];
  const notes = episodes.filter((e) => p.myAnswers[`b2-teach-${e.id}`]);
  const first = days[0] ?? p.b2?.start ?? todayISO();
  const span = Math.max(1, daysBetween(first, todayISO()) + 1);
  // 12-week heat map ending today
  const start = addDays(todayISO(), -83 - ((new Date().getDay() + 6) % 7 === 6 ? 0 : 0));
  const cells = Array.from({ length: 84 }, (_, i) => addDays(start, i));
  const byTrack = Object.entries(TRACKS).map(([k, v]) => ({ k, th: v.th, n: eps.filter((e) => e.track === k).length, of: episodes.filter((e) => e.track === k).length })).filter((x) => x.of);

  return (
    <div className="portfolio">
      <div className="no-print"><Back to="/more" /></div>
      <header className="pf-head">
        <div>
          <p className="eyebrow">English Learning Portfolio · Early Bird A2→B2→C1</p>
          <h1>{s.name ? `${s.name} · ` : ''}บันทึกการพัฒนาภาษาอังกฤษ</h1>
          <p className="muted">{[s.me?.major, s.me?.university].filter(Boolean).join(' ')}{(s.me?.major || s.me?.university) && ' · '}ข้อมูล ณ {thaiDate(todayISO())}</p>
        </div>
        <button className="primary no-print" onClick={() => print()}>บันทึกเป็น PDF / พิมพ์</button>
      </header>

      <CriteriaCard />

      <section className="pf-stats">
        <div><b>{days.length}</b><span>วันที่เรียนจริง</span><small>จาก {span} วันตั้งแต่เริ่ม</small></div>
        <div><b>{current}</b><span>วันต่อเนื่องตอนนี้</span><small>สูงสุด {best} วัน</small></div>
        <div><b>{Math.floor(minutes / 60)}<em>ชม.</em>{minutes % 60}<em>น.</em></b><span>เวลาเรียนในแอป</span><small>นับเฉพาะตอนใช้งานจริง</small></div>
        <div><b>{eps.length}</b><span>บทเรียนที่จบ</span><small>จาก {episodes.length} · เฉลี่ย {avg}%</small></div>
        <div><b>{mk.length}</b><span>ข้อสอบจำลอง</span><small>{mk.map((m) => `${m.id} ${done[m.id].best}%`).join(' · ') || 'ยังไม่ได้ทำ'}</small></div>
        <div><b>{level}</b><span>ระดับตามความคืบหน้า</span><small>ประเมินโดยแอป ไม่ใช่ผลสอบทางการ</small></div>
      </section>

      <Card className="pf-heat">
        <h3>ปฏิทินการเรียน 12 สัปดาห์ล่าสุด</h3>
        <div className="heat" role="img" aria-label={`เรียน ${days.length} วัน`}>
          {cells.map((d) => { const m = p.days[d]?.min ?? 0; const did = (p.days[d]?.done.length ?? 0) > 0; const lv = !did && !m ? 0 : m >= 40 ? 4 : m >= 20 ? 3 : m >= 5 || did ? 2 : 1; return <i key={d} className={`h${lv}`} title={`${thaiDate(d)} · ${m} นาที`} />; })}
        </div>
        <p className="small muted">สีเข้ม = เรียนนานกว่า 40 นาที · ช่องเทา = ไม่ได้เรียน</p>
      </Card>

      <Card>
        <h3>ทักษะที่ครอบคลุม</h3>
        <ul className="pf-tracks">{byTrack.map((t) => <li key={t.k}><span>{t.th}</span><i style={{ width: `${(100 * t.n) / t.of}%` }} /><b>{t.n}/{t.of}</b></li>)}</ul>
      </Card>

      <Card>
        <h3>บทเรียนที่เรียนจบ (เรียงตามวัน)</h3>
        {eps.length ? <table className="pf-table"><thead><tr><th>วันที่</th><th>บทเรียน</th><th>หมวด</th><th>ระดับ</th><th>คะแนน</th></tr></thead>
          <tbody>{eps.map((e) => <tr key={e.id}><td>{thaiDate(done[e.id].done, false)}</td><td><b lang="en">{e.title_en}</b><br /><small>{e.title_th}</small></td><td>{TRACKS[e.track].th}</td><td>{e.level}</td><td>{done[e.id].best}%</td></tr>)}</tbody></table>
          : <p className="muted">ยังไม่มีบทเรียนที่จบ เริ่มจากบทแรกที่หน้า A2→B2</p>}
      </Card>

      {notes.length > 0 && <Card>
        <h3>สิ่งที่ฉันอธิบายได้ด้วยคำของตัวเอง</h3>
        <ul className="pf-notes">{notes.map((e) => <li key={e.id}><b lang="en">{e.title_en}:</b> {p.myAnswers[`b2-teach-${e.id}`].th}</li>)}</ul>
      </Card>}

      <Card className="pf-foot">
        <p className="small">หลักฐานนี้สร้างจากการใช้งานจริงในแอป Early Bird บนอุปกรณ์ของผู้เรียน ใช้ประกอบ Portfolio ทุนสาย English Language Stream ข้อ 2.3 (หลักฐานการใช้แอปพลิเคชันพัฒนาทักษะภาษาอังกฤษอย่างต่อเนื่อง) ถ้ามีผลสอบ TOEIC/IELTS ทางการ ให้แนบเพิ่มในข้อ 5</p>
      </Card>
    </div>
  );
}
