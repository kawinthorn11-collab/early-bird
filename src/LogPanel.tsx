import { useEffect, useState } from 'react';
import { activitiesOf, unlogged } from './notionActivity';
import { useStore } from './store';
import {go} from './ui';
import {acceptsKind,effectiveKinds} from './notionPolicy';
import {NotionControls} from './NotionControls';
import { computeDenaliReadiness } from './denaliReview';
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
  tableLink,
  type NotionLink,
  type PulledNotionItem,
} from './notion';
import { logStatus, NOTION_LOG_EVENT, NOTION_NOW, type LogStatus } from './NotionAutoLog';

export function LogPanel({ link }: { link: NotionLink }) {
  const { p, update } = useStore();
  const [state, status] = useState<LogStatus>(logStatus);
  const [looking, setLooking] = useState(false);
  const [pullBusy, setPullBusy] = useState(false);
  const [pulled, setPulled] = useState<PulledNotionItem[]>(() => getPulledNotionNotes());
  const [feedback, setFeedback] = useState('');
  useEffect(() => { setFeedback(''); }, [link.t, link.db]);

  const inspect = async () => {
    setLooking(true); setFeedback('');
    try {
      const text = await checkLog(link);
      if (sameLink(link)) setFeedback(text);
    } catch {
      if (sameLink(link)) setFeedback('ตรวจไม่ได้ในตอนนี้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง');
    } finally { setLooking(false); }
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

  const all = activitiesOf(p).filter(a=>acceptsKind(link,a.kind));
  const missing = unlogged(p, undefined, link.db);
  const todo = missing.filter(a=>acceptsKind(link,a.kind));
  const today = todayISO();
  const week = all.filter(a => a.date >= addDays(today, -6) && a.date <= today);
  const kinds = new Set(week.map(x => x.kind));
  const report = computeDenaliReadiness(p);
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
      <NotionControls key={link.db} link={link} missing={missing}/>
      {!!all.length&&<progress max={Math.max(1, all.length)} value={all.length - todo.length} aria-label="กิจกรรมที่บันทึกใน Notion แล้ว" />}
      <p className="acc-note" role="status">{link.paused ? 'พักการส่งอยู่' : !effectiveKinds(link).length?'ยังไม่เปิดบันทึกอัตโนมัติ':!todo.length ? 'อัปเดตครบแล้ว (พร้อมบล็อกสรุปและลิงก์กลับในแต่ละหน้า)' :
        state === 'failed' ? 'ยังส่งไม่สำเร็จ ระบบจะลองใหม่เมื่อออนไลน์ ความคืบหน้ายังอยู่ในแอป' : busy ? 'กำลังส่งกิจกรรม…' : 'รอส่ง ' + todo.length + ' รายการ'}</p>

      <div className="denali-score">
        <div><strong>เป้าหมายฝึกเดนาลี</strong><b>{report.overall}%</b></div>
        <small>{report.chapterTitle}</small>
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

      <button type="button" className="eb-tool" onClick={()=>go('/journal/os')}>
        <Icon name="journal" size={18}/>รายงาน 7 วัน · เลือกหมวดก่อนส่ง
      </button>
      <div className="eb-actions">
        <button className="eb-tool" disabled={pullBusy || busy} onClick={pullNotes}>
          {pullBusy ? 'กำลังดึง…' : 'ดึงโน้ตและรายการทวน'}
        </button>
      </div>
      <p className="acc-note">ตรวจ 30 หน้าที่แก้ไขล่าสุด คำที่ถึงกำหนดและเพิ่งติ๊กทวนจะได้วันทวนใหม่ตามประวัติของคำนั้น</p>
      {feedback && <p className="acc-note log-result" role="status">{feedback}</p>}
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

      <p className="acc-note">ส่งเฉพาะรายการที่เปิดไว้ คำตอบส่วนตัว เสียงอัด และประวัติแชตจะอยู่ในแอป</p>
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
