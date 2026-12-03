// Account and personal details: sign-in is handled by Firebase (no password ever reaches us);
// the personal form below is saved in this browser only.
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { useStore } from './store';
import { exportAll } from './db';
import { todayISO } from './dates';
import { accountReady, finishSignInLink, sendSignInLink, signInWithGoogle, signOutNow, watchUser } from './membership';
import { Back } from './ui';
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
