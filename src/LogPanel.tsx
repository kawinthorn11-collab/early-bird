import { useEffect, useState } from 'react';
import { activitiesOf, unlogged } from './notionActivity';
import { useStore } from './store';
import { addDays, thaiDate, todayISO } from './dates';
import {
  checkLog,
  sameLink,
  chooseTable,
  computeDenaliReadiness,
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
      const res = await pushWeeklyReviewToNotion(p);
      if (sameLink(link) && res) {
        setWeeklyUrl(res.url ?? tableLink(res.page));
        setFeedback('ส่งสรุปรายสัปดาห์ + คะแนนพร้อมลุยเดนาลีเข้า Notion แล้ว ✅');
      }
    } catch (e) {
      if (sameLink(link)) setFeedback((e as Error).message || 'ส่งสรุปรายสัปดาห์ไม่สำเร็จ ลองอีกครั้ง');
    } finally { setWeeklyBusy(false); }
  };

  const pullNotes = async () => {
    setPullBusy(true); setFeedback('');
    try {
      const items = await pullFromNotion();
      if (!sameLink(link)) return;
      setPulled(items);
      const reviewedKeys = items.filter(x => x.reviewed && x.key.includes('word:')).map(x => x.key.replace(/^\d+:word:/, ''));
      if (reviewedKeys.length) {
        const nextDue = addDays(todayISO(), 7);
        update(pp => {
          if (!pp.bookWords) return;
          for (const k of reviewedKeys) {
            const card = pp.bookWords[k];
            if (card && 'word' in card && card.due <= todayISO()) {
              card.due = nextDue;
              card.stage = Math.min(5, (card.stage ?? 0) + 1);
              card.at = Date.now();
            }
          }
        });
      }
      setFeedback(items.length
        ? `ดึงข้อมูลจาก Notion แล้ว ${items.length} รายการ${reviewedKeys.length ? ` · อัปเดตศัพท์ที่ทวนแล้ว ${reviewedKeys.length} คำ` : ''}`
        : 'ยังไม่พบโน้ตหรือรายการที่ติ๊กทวนแล้วใน Notion');
    } catch (e) {
      if (sameLink(link)) setFeedback((e as Error).message || 'ดึงข้อมูลจาก Notion ไม่สำเร็จ');
    } finally { setPullBusy(false); }
  };

  const all = activitiesOf(p);
  const todo = unlogged(p, undefined, link.db);
  const today = todayISO();
  const week = all.filter(a => a.date >= addDays(today, -6) && a.date <= today);
  const kinds = new Set(week.map(x => x.kind));
  const readiness = computeDenaliReadiness(p);
  const busy = state === 'syncing';

  useEffect(() => {
    const watch = (e: Event) => status((e as CustomEvent<LogStatus>).detail);
    addEventListener(NOTION_LOG_EVENT, watch);
    return () => removeEventListener(NOTION_LOG_EVENT, watch);
  }, []);

  return <div className="notion-on eb-log">
    <p><b>Notion 2.0 · Personal English OS</b>{link.ws ? ' · ' + link.ws : ''}</p>
    {link.db ? <>
      <div className="eb-between"><a className="eb-link" href={tableLink(link.db)} target="_blank" rel="noreferrer">เปิดสมุด Notion ↗</a>
        <span>ส่งแล้ว {all.length - todo.length}/{all.length}</span></div>
      <progress max={Math.max(1, all.length)} value={all.length - todo.length} aria-label="กิจกรรมที่บันทึกใน Notion แล้ว" />
      <p className="acc-note" role="status">{link.paused ? 'พักการส่งอยู่' : !todo.length ? 'อัปเดตครบแล้ว (พร้อมบล็อกสรุปและลิงก์กลับในแต่ละหน้า)' :
        state === 'failed' ? 'ยังส่งไม่สำเร็จ ระบบจะลองใหม่เมื่อออนไลน์ ความคืบหน้ายังอยู่ในแอป' : busy ? 'กำลังส่งกิจกรรม…' : 'รอส่ง ' + todo.length + ' รายการ'}</p>

      <div className="eb-log-week" style={{ padding: '10px 12px', borderRadius: 12, background: 'color-mix(in srgb, var(--sage, #e8f1eb) 45%, transparent)' }}>
        <div className="eb-between">
          <b>🏔️ ความพร้อมลุยเดนาลี · {readiness.overall}%</b>
          <small>{readiness.chapterTitle}</small>
        </div>
        <progress max={100} value={readiness.overall} aria-label="คะแนนความพร้อมลุยเดนาลี" />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 10px', marginTop: 6 }}>
          {readiness.stations.map(st => <small key={st.id}>{st.label.split(' (')[0]} {st.pct}%</small>)}
        </div>
      </div>

      {!!week.length && <div className="eb-log-week">
        <b>7 วันล่าสุด · {new Set(week.map(a => a.date)).size} วันที่มีกิจกรรม</b>
        <div>{[...kinds].map(k => <span key={k}>{k} {week.filter(a => a.kind === k).length}</span>)}</div>
      </div>}

      <div className="eb-actions" style={{ flexWrap: 'wrap', gap: 8 }}>
        <button className="eb-primary" disabled={weeklyBusy || busy} onClick={sendWeekly}>
          {weeklyBusy ? 'กำลังสร้างรายงาน…' : '📊 ส่งสรุปรายสัปดาห์ + คะแนนพร้อมลุยเดนาลีเข้า Notion'}
        </button>
        <button className="eb-tool" disabled={pullBusy || busy} onClick={pullNotes}>
          {pullBusy ? 'กำลังดึง…' : '🔄 ดึงโน้ตจาก Notion'}
        </button>
      </div>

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

      <p className="acc-note">บันทึกกิจกรรมพร้อม Callout สรุป, งานฝึกต่อ, ลิงก์กลับ และรายงานรายสัปดาห์ คำตอบส่วนตัว เสียงอัด และแชตยังเก็บไว้นอก Notion</p>
      <div className="eb-actions">
        <button className="eb-tool" disabled={looking || busy} onClick={inspect}>{looking ? 'กำลังตรวจ…' : 'ตรวจการเชื่อมต่อ'}</button>
        {!link.paused && !!todo.length && <button className="eb-tool" disabled={busy} onClick={() => dispatchEvent(new Event(NOTION_NOW))}>ส่งตอนนี้</button>}
        <button className="eb-link" onClick={() => pauseNotion(!link.paused)}>{link.paused ? 'ส่งอัตโนมัติต่อ' : 'พักส่งอัตโนมัติ'}</button>
      </div>
      {!!feedback && <p className="acc-note log-result" role="status">{feedback}</p>}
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
