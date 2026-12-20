import { useEffect, useState } from 'react';
import { activitiesOf, unlogged } from './notionActivity';
import { useStore } from './store';
import { addDays, thaiDate, todayISO } from './dates';
import { checkLog, sameLink, chooseTable, disconnectNotion, findNotionTable, pauseNotion, tableLink, type NotionLink } from './notion';
import { logStatus, NOTION_LOG_EVENT, NOTION_NOW, type LogStatus } from './NotionAutoLog';

export function LogPanel({ link }: { link: NotionLink }) {
  const { p } = useStore();
  const [state, status] = useState<LogStatus>(logStatus);
  const [looking, setLooking] = useState(false);
  const [feedback, setFeedback] = useState('');
  useEffect(()=>{ setFeedback(''); },[link.t,link.db]);
  const inspect=async()=>{
    setLooking(true); setFeedback('');
    try {
      const text=await checkLog(link);
      if(sameLink(link)) setFeedback(text);
    } catch {
      if(sameLink(link)) setFeedback('ตรวจไม่ได้ในตอนนี้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง');
    } finally { setLooking(false); }
  };
  const all = activitiesOf(p);
  const todo = unlogged(p,undefined,link.db);
  const today = todayISO();
  const week = all.filter(a => a.date >= addDays(today, -6) && a.date <= today);
  const kinds = new Set(week.map(x => x.kind));
  const busy = state === 'syncing';
  useEffect(() => {
    const watch = (e: Event) => status((e as CustomEvent<LogStatus>).detail);
    addEventListener(NOTION_LOG_EVENT, watch);
    return () => removeEventListener(NOTION_LOG_EVENT, watch);
  }, []);
  return <div className="notion-on eb-log">
    <p><b>เชื่อม Notion แล้ว</b>{link.ws ? ' · ' + link.ws : ''}</p>
    {link.db ? <>
      <div className="eb-between"><a className="eb-link" href={tableLink(link.db)} target="_blank" rel="noreferrer">เปิดบันทึกรายวัน ↗</a>
        <span>ส่งแล้ว {all.length - todo.length}/{all.length}</span></div>
      <progress max={Math.max(1, all.length)} value={all.length - todo.length} aria-label="กิจกรรมที่บันทึกใน Notion แล้ว" />
      <p className="acc-note" role="status">{link.paused ? 'พักการส่งอยู่' : !todo.length ? 'อัปเดตครบแล้ว' :
        state === 'failed' ? 'ยังส่งไม่สำเร็จ ระบบจะลองใหม่เมื่อออนไลน์ ความคืบหน้ายังอยู่ในแอป' : busy ? 'กำลังส่งกิจกรรม…' : 'รอส่ง ' + todo.length + ' รายการ'}</p>
      {!!week.length && <div className="eb-log-week">
        <b>7 วันล่าสุด · {new Set(week.map(a => a.date)).size} วันที่มีกิจกรรม</b>
        <div>{[...kinds].map(k => <span key={k}>{k} {week.filter(a => a.kind === k).length}</span>)}</div>
      </div>}
      {!!todo.length && <details>
        <summary>ดูคิวที่รอส่ง {todo.length} รายการ</summary>
        {todo.slice(0, 20).map(a => <p key={a.key}>{thaiDate(a.date, false)} · {a.kind} · {a.title}</p>)}
        {todo.length > 20 && <small>แสดง 20 รายการแรก</small>}
      </details>}
      <p className="acc-note">บันทึกกิจกรรมที่ทำจบ คำพร้อมประโยคในหนังสือ และโจทย์ฝึก พร้อมนัดทวนและลิงก์กลับเมื่อมี เก็บคำตอบส่วนตัว เสียง และแชตไว้นอก Notion</p>
      <div className="eb-actions">
        <button className="eb-tool" disabled={looking || busy} onClick={inspect}>{looking?'กำลังตรวจ…':'ตรวจการเชื่อมต่อ'}</button>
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
