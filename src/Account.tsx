// Account and personal details: sign-in is handled by Firebase (no password ever reaches us);
// the personal form below is saved in this browser only.
import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { useStore, syncMessage } from './store';
import { activitiesOf, markLogged } from './notionActivity';
import {autoAllowed} from './notionPolicy';
import { LogPanel } from './LogPanel';
import { downloadBackup } from './db';
import { memberStats, bangkokDay, type MemberRow } from './adminStats';
import { deleteMyAccount, useSignedIn, accountReady, FREE_DAYS, loadMembers, finishSignInLink, sendSignInLink, signInWithGoogle, signOutNow, watchUser } from './membership';
import { Back, go } from './ui';
import { PATH, LESSON_STOPS, stageTitle } from './path';
import { asLog, sameLink, connectNotion, finishNotion, FEELINGS, logToNotion, noteToNotion, notionReady, useNotion, type LogEntry } from './notion';
import type { Me } from './types';
import { AvatarPicker, Companion } from './Companion';
import { ResultCard } from './Placement';
import { Icon } from './Icon';
import { findBook } from './bookCatalog';
import { bookUrl } from './reading';
import { avatarSrc } from './avatars';

const EMPTY_ME: Me = { university: '', major: '', year: '', goal: '' };

function SignIn({ returnTo }: { returnTo?:string }) {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => watchUser(setUser), []);
  useEffect(() => {
    finishSignInLink(() => prompt('ใส่อีเมลที่ใช้ขอลิงก์อีกครั้ง')).then((ok) => ok && setMsg('เข้าสู่ระบบแล้ว')).catch(() => setMsg('ลิงก์นี้ใช้ไม่ได้แล้ว ขอลิงก์ใหม่อีกครั้ง'));
  }, []);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg('');
    try { await fn(); setMsg(ok); } catch { setMsg('ทำไม่สำเร็จ ลองอีกครั้ง'); } finally { setBusy(false); }
  };

  if (!accountReady) return <p className="acc-note">ระบบเข้าสู่ระบบยังไม่เปิดบนเว็บนี้ ฝึกรอบสั้นและอ่านตัวอย่างได้ ความคืบหน้าเก็บในเครื่องนี้</p>;
  if (user) return (
    <div className="acc-in">
      <p><Icon name="check" size={18}/> เข้าสู่ระบบแล้ว{user.email && <> ด้วย <b>{user.email}</b></>}</p>
      <button onClick={() => run(signOutNow, 'ออกจากระบบแล้ว')} disabled={busy}>ออกจากระบบ</button>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
  return (
    <div className="acc-sign">
      <button className="acc-google" disabled={busy} onClick={() => run(signInWithGoogle, 'เข้าสู่ระบบแล้ว')}>
        <Icon name="user" size={19}/>เข้าสู่ระบบด้วย Google
      </button>
      <p className="acc-or">หรือรับลิงก์ทางอีเมล ไม่ต้องตั้งรหัสผ่าน</p>
      <form className="acc-mail" onSubmit={(e) => { e.preventDefault(); if (email) run(() => sendSignInLink(email, returnTo), `ส่งลิงก์ไปที่ ${email} แล้ว เปิดอีเมลแล้วกดลิงก์ได้เลย`); }}>
        <label htmlFor="acc-email" className="sr">อีเมล</label>
        <input id="acc-email" type="email" required autoComplete="email" placeholder="อีเมลของคุณ" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit" disabled={busy}>ส่งลิงก์</button>
      </form>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}

export function AccountPage({ section,bookId }: { section?:string; bookId?:string }) {
  const signed = useSignedIn();
  const library = section === 'books';
  const book = library && bookId ? findBook(bookId) : undefined;
  const back = book ? bookUrl(book.id) : library ? '/books' : section === 'pet' ? '/pet' : '/more';
  const emailPath = book ? '/account/books/'+book.id : library ? '/account/books' : '/account';
  const { s, p, syncError, syncing, retrySync, setSettings } = useStore();
  const syncedAt = Number(localStorage.getItem('eb-synced-at') ?? 0);
  const lastSync = Number.isFinite(new Date(syncedAt).getTime()) ? syncedAt : 0;
  const syncTitle = syncing ? 'กำลังซิงก์…' :
    syncError === 'storage' ? 'เปิดข้อมูลไม่ได้' :
    syncError ? 'กำลังใช้ข้อมูลในเครื่อง' :
    lastSync ? 'ซิงก์ล่าสุด' : 'ยังไม่ได้ซิงก์';
  const me = { ...EMPTY_ME, ...s.me };
  const set = (patch: Partial<Me>) => setSettings({ me: { ...me, ...patch } });
  const [saved, setSaved] = useState(false);
  const login = (
      <section className="acc-card acc-login">
        <h2><Icon name="cloud" size={21}/> {signed ? 'การซิงก์ข้ามเครื่อง' : 'เข้าสู่ระบบ'}</h2>
        {signed === false && <p className="acc-note">{book ? 'เข้าสู่ระบบเพื่อยืม '+book.title : 'ยืมหนังสือและเรียนต่อจากเครื่องอื่นด้วยบัญชีเดียวกัน'}</p>}
        <SignIn returnTo={emailPath}/>
        {signed && library && <button className="eb-primary" onClick={()=>go(back)}>
          {book ? 'กลับไปยืม '+book.title : 'กลับห้องสมุด'} <Icon name="arrow"/>
        </button>}
        {(signed || syncError) && <div className="account-sync" data-problem={!!syncError}>
          <div role="status" aria-live="polite">
            <strong>{syncTitle}</strong>
            {!syncing && (syncError ? <span>{syncMessage[syncError]}</span> : !!lastSync &&
              <time dateTime={new Date(lastSync).toISOString()}>{new Date(lastSync).toLocaleString('th-TH', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit',second:'2-digit'})} น.</time>)}
          </div>
          {syncError==='newer' || syncError==='storage' ?
            <button type="button" className="camp-quiet" onClick={()=>location.reload()}>โหลดใหม่</button> :
            signed && <button type="button" className="camp-quiet" disabled={syncing} onClick={retrySync}>
              <Icon name="repeat" size={17}/> {syncError?'ลองอีกครั้ง':'ซิงก์ตอนนี้'}
            </button>}
        </div>}
        <details className="sync-details">
        <summary>ข้อมูลที่ซิงก์และความเป็นส่วนตัว</summary>
        <ul className="acc-facts">
          <li>🔒 เราไม่เห็นและไม่เก็บรหัสผ่าน Google หรือลิงก์อีเมลเป็นคนยืนยันตัวตนให้</li>
          <li>☁️ ล็อกอินแล้ว ความคืบหน้าทั้งหมด (บทที่เรียน คะแนน XP สัตว์เลี้ยง ผลวัดระดับ ชื่อเล่น อวาตาร์) ซิงก์ข้ามเครื่องอัตโนมัติ ล็อกอินบัญชีเดียวกันที่โทรศัพท์หรือแมคก็เห็นเหมือนกัน</li>
          <li>🔒 ข้อมูลซิงก์อ่านได้เฉพาะบัญชีคุณเอง แม้แต่หน้าแอดมินก็อ่านไม่ได้ ส่วนฟอร์มข้อมูลส่วนตัว (มหาวิทยาลัย เป้าหมาย) อยู่ในเครื่องนี้เท่านั้น</li>
          <li>🤝 ถ้าเปิด <button className="link" onClick={() => go('/friends')}>ระบบเพื่อน</button> จะเก็บชื่อเล่น อวาตาร์ ระดับภาษา เลเวลสัตว์เลี้ยง วันติดกัน และ XP ให้เฉพาะเพื่อนที่คุณรับเห็น ปิดเมื่อไหร่ลบทันที</li>
          <li>เริ่มเรียนได้โดยไม่ต้องเข้าสู่ระบบ การยืมหนังสือ เส้นทาง BU ตั้งแต่วันที่ 4 และ Mr.Pete ต้องใช้บัญชี</li>
        </ul>
        </details>
      </section>
  );
  return (
    <div className="acc">
      <button className="eb-link" onClick={()=>go(back)}><Icon name="left" size={17}/>{library ? 'กลับไปหน้าหนังสือ' : 'กลับ'}</button>
      <h1 className="account-title">บัญชีของฉัน</h1>

      {section==='pet' && <p className="acc-note">เลือกเพื่อนที่จะอยู่กับคุณทุกวัน เปลี่ยนได้ภายหลัง</p>}
      {section!=='pet' && login}
      <section className="acc-card acc-me">
        <details open={section==='pet'} className="animal-pick">
          <summary><img width={47} height={47} src={avatarSrc(s.avatar)} alt=""/>
            <span>{s.avatar ? 'สัตว์เลี้ยงของฉัน' : 'เลือกสัตว์เลี้ยง'}<small>ตั้งเป็นอวาตาร์และให้อาหารจากการเรียน</small></span>
          </summary>
          <AvatarPicker />
          <button className="eb-tool" onClick={()=>go('/pet')}>ปรับแต่งและให้อาหาร <Icon name="arrow" size={16}/></button>
        </details>
      </section>

      {section==='pet' && login}
      <section className="acc-card acc-notion">
        <h2><Icon name="path"/> Notion</h2>
        <p className="acc-note">เชื่อมเพื่อบันทึกบทเรียน คำศัพท์ และรอบฝึกพูดที่ทำเสร็จแล้ว ดูสรุปย้อนหลัง 7 วันได้ที่นี่</p>
        <NotionCard />
      </section>

      <section className="acc-card">
        <h2><Icon name="target"/> ระดับภาษาอังกฤษ</h2>
        {p.placement?.length
          ? <><ResultCard r={p.placement.at(-1)!} title="ผลวัดระดับล่าสุด" />{p.placement.length > 1 && <p className="acc-note">ทำไปแล้ว {p.placement.length} ครั้ง · ครั้งแรก {p.placement[0].level} ({p.placement[0].score}) → ล่าสุด {p.placement.at(-1)!.level} ({p.placement.at(-1)!.score})</p>}<button onClick={() => go('/placement')}>วัดระดับอีกครั้ง</button></>
          : <><p className="acc-note">ยังไม่ได้วัดระดับ ใช้เวลาราว 30 นาที ผลจะเก็บไว้เป็นผลงานในบัญชีนี้</p><button className="primary" onClick={() => go('/placement')}>เริ่มวัดระดับ</button></>}
      </section>

      <section className="acc-card acc-me">
        <h2><Icon name="user"/> ข้อมูลส่วนตัว</h2>
        <p className="acc-note">ชื่อเล่นซิงก์กับบัญชีเมื่อเข้าสู่ระบบ ข้อมูลอื่นในแบบฟอร์มนี้เก็บบนอุปกรณ์นี้</p>
        <form onSubmit={(e) => { e.preventDefault(); setSaved(true); setTimeout(() => setSaved(false), 2000); }}>
          <label className="acc-field">ชื่อเล่นหรือชื่อที่อยากให้เรียก<input value={s.name} autoComplete="nickname" onChange={(e) => setSettings({ name: e.target.value })} /></label>
          <label className="acc-field">มหาวิทยาลัย<input value={me.university} autoComplete="organization" onChange={(e) => set({ university: e.target.value })} /></label>
          <label className="acc-field">สาขา<input value={me.major} onChange={(e) => set({ major: e.target.value })} /></label>
          <label className="acc-field">ชั้นปี<select value={me.year} onChange={(e) => set({ year: e.target.value })}><option value="">ยังไม่เลือก</option><option value="pre">ก่อนเข้าปี 1</option><option value="1">ปี 1</option><option value="2">ปี 2</option><option value="3">ปี 3</option><option value="4">ปี 4</option></select></label>
          <label className="acc-field">เป้าหมาย<textarea rows={3} value={me.goal} placeholder="เช่น ได้ IELTS 6.5 ก่อนปิดเทอม" onChange={(e) => set({ goal: e.target.value })} /></label>
          <button type="submit" className="acc-save">{saved ? '✅ บันทึกในเครื่องแล้ว' : 'บันทึก'}</button>
        </form>
      </section>

      <DeleteAccount />

      <section className="acc-card acc-warn" role="note">
        <h2>💾 สำรองข้อมูลเป็นไฟล์</h2>
        <p>ถ้าล็อกอินอยู่ ความคืบหน้าสำรองบนเซิร์ฟเวอร์ให้แล้ว ถ้ายังไม่ล็อกอิน ข้อมูลอยู่ในเครื่องนี้เท่านั้น ล้างเบราว์เซอร์หรือเปลี่ยนเครื่องแล้วจะหาย ส่งออกเป็นไฟล์เก็บไว้อีกชั้นได้</p>
        <button className="acc-backup" onClick={downloadBackup}>💾 ส่งออกไฟล์สำรอง</button>
        <p className="acc-note">ได้ไฟล์ .json เก็บไว้ในไดรฟ์ นำกลับเข้ามาได้ที่ เพิ่มเติม → ตั้งค่า → สำรองข้อมูล → Import</p>
      </section>
    </div>
  );
}

export function GoogleButton({ after }: { after?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <>
      <button className="acc-google" disabled={busy} onClick={async () => {
        setBusy(true); setErr('');
        try { await signInWithGoogle(); after?.(); } catch { setErr('ยังเข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง'); } finally { setBusy(false); }
      }}><Icon name="user" size={19}/>{busy ? 'กำลังเปิดหน้าต่าง Google…' : 'เข้าสู่ระบบด้วย Google'}</button>
      {err && <p role="status" className="acc-err">{err}</p>}
    </>
  );
}

/** Shown in place of a lesson past the free days until the learner signs in. */
export function LoginGate({ day, checking, back }: { day: number; checking: boolean; back?: string }) {
  const stop = PATH.find(s=>s.day===day);
  return (
    <div className="gate">
      <Back to={back ?? (history.state?.ebBack==='/path/find' ? '/path/find' : stop ? '/path/' + stop.week : '/path')} />
      <section className="gate-card">
        <span className="sb-tape sb-tape-l" aria-hidden="true" />
        <div className="gate-pals"><Companion pose="hello" size={138}/></div>
        {checking ? <p className="gate-h">กำลังตรวจสอบการเข้าสู่ระบบ…</p> : <>
          <p className="gate-badge">ทดลองเรียนได้ {FREE_DAYS} ด่านแรก</p>
          <h1 className="gate-h">เข้าสู่ระบบเพื่อเปิด{stop ? stageTitle(stop) : 'บทเรียน'}</h1>
          <p className="gate-p">เรียนได้ครบ {LESSON_STOPS.length} ด่านและข้อสอบจำลอง {PATH.length - LESSON_STOPS.length} ชุด บันทึกจุดที่พักไว้เพื่อเรียนต่อบนอุปกรณ์อื่น</p>
          {accountReady ? <GoogleButton /> : <p className="acc-note">🔧 ระบบล็อกอินยังไม่เปิด</p>}
          <button className="link wel-mail" onClick={() => go('/account')}>ใช้อีเมลแทน →</button>
        </>}
      </section>
    </div>
  );
}

/** Notion connect / status, used on the welcome page and the account page. */
export function NotionCard({ onSkip }: { onSkip?: () => void }) {
  const link = useNotion();
  if (!notionReady) return <button className="wel-soon" disabled>ยังไม่เปิดระบบเชื่อม Notion</button>;
  if (link) return <LogPanel key={JSON.stringify([link.owner,link.db])} link={link} />;
  return (
    <div className="notion-btns">
      <button className="notion-go" onClick={connectNotion}><span aria-hidden="true">📒</span>เชื่อม Notion</button>
      {onSkip && <button className="link" onClick={onSkip}>ข้ามไปก่อน</button>}
    </div>
  );
}

/** Where Notion's consent page sends the learner back. */
export function NotionDonePage({ payload }: { payload: string }) {
  const [res] = useState(() => finishNotion(payload));
  const say = { ok: ['🎉', 'เชื่อม Notion แล้ว', 'เลือกประเภทกิจกรรมที่จะบันทึกอัตโนมัติในหน้าบันทึกการเรียน หรือส่งเฉพาะรายงานที่เลือกเองได้'], nodb: ['⚠️', 'เชื่อมแล้ว แต่ไม่พบตารางบันทึก', 'ลองเชื่อมใหม่ และเลือก "ใช้เทมเพลตของ Early Bird" ในหน้าของ Notion'], cancel: ['🙂', 'ยังไม่ได้เชื่อม', 'เชื่อมทีหลังได้ที่ เพิ่มเติม → บัญชีและข้อมูลส่วนตัว'], error: ['😕', 'เชื่อมไม่สำเร็จ', 'ลองอีกครั้งในอีกสักครู่'] }[res];
  return (
    <div className="gate">
      <section className="gate-card">
        <p className="gate-badge"><span aria-hidden="true">{say[0]}</span> Notion</p>
        <h1 className="gate-h">{say[1]}</h1>
        <p className="gate-p">{say[2]}</p>
        <button className="acc-google" onClick={() => go('/journal')}>ดูบันทึกการเรียน →</button>
      </section>
    </div>
  );
}

/** On a finished lesson: writes the row to Notion once, then lets the learner add how it felt and a note. */
/** `logKey`: the activity key (notionActivity.ts) this row records, so the automatic log does not write it again. */
export function NotionAfterLesson({ entry, logKey }: { entry: LogEntry; logKey?: string }) {
  const link = useNotion();
  const { p, update } = useStore();
  const kind=logKey?.startsWith('ep:')?'บทเรียน':logKey?.startsWith('mock:')?'ข้อสอบจำลอง':entry.kind;
  const allowed=autoAllowed(link,kind);
  const [page, setPage] = useState<string | null>(null);
  const [state, setState] = useState<'saving' | 'saved' | 'failed' | 'noted'>('saving');
  const [feeling, setFeeling] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!link?.db || !allowed) return;
    const db=link.db;
    const a=logKey ? activitiesOf(p).find(item=>item.key===logKey) : undefined;
    let mounted=true;
    setPage(null); setState('saving');
    const data=a?{...asLog(a,entry.streak),minutes:entry.minutes}:{...entry,key:logKey,kind};
    logToNotion(data).then(id=>{
      if (!sameLink(link)) return;
      if (id && logKey) update(pp=>markLogged(pp,logKey,db));
      if (mounted) { setPage(id); setState(id?'saved':'failed'); }
    }).catch(() => { if(mounted) setState('failed'); });
    return ()=>{mounted=false;};
  }, [link?.t, link?.db, allowed,logKey]);
  if (!notionReady || !link?.db || !allowed) return null;
  return (
    <div className="notion-after">
      <p className="notion-status">{state === 'saving' ? '📒 กำลังบันทึกลง Notion…' : state === 'failed' ? '😕 บันทึกลง Notion ไม่สำเร็จ ความคืบหน้าในแอปยังอยู่ครบ' : '📒 บันทึกลง Notion แล้ว ✅'}</p>
      {page && state !== 'noted' && <>
        <p className="notion-q">วันนี้รู้สึกยังไง</p>
        <div className="notion-feel" role="radiogroup" aria-label="ความรู้สึก">
          {FEELINGS.map((f) => <button key={f} role="radio" aria-checked={feeling === f} className={feeling === f ? 'on' : ''} onClick={() => setFeeling(f)}>{f}</button>)}
        </div>
        <label className="acc-field">หมายเหตุ (ไม่บังคับ)<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ยังสับสน since กับ for" /></label>
        <button disabled={!feeling && !note} onClick={() => noteToNotion(page, feeling, note).then(() => setState('noted')).catch(() => setState('failed'))}>บันทึกความรู้สึก</button>
      </>}
      {state === 'noted' && <p className="notion-status">✍️ เพิ่มความรู้สึกและหมายเหตุแล้ว</p>}
    </div>
  );
}

function wipeLocalDatabase(): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, 2500);
    try {
      const req = indexedDB.deleteDatabase('bu-english');
      req.onsuccess = finish;
      req.onerror = finish;
      req.onblocked = finish;
    } catch {
      finish();
    }
  });
}

/** Erase the server copy of everything and the sign-in account; optionally this device's progress too. */
function DeleteAccount() {
  const { s } = useStore();
  const signed = useSignedIn();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [local, setLocal] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  if (!accountReady || signed !== true) return null;
  const go2 = async () => {
    setState('busy');
    try {
      await deleteMyAccount(s.friendCode);
      if (local) {
        localStorage.clear();
        sessionStorage.clear();
        await wipeLocalDatabase();
        setState('done');
        location.replace(location.pathname);
        return;
      }
      setState('done');
    } catch { setState('error'); }
  };
  return (
    <section className="acc-card acc-delete">
      <h2>🗑️ ลบบัญชี</h2>
      {state === 'done' ? <p>ลบบัญชีและข้อมูลบนเซิร์ฟเวอร์เรียบร้อยแล้ว{local ? ' กำลังล้างข้อมูลในเครื่อง…' : ' ความคืบหน้าในเครื่องนี้ยังอยู่ ใช้ต่อแบบไม่ล็อกอินได้'}</p>
        : !open ? <button className="link acc-del-open" onClick={() => setOpen(true)}>ลบบัญชีและข้อมูลทั้งหมดบนเซิร์ฟเวอร์…</button>
        : <>
            <p className="acc-note">จะลบถาวร กู้คืนไม่ได้: ความคืบหน้าที่ซิงก์ไว้ รายการยืมหนังสือ ห้องเรียนคู่และเนื้อหาที่แชร์ทั้งห้อง โปรไฟล์และรหัสเพื่อน รายชื่อเพื่อนและคำขอ ข้อมูลสมาชิก และบัญชีล็อกอิน · บันทึกใน Notion เป็นของคุณ ไม่ถูกลบ</p>
            <label className="check"><input type="checkbox" checked={local} onChange={(e) => setLocal(e.target.checked)} /> ลบความคืบหน้าในเครื่องนี้ด้วย</label>
            <label className="acc-field">พิมพ์คำว่า <b>ลบบัญชี</b> เพื่อยืนยัน<input value={word} onChange={(e) => setWord(e.target.value)} /></label>
            <div className="pt-row"><button className="acc-del-go" disabled={word.trim() !== 'ลบบัญชี' || state === 'busy'} onClick={go2}>{state === 'busy' ? 'กำลังลบ…' : 'ลบถาวร'}</button><button className="link" onClick={() => { setOpen(false); setWord(''); }}>ยกเลิก</button></div>
            {state === 'error' && <p className="acc-note">ลบไม่สำเร็จ ลองกดอีกครั้ง ถ้าระบบให้ยืนยันด้วย Google ให้เลือกบัญชีเดิม</p>}
          </>}
    </section>
  );
}

/** Privacy and terms, linked from the Notion integration settings. */
export function PrivacyPage() {
  return (
    <div className="acc privacy">
      <Back to="/more" />
      <h1 className="sb-page-h">ความเป็นส่วนตัวและข้อตกลง</h1>
      <section className="acc-card">
        <h2>🔒 เก็บอะไรบ้าง</h2>
        <ul className="acc-facts">
          <li>เมื่อใช้งานแบบผู้เยี่ยมชม ความคืบหน้าอยู่ในเบราว์เซอร์นี้ ถ้าใช้เครื่องร่วมกัน ผู้ใช้เครื่องเดียวกันอาจเปิดดูข้อมูลในเครื่องได้</li>
          <li>ถ้าเข้าสู่ระบบ เซิร์ฟเวอร์ (Firebase) เก็บรหัสสมาชิก วันที่สมัคร จำนวนวันที่เข้ามาเรียน และสำเนาความคืบหน้าการเรียนเพื่อซิงก์ข้ามเครื่อง (บทที่เรียน คะแนน คำตอบที่พิมพ์ ประวัติการฝึก หน้าที่อ่าน คำศัพท์และประโยคที่จด XP สัตว์เลี้ยง ผลวัดระดับ ชื่อเล่น อวาตาร์) อ่านได้เฉพาะบัญชีของคุณ การยืนยันตัวตนทำโดย Google เราไม่เห็นรหัสผ่าน มหาวิทยาลัย สาขา ชั้นปี และเป้าหมายในหน้าบัญชีเก็บในเครื่อง</li>
          <li>ถ้าเปิดระบบเพื่อน (ไม่บังคับ) เซิร์ฟเวอร์เก็บเพิ่ม: ชื่อเล่น อวาตาร์ ระดับภาษา เลเวลและชื่อสัตว์เลี้ยง วันติดกัน จำนวนวันที่เรียนสัปดาห์นี้ XP รหัสเพื่อน คำขอเป็นเพื่อน และรายชื่อเพื่อน กฎของเซิร์ฟเวอร์ให้อ่านได้เฉพาะเพื่อนที่คุณกดรับ ปิดระบบเพื่อนแล้วโปรไฟล์และรหัสถูกลบ</li>
          <li>เมื่อเชื่อม Notion ใหม่ คุณเลือกได้ว่าจะส่งกิจกรรมชนิดใดอัตโนมัติจากเครื่องนี้ รวมถึงรายการย้อนหลัง เช่น ชื่อบท ผลฝึก ชื่อหนังสือ คำและประโยคตัวอย่าง วันนัดทวน และลิงก์กลับไปฝึก การเชื่อมเดิมยังใช้ตัวเลือกเดิม ปรับหรือพักส่งได้ในหน้าบันทึกการเรียน</li>
          <li>สมุด 7 วันให้เลือกหมวดและดูตัวอย่างก่อนสั่งส่งเอง รายงานไม่รวมคำตอบดิบ เสียงอัด ห้องเรียนคู่ หรือแชตส่วนตัว ถ้ากดขอแผนจาก AI จะส่งเฉพาะสถิติรวมให้ Mr.Pete และแนบคำแนะนำได้ในหมวดสรุป 7 วัน เบราว์เซอร์เก็บโทเค็นและโน้ตที่ดึงมาล่าสุด ตัวกลาง Cloudflare Worker ส่งต่อคำขอให้ Notion โดยไม่บันทึกเนื้อหารายงาน</li>
          <li>ห้องฝึกพูดเทียบช่วงเสียงในเครื่อง เลือกเก็บเพื่อเทียบรายเดือนได้สูงสุด 36 ไฟล์ในเบราว์เซอร์นี้ หากเปิดถอดคำพูด เบราว์เซอร์อาจส่งเสียงให้ผู้ให้บริการถอดคำพูด ผลแยกเสียงเก็บรหัสข้อและผลครั้งแรกของวัน เมื่อขอประโยคจาก Mr.Pete เว็บส่งเฉพาะคำจากบทเรียนและหัวข้อฝึกไปกับคำสั่งและข้อมูลยืนยันบัญชี</li>
          <li>แผนฝึกบันทึกชนิดเสียงลูกค้าที่ฟังจบพร้อมผลข้อฝึก ใช้เวลาจากประวัติเดิมเพื่อแนะนำเวลาเริ่มและความยาวรอบบนอุปกรณ์นี้ การขอแผนจาก AI และการส่งสมุด 7 วันจะใช้ยอดรวมตามเสียง โดยไม่แนบเวลาเริ่มฝึกรายครั้ง</li>
          <li>กะฝึกงานเก็บผลครั้งแรกของแต่ละโจทย์ในแต่ละวัน หากเลือกเก็บเวลา เว็บจะซิงก์ตัวเลขกับผลฝึกเมื่อเข้าสู่ระบบ ข้อความที่ตอบและไฟล์อัดอยู่ในหน้านั้นเท่านั้น หากเลือกให้เบราว์เซอร์ถอดเสียงเพื่อช่วยตรวจคำถาม เบราว์เซอร์อาจส่งเสียงไปประมวลผลภายนอก</li>
          <li>ห้องเรียนคู่เก็บรหัสสมาชิก ชื่อเล่นที่กรอก สัตว์ที่เลือก แผนและผลฝึกร่วมใน Cloudflare D1 แยกจากเพื่อน ข้อความและเสียงส่งเฉพาะรายการที่กดยืนยัน บัตรในห้องเก็บ 20 ใบล่าสุด เสียงเข้าถึงได้ 24 ชั่วโมงและล้างไฟล์เมื่อใช้งานระบบต่อ เจ้าของถอนรายการได้ การออกจากคู่หรือลบบัญชีของใครคนหนึ่งจะลบห้องร่วมของทั้งสองคน</li>
          <li>ห้องสมุดบันทึกรหัสสมาชิก รหัสเล่ม เลขรายการ และเวลายืมคืนใน Cloudflare D1 เพื่อจำกัด 3 เล่มต่อบัญชี ระยะเวลา 7 วันต่อเล่ม คืนแล้วลบรายการทันที เมื่อครบกำหนดช่องยืมจะว่างอัตโนมัติและรายการหมดอายุจะถูกล้างเมื่อระบบรับคำขอถัดไป</li>
          <li>รายการคลิปแสดงรูปปกจาก YouTube เมื่อกดเล่น ระบบจึงโหลดตัวเล่นของ YouTube หรือวิดีโอจาก VOA ตามที่เลือก คลิปที่กดเก็บในเครื่องอยู่ในเบราว์เซอร์ของเครื่องนั้นและกดลบได้จากหน้าคลิป</li>
          <li>เมื่อเปิด PDF จากสำนักพิมพ์ภายนอก เบราว์เซอร์อาจเชื่อมต่อกับเว็บไซต์ของผู้จัดทำโดยตรง เว็บไม่ส่งรหัสสมาชิกไปกับคำขอนั้น หากเลือก PDF ที่มีอยู่ในเครื่อง ระบบตรวจฉบับและเปิดอ่านบนอุปกรณ์ โดยไม่อัปโหลดไฟล์</li>
          <li>เมื่อกดถาม Mr.Pete หรือขอคำแนะนำ AI เว็บส่งข้อความของแบบฝึกหรือบทสนทนาล่าสุดไม่เกิน 12 ข้อความ สรุปการเรียน และความจำที่คุณตั้งไว้ เช่น ชื่อเล่น เป้าหมาย บันทึก และหัวข้อก่อนหน้า ผ่าน 9Router ไปยัง NVIDIA NIM ผู้ให้บริการมีนโยบายข้อมูลของตนเอง อย่าส่งข้อมูลลับ</li>
          <li>แชตหลักเก็บ 40 ข้อความล่าสุดในเบราว์เซอร์ แยกตามบัญชี เมื่อเข้าสู่ระบบ ชื่อเล่น เป้าหมาย วิธีสอนและบันทึกที่ตั้งใน Mr.Pete รวมถึงหัวข้อและประโยคที่เก็บจะซิงก์กับความคืบหน้า ปิดการจำหัวข้อและประโยคแยกกัน หรือลบรายการได้ในหน้าความจำของ Mr.Pete</li>
          <li>ถ้าเลือกซ้อมชั่วคราว เว็บจะส่งเฉพาะข้อความรอบนี้ให้ AI โดยไม่แนบความจำและไม่บันทึกไว้ในแชตหลัก ตัวนับส่วนกลางใช้รหัสแยกตามบัญชีและวัน เก็บเฉพาะรหัส วันที่ และจำนวนคำขอที่รับ เวลาไทยวันละ 80 ครั้ง รวมคำขอที่ส่งแล้วแต่ผู้ให้บริการไม่ตอบ ล้างตัวนับวันเก่าเมื่อมีการส่งคำขอในวันถัดไป ไม่เก็บข้อความหรือเสียงไว้ในตารางนับครั้ง</li>
          <li>แบบฝึกเล่าเรื่องและตอบลูกค้าเก็บเสียงอัดไว้ชั่วคราวเฉพาะในหน้านั้น ไม่มีการส่งเสียงให้ AI การดูคำศัพท์พื้นฐานใช้พจนานุกรมที่มากับแอป เพลงประกอบและเสียงโฟกัสโหลดจากเว็บนี้เมื่อเปิดฟัง หากเปิดไฟล์เสียงโฟกัสไม่ได้ แอปจะลองสตรีมไฟล์จาก Google Drive ผ่านตัวกลาง</li>
          <li>ลบบัญชีและข้อมูลทั้งหมดบนเซิร์ฟเวอร์ได้เองที่หน้าบัญชี (ลบถาวร) และส่งออกความคืบหน้าเป็นไฟล์ได้ก่อนลบ</li>
          <li>ไม่ขาย ไม่แชร์ และไม่ใช้ข้อมูลเพื่อโฆษณา</li>
        </ul>
      </section>
      <section className="acc-card">
        <h2>📄 ข้อตกลงการใช้งาน</h2>
        <ul className="acc-facts">
          <li>Early Bird เป็นแอปฝึกภาษาอังกฤษด้วยตัวเอง ไม่ใช่เว็บไซต์ทางการของมหาวิทยาลัย และไม่รับรองผลสอบหรือผลการพิจารณาทุน</li>
          <li>ยกเลิกการเชื่อม Notion ได้ทุกเมื่อในหน้าบัญชี หรือถอนสิทธิ์ได้ใน Notion → Settings → Connections</li>
          <li>ลบข้อมูลในเครื่องได้ที่ ตั้งค่า → สำรองข้อมูล → ล้างข้อมูล</li>
        </ul>
      </section>
    </div>
  );
}

/** Admin dashboard: counts only. The data access itself is enforced by Firestore rules, not by this page. */
export function AdminPage() {
  const [rows, setRows] = useState<MemberRow[] | 'loading' | 'signedout' | 'denied' | 'error'>('loading');
  useEffect(() => { loadMembers().then(setRows).catch(() => setRows('error')); }, []);
  if (rows === 'loading') return <div className="center pad">กำลังโหลด…</div>;
  if (typeof rows === 'string') return (
    <div className="gate"><section className="gate-card">
      <p className="gate-badge">🔒 แดชบอร์ดผู้ดูแล</p>
      <h1 className="gate-h">{rows === 'signedout' ? 'ต้องเข้าสู่ระบบก่อน' : rows === 'denied' ? 'บัญชีนี้ไม่มีสิทธิ์ดู' : 'โหลดข้อมูลไม่สำเร็จ'}</h1>
      {rows === 'signedout' ? <GoogleButton after={() => location.reload()} /> : <button className="acc-google" onClick={() => go('/')}>กลับหน้าวันนี้</button>}
    </section></div>
  );
  const s = memberStats(rows, bangkokDay(Date.now()));
  const max = Math.max(1, ...s.byDay.map((d) => d.n));
  return (
    <div className="admin">
      <h1 className="sb-page-h">แดชบอร์ดผู้ดูแล</h1>
      <p className="sb-page-sub">ตัวเลขรวมเท่านั้น ไม่มีข้อมูลส่วนตัวของสมาชิก</p>
      <ul className="sb-stickers adm-stats">
        <li className="sk"><span className="sk-emoji" aria-hidden="true">👥</span><b>{s.total}</b><small>สมาชิกทั้งหมด</small></li>
        <li className="sk"><span className="sk-emoji" aria-hidden="true">🌱</span><b>{s.newToday}</b><small>สมัครวันนี้</small></li>
        <li className="sk"><span className="sk-emoji" aria-hidden="true">🔥</span><b>{s.active7}</b><small>active 7 วัน</small></li>
      </ul>
      <section className="acc-card adm-chart">
        <h2>📈 สมัครใหม่รายวัน (30 วัน)</h2>
        <svg viewBox="0 0 300 120" role="img" aria-label={`สมัครใหม่ 30 วันล่าสุด รวม ${s.byDay.reduce((a, d) => a + d.n, 0)} คน`}>
          {s.byDay.map((d, i) => {
            const h = (d.n / max) * 96;
            return <g key={d.day}><rect x={i * 10 + 1} y={104 - h} width={8} height={Math.max(h, d.n ? 2 : 0.6)} rx={2}><title>{`${d.day}: ${d.n} คน`}</title></rect></g>;
          })}
          <line x1="0" y1="104.5" x2="300" y2="104.5" />
          <text x="0" y="118">{s.byDay[0].day.slice(5)}</text><text x="300" y="118" textAnchor="end">{s.byDay[29].day.slice(5)}</text><text x="300" y="10" textAnchor="end">สูงสุด {max}</text>
        </svg>
      </section>
    </div>
  );
}
