import { useEffect, useState } from 'react';
import { activitiesOf, unlogged } from './notionActivity';
import { useStore } from './store';
import { buildWeeklyReview, shareableCorrections } from './denaliReview';
import { Icon } from './Icon';
import { applyNotionReviews, notionWordReviews } from './notionReviews';
import { addDays, thaiDate, todayISO } from './dates';
import {
  checkLog,
  sameLink,
  chooseTable,
  visibleNotionNotes,
  disconnectNotion,
  findNotionTable,
  getPulledNotionNotes,
  pauseNotion,
  pullFromNotion,
  pushWeeklyReviewToNotion,
  tableLink,
  type NotionLink,
  type PulledNotionItem,
} from './notion';
import { logStatus, NOTION_LOG_EVENT, NOTION_NOW, type LogStatus } from './NotionAutoLog';

export function LogPanel({ link }: { link: NotionLink }) {
  const { p, update } = useStore();
  const [state, status] = useState<LogStatus>(logStatus);
  const [looking, setLooking] = useState(false);
  const [weeklyBusy, setWeeklyBusy] = useState(false);
  const [includeWords, words] = useState(true);
  const [includeCorrections, examples] = useState(false);
  const [pullBusy, setPullBusy] = useState(false);
  const [pulled, setPulled] = useState<PulledNotionItem[]>(() => getPulledNotionNotes());
  const [feedback, setFeedback] = useState('');
  const [weeklyUrl, setWeeklyUrl] = useState<string | null>(null);

  useEffect(() => { setFeedback(''); setWeeklyUrl(null); }, [link.t, link.db]);

  const inspect = async () => {
    setLooking(true); setFeedback('');
    try {
      const text = await checkLog(link);
      if (sameLink(link)) setFeedback(text);
    } catch {
      if (sameLink(link)) setFeedback('ตรวจไม่ได้ในตอนนี้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง');
    } finally { setLooking(false); }
  };

  const sendWeekly = async () => {
    setWeeklyBusy(true); setFeedback(''); setWeeklyUrl(null);
    try {
      if (!sameLink(link)) return;
      const res = await pushWeeklyReviewToNotion(report, link);
      if (sameLink(link) && res) {
        setWeeklyUrl(res.url ?? tableLink(res.page));
        examples(false);
        setFeedback('บันทึกสรุป 7 วันใน Notion แล้ว');
      }
    } catch (e) {
      if (sameLink(link)) setFeedback((e as Error).message || 'ส่งสรุปรายสัปดาห์ไม่สำเร็จ ลองอีกครั้ง');
    } finally { setWeeklyBusy(false); }
  };

  const pullNotes = async () => {
    setPullBusy(true); setFeedback('');
    try {
      const items = await pullFromNotion(link);
      if (!sameLink(link)) return;
      const notes = visibleNotionNotes(items);
      setPulled(notes);
      const now = Date.now();
      const reviews = notionWordReviews(p,items,now);
      const updated = reviews.filter(r => r.credited).length;
      if (reviews.length) update(pp => applyNotionReviews(pp,items,now));
      setFeedback(notes.length
        ? 'ดึงจาก Notion แล้ว ' + notes.length + ' รายการ · เลื่อนนัดทวนใหม่ ' + updated + ' คำ'
        : 'ยังไม่พบโน้ตหรือรายการที่ติ๊กทวนใน 30 หน้าที่แก้ไขล่าสุด');
    } catch (e) {
      if (sameLink(link)) setFeedback((e as Error).message || 'ดึงข้อมูลจาก Notion ไม่สำเร็จ');
    } finally { setPullBusy(false); }
  };

  const all = activitiesOf(p);
  const todo = unlogged(p, undefined, link.db);
  const today = todayISO();
  const week = all.filter(a => a.date >= addDays(today, -6) && a.date <= today);
  const kinds = new Set(week.map(x => x.kind));
  const report = buildWeeklyReview(p,{includeWords, includeCorrections, today});
  const canInclude = shareableCorrections(p).length > 0;
  const wordCount = Object.values(p.bookWords ?? {}).filter(w=>'word' in w).length;
  const busy = state === 'syncing';

  useEffect(() => {
    const watch = (e: Event) => status((e as CustomEvent<LogStatus>).detail);
    addEventListener(NOTION_LOG_EVENT, watch);
    return () => removeEventListener(NOTION_LOG_EVENT, watch);
  }, []);

  return <div className="notion-on eb-log">
    <p><b>สมุดเรียนใน Notion</b>{link.ws ? ' · ' + link.ws : ''}</p>
    {link.db ? <>
      <div className="eb-between"><a className="eb-link" href={tableLink(link.db)} target="_blank" rel="noreferrer">เปิดสมุด Notion ↗</a>
        <span>ส่งแล้ว {all.length - todo.length}/{all.length}</span></div>
      <progress max={Math.max(1, all.length)} value={all.length - todo.length} aria-label="กิจกรรมที่บันทึกใน Notion แล้ว" />
      <p className="acc-note" role="status">{link.paused ? 'พักการส่งอยู่' : !todo.length ? 'อัปเดตครบแล้ว (พร้อมบล็อกสรุปและลิงก์กลับในแต่ละหน้า)' :
        state === 'failed' ? 'ยังส่งไม่สำเร็จ ระบบจะลองใหม่เมื่อออนไลน์ ความคืบหน้ายังอยู่ในแอป' : busy ? 'กำลังส่งกิจกรรม…' : 'รอส่ง ' + todo.length + ' รายการ'}</p>

      <div className="denali-score">
        <div><strong>เป้าหมายฝึกเดนาลี</strong><b>{report.readiness}%</b></div>
        <small>{report.chapter}</small>
        {report.stations.map(st => <div key={st.label}>
          <span>{st.label.split(' (')[0]}</span>
          <progress max={100} value={st.pct} aria-label={st.label} />
          <small>{st.pct}%</small>
        </div>)}
        <small>คำนวณจากกิจกรรมสะสม 5 ด้าน ใช้ติดตามการฝึกของตัวเอง</small>
      </div>

      {!!week.length && <div className="eb-log-week">
        <b>7 วันล่าสุด · {new Set(week.map(a => a.date)).size} วันที่มีกิจกรรม</b>
        <div>{[...kinds].map(k => <span key={k}>{k} {week.filter(a => a.kind === k).length}</span>)}</div>
      </div>}

      <details className="week-preview" onToggle={e=>{if (!e.currentTarget.open) examples(false);}}>
        <summary><Icon name="journal" size={19}/> ดูสรุปก่อนส่งเข้า Notion <Icon name="down" size={17}/></summary>
        <div>
          <strong>{thaiDate(addDays(today,-6),false)} – {thaiDate(today,false)}</strong>
          <p>ฝึก {report.minutes} นาที · เรียนต่อเนื่อง {report.streak} วัน</p>
          <p>แนบเป้าหมายสะสมทั้ง 5 ด้านด้านบน พร้อมแผนฝึกวันละ 5 นาที</p>
          <ol>{report.plan.map(step=><li key={step}>{step}</li>)}</ol>
          {!!wordCount && <label>
            <input type="checkbox" disabled={weeklyBusy} checked={includeWords} onChange={e=>words(e.target.checked)}/>
            แนบศัพท์ล่าสุด {Math.min(6,wordCount)} คำ
          </label>}
          {!!report.words.length && <ul lang="en">{report.words.map((w,i)=><li key={i}><b>{w.word}</b> · {w.meaning}</li>)}</ul>}
          {canInclude && <label>
            <input type="checkbox" disabled={weeklyBusy} checked={includeCorrections} onChange={e=>examples(e.target.checked)}/>
            แนบประโยคที่แก้แล้วจาก Mr.Pete
          </label>}
          {!!report.mistakes.length && <ul>{report.mistakes.map((m,i)=><li key={i}>
            {m.pattern} · {m.count} ครั้ง<br/><b lang="en">{m.fix}</b>
          </li>)}</ul>}
          <small>เมื่อกดส่ง ระบบจะสร้างหน้าใหม่ในสมุดที่เชื่อมไว้</small>
          <button className="eb-primary" disabled={weeklyBusy || busy || pullBusy} onClick={sendWeekly}>
            {weeklyBusy ? 'กำลังส่งรายงาน…' : 'ส่งสรุปนี้เข้า Notion'}
          </button>
        </div>
      </details>

      <div className="eb-actions">
        <button className="eb-tool" disabled={pullBusy || busy || weeklyBusy} onClick={pullNotes}>
          {pullBusy ? 'กำลังดึง…' : 'ดึงโน้ตและรายการทวน'}
        </button>
      </div>
      <p className="acc-note">ตรวจ 30 หน้าที่แก้ไขล่าสุด คำถึงกำหนดที่เพิ่งติ๊กทวนจะนัดถัดไปอีก 7 วันนับจากวันที่แก้ไขใน Notion</p>
      {feedback && <p className="acc-note log-result" role="status">{feedback}</p>}
      {weeklyUrl && <p className="acc-note"><a className="eb-link" href={weeklyUrl} target="_blank" rel="noreferrer">เปิดหน้ารายงานรายสัปดาห์ใน Notion ↗</a></p>}

      {!!pulled.length && <details>
        <summary>โน้ตและรายการทวนที่ดึงมาจาก Notion ({pulled.length})</summary>
        {pulled.slice(0, 8).map(item => <p key={item.id} className="acc-note">
          <b>{item.title || 'รายการ'}</b>{item.reviewed ? ' ✓ ทวนแล้ว' : ''}{item.feeling ? ' · ' + item.feeling : ''}{item.note ? ' — ' + item.note : ''}
        </p>)}
      </details>}

      {!!todo.length && <details>
        <summary>ดูคิวที่รอส่ง {todo.length} รายการ</summary>
        {todo.slice(0, 20).map(a => <p key={a.key}>{thaiDate(a.date, false)} · {a.kind} · {a.title}</p>)}
        {todo.length > 20 && <small>แสดง 20 รายการแรก</small>}
      </details>}

      <p className="acc-note">ระบบส่งกิจกรรมและลิงก์กลับมาฝึกอัตโนมัติ ประโยคที่แก้แล้วจะส่งเมื่อเลือกแนบในสรุปเท่านั้น ระบบไม่ส่งคำตอบดิบ เสียงอัด หรือประวัติแชต</p>
      <div className="eb-actions">
        <button className="eb-tool" disabled={looking || busy} onClick={inspect}>{looking ? 'กำลังตรวจ…' : 'ตรวจการเชื่อมต่อ'}</button>
        {!link.paused && !!todo.length && <button className="eb-tool" disabled={busy} onClick={() => dispatchEvent(new Event(NOTION_NOW))}>ส่งตอนนี้</button>}
        <button className="eb-link" onClick={() => pauseNotion(!link.paused)}>{link.paused ? 'ส่งอัตโนมัติต่อ' : 'พักส่งอัตโนมัติ'}</button>
      </div>
    </> : link.choices?.length ? <>
      <p>พบสมุดบันทึกมากกว่าหนึ่งชุด เปิดดูแล้วเลือกเล่มที่จะใช้ก่อนเริ่มส่ง</p>
      {link.choices.map((choice, i) => <div className="eb-between" key={choice.id}>
        <a className="eb-link" href={tableLink(choice.id)} target="_blank" rel="noreferrer">ดูเล่ม {i + 1}{choice.date ? ' · ' + thaiDate(choice.date) : ''} ↗</a>
        <button className="eb-tool" onClick={() => chooseTable(choice.id)}>ใช้เล่ม {i + 1}</button>
      </div>)}
    </> : <>
      <p>ยังไม่พบตารางบันทึกรายวันของ Early Bird ลองตรวจอีกครั้งเมื่อ Notion คัดลอกเสร็จ</p>
      <button className="eb-tool" disabled={looking} onClick={async () => {
        setLooking(true);
        try { await findNotionTable(); } catch { status('failed'); } finally { setLooking(false); }
      }}>{looking ? 'กำลังตรวจ…' : 'ค้นหาตารางอีกครั้ง'}</button>
    </>}
    <button className="eb-link" onClick={disconnectNotion}>ยกเลิกการเชื่อม</button>
  </div>;
}
