// Account and personal details: sign-in is handled by Firebase (no password ever reaches us);
// the personal form below is saved in this browser only.
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { useStore } from './store';
import { exportAll } from './db';
import { todayISO } from './dates';
import { accountReady, FREE_DAYS, finishSignInLink, sendSignInLink, signInWithGoogle, signOutNow, watchUser } from './membership';
import { Back, go } from './ui';
import { marco } from './pics';
import { PATH } from './path';
import type { Me } from './types';

const EMPTY_ME: Me = { university: '', major: '', year: '', goal: '' };

async function downloadBackup() {
  const blob = new Blob([await exportAll()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `early-bird-backup-${todayISO()}.json`; a.click();
}

function SignIn() {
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

  if (!accountReady) return <p className="acc-note">🔧 ระบบล็อกอินยังไม่เปิด ผู้ดูแลต้องตั้งค่าก่อน ระหว่างนี้แอปใช้ได้ครบทุกอย่าง ความคืบหน้าเก็บในเครื่องนี้</p>;
  if (user) return (
    <div className="acc-in">
      <p>✅ เข้าสู่ระบบแล้ว{user.email && <> ด้วย <b>{user.email}</b></>}</p>
      <button onClick={() => run(signOutNow, 'ออกจากระบบแล้ว')} disabled={busy}>ออกจากระบบ</button>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
  return (
    <div className="acc-sign">
      <button className="acc-google" disabled={busy} onClick={() => run(signInWithGoogle, 'เข้าสู่ระบบแล้ว')}>
        <span aria-hidden="true">🔑</span>เข้าสู่ระบบด้วย Google
      </button>
      <p className="acc-or">หรือรับลิงก์ทางอีเมล ไม่ต้องตั้งรหัสผ่าน</p>
      <form className="acc-mail" onSubmit={(e) => { e.preventDefault(); if (email) run(() => sendSignInLink(email), `ส่งลิงก์ไปที่ ${email} แล้ว เปิดอีเมลแล้วกดลิงก์ได้เลย`); }}>
        <label htmlFor="acc-email" className="sr">อีเมล</label>
        <input id="acc-email" type="email" required autoComplete="email" placeholder="อีเมลของคุณ" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit" disabled={busy}>✉️ ส่งลิงก์</button>
      </form>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}

export function AccountPage() {
  const { s, setSettings } = useStore();
  const me = { ...EMPTY_ME, ...s.me };
  const set = (patch: Partial<Me>) => setSettings({ me: { ...me, ...patch } });
  const [saved, setSaved] = useState(false);
  return (
    <div className="acc">
      <Back to="/more" />
      <h1 className="sb-page-h">บัญชีของฉัน</h1>

      <section className="acc-card acc-login">
        <h2>👤 เข้าสู่ระบบ</h2>
        <SignIn />
        <ul className="acc-facts">
          <li>🔒 เราไม่เห็นและไม่เก็บรหัสผ่าน Google หรือลิงก์อีเมลเป็นคนยืนยันตัวตนให้</li>
          <li>📊 เซิร์ฟเวอร์เก็บแค่ 3 อย่าง: รหัสสมาชิก วันที่สมัคร และจำนวนวันที่เข้ามาเรียน</li>
          <li>🙈 ไม่ต้องล็อกอินก็เรียนได้ครบทุกบท</li>
        </ul>
      </section>

      <section className="acc-card acc-me">
        <h2>📝 ข้อมูลส่วนตัว</h2>
        <p className="acc-note">เก็บในเบราว์เซอร์เครื่องนี้เท่านั้น ไม่ส่งขึ้นเซิร์ฟเวอร์</p>
        <form onSubmit={(e) => { e.preventDefault(); setSaved(true); setTimeout(() => setSaved(false), 2000); }}>
          <label className="acc-field">ชื่อเล่นหรือชื่อที่อยากให้เรียก<input value={s.name} autoComplete="nickname" onChange={(e) => setSettings({ name: e.target.value })} /></label>
          <label className="acc-field">มหาวิทยาลัย<input value={me.university} autoComplete="organization" onChange={(e) => set({ university: e.target.value })} /></label>
          <label className="acc-field">สาขา<input value={me.major} onChange={(e) => set({ major: e.target.value })} /></label>
          <label className="acc-field">ชั้นปี<select value={me.year} onChange={(e) => set({ year: e.target.value })}><option value="">ยังไม่เลือก</option><option value="pre">ก่อนเข้าปี 1</option><option value="1">ปี 1</option><option value="2">ปี 2</option><option value="3">ปี 3</option><option value="4">ปี 4</option></select></label>
          <label className="acc-field">เป้าหมาย<textarea rows={3} value={me.goal} placeholder="เช่น ได้ IELTS 6.5 ก่อนปิดเทอม" onChange={(e) => set({ goal: e.target.value })} /></label>
          <button type="submit" className="acc-save">{saved ? '✅ บันทึกในเครื่องแล้ว' : 'บันทึก'}</button>
        </form>
      </section>

      <section className="acc-card acc-warn" role="note">
        <h2>⚠️ ข้อมูลอยู่ในเครื่องนี้เท่านั้น</h2>
        <p>ถ้าล้างข้อมูลเบราว์เซอร์ เปลี่ยนเครื่อง หรือใช้โหมดไม่ระบุตัวตน ข้อมูลส่วนตัวและความคืบหน้าจะหายหมด ล็อกอินก็กู้คืนให้ไม่ได้ เพราะเราไม่ได้เก็บไว้</p>
        <button className="acc-backup" onClick={downloadBackup}>💾 ส่งออกไฟล์สำรอง</button>
        <p className="acc-note">ได้ไฟล์ .json เก็บไว้ในไดรฟ์ นำกลับเข้ามาได้ที่ เพิ่มเติม → ตั้งค่า → สำรองข้อมูล → Import</p>
      </section>
    </div>
  );
}

function GoogleButton({ after }: { after?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <>
      <button className="acc-google" disabled={busy} onClick={async () => {
        setBusy(true); setErr('');
        try { await signInWithGoogle(); after?.(); } catch { setErr('ยังเข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง'); } finally { setBusy(false); }
      }}><span aria-hidden="true">🔑</span>{busy ? 'กำลังเปิดหน้าต่าง Google…' : 'เข้าสู่ระบบด้วย Google'}</button>
      {err && <p role="status" className="acc-err">{err}</p>}
    </>
  );
}

/** First visit: invite sign-in and Notion before the first lesson; trying the free days first stays one tap away. */
export function WelcomePage() {
  const { setSettings } = useStore();
  const done = () => setSettings({ welcomed: true });
  return (
    <div className="welcome">
      <section className="wel-hero">
        <span className="sb-tape sb-tape-l" aria-hidden="true" /><span className="sb-tape sb-tape-r" aria-hidden="true" />
        <img className="wel-marco" src={marco('wow')} alt="" width={120} height={120} />
        <p className="wel-kicker">ยินดีต้อนรับ 👋</p>
        <h1 className="wel-title">เรียนอังกฤษ<br />วันละ 1 บท</h1>
        <p className="wel-sub">{PATH.length} วัน ไล่จาก A2 ถึง C1 · ไม่ต้องเลือกเอง เปิดมาแล้วรู้เลยว่าวันนี้เรียนอะไร</p>
      </section>

      <ol className="wel-steps">
        <li className="wel-step wel-google">
          <p className="wel-step-h"><span className="wel-num">1</span>เข้าสู่ระบบด้วย Google</p>
          <p className="wel-step-p">เรียนครบทุกบท นับวันติดกันให้ ไม่ต้องตั้งรหัสผ่าน</p>
          {accountReady ? <GoogleButton after={done} /> : <p className="acc-note">🔧 ระบบล็อกอินยังไม่เปิด</p>}
          <button className="link wel-mail" onClick={() => { done(); go('/account'); }}>ใช้อีเมลแทน →</button>
        </li>
        <li className="wel-step wel-notion">
          <p className="wel-step-h"><span className="wel-num">2</span>เชื่อม Notion <small>ไม่บังคับ</small></p>
          <p className="wel-step-p">📒 เก็บบันทึกว่าเรียนวันไหน ได้กี่คะแนน ไว้แนบตอนยื่นทุน</p>
          <button className="wel-soon" disabled>🛠️ กำลังทำ เปิดเร็ว ๆ นี้</button>
        </li>
      </ol>

      <button className="sb-all wel-try" onClick={done}>ลองเรียนก่อน {FREE_DAYS} วันแรก →</button>
      <p className="wel-fine">🔒 เราไม่เห็นและไม่เก็บรหัสผ่าน · ข้อมูลส่วนตัวเก็บในเครื่องคุณเท่านั้น</p>
    </div>
  );
}

/** Shown in place of a lesson past the free days until the learner signs in. */
export function LoginGate({ day, checking }: { day: number; checking: boolean }) {
  return (
    <div className="gate">
      <Back to="/" />
      <section className="gate-card">
        <span className="sb-tape sb-tape-l" aria-hidden="true" />
        <img className="gate-marco" src={marco('calm')} alt="" width={96} height={96} />
        {checking ? <p className="gate-h">กำลังตรวจสอบการเข้าสู่ระบบ…</p> : <>
          <p className="gate-badge">🎉 เรียนฟรีครบ {FREE_DAYS} วันแล้ว</p>
          <h1 className="gate-h">วันที่ {day} ต้องเข้าสู่ระบบก่อน</h1>
          <p className="gate-p">เข้าสู่ระบบครั้งเดียว แล้วเรียนต่อได้ครบ {PATH.length} วัน ความคืบหน้าเดิมยังอยู่ครบ</p>
          {accountReady ? <GoogleButton /> : <p className="acc-note">🔧 ระบบล็อกอินยังไม่เปิด</p>}
          <button className="link wel-mail" onClick={() => go('/account')}>ใช้อีเมลแทน →</button>
        </>}
      </section>
    </div>
  );
}
