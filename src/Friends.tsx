// Friends page: turn sharing on, share your code, answer requests, and see friends ranked by this week's study.
import { useEffect, useMemo, useState } from 'react';
import { useStore } from './store';
import { useSignedIn, accountReady } from './membership';
import { answerRequest, deleteProfile, isCode, loadFriends, ranked, removeFriend, saveProfile, sendRequest, type Friend, type Profile, type Request } from './friendsApi';
import { companionName, companionId, avatarSrc } from './avatars';
import { grownPoints, petLevel } from './petCare';
import { studyDays, studyStreak } from './streak';
import { addDays, todayISO } from './dates';
import { go } from './ui';

function useMyProfile(): Omit<Profile, 'code'> {
  const { p, s } = useStore();
  return useMemo(() => {
    const days = studyDays(p), today = todayISO();
    const monday = addDays(today, -((new Date(`${today}T00:00:00`).getDay() + 6) % 7));
    return {
      name: (s.name || 'นักเรียน').slice(0, 20), avatar: companionId(s.avatar), cefr: p.placement?.at(-1)?.level ?? '',
      petLevel: petLevel(grownPoints(p)).level, petName: (p.pet?.name || companionName(s.avatar) || '').slice(0, 20),
      streak: studyStreak(p).current, week: days.filter((d) => d >= monday && d <= today).length, xp: Math.max(0, Math.round(p.xp)),
    };
  }, [p, s.name, s.avatar]);
}

export function FriendsPage() {
  const { s, setSettings } = useStore();
  const signed = useSignedIn();
  const mine = useMyProfile();
  const [data, setData] = useState<{ incoming: Request[]; outgoing: Request[]; friends: Friend[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [code, setCode] = useState('');

  const refresh = () => loadFriends().then(setData).catch(() => setMsg('โหลดรายชื่อเพื่อนไม่สำเร็จ ลองใหม่อีกครั้ง'));
  useEffect(() => {
    if (signed !== true || !s.friendsOn) return;
    saveProfile(mine, s.friendCode).then((c) => { if (c !== s.friendCode) setSettings({ friendCode: c }); }).catch(() => {});
    refresh();
  }, [signed, s.friendsOn]);

  const turnOn = async () => {
    setBusy(true); setMsg('');
    try { const c = await saveProfile(mine); setSettings({ friendsOn: true, friendCode: c }); }
    catch { setMsg('เปิดไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); }
    setBusy(false);
  };
  const turnOff = async () => {
    if (!confirm('ปิดระบบเพื่อน? โปรไฟล์และรหัสเพื่อนจะถูกลบจากเซิร์ฟเวอร์ เพื่อนจะไม่เห็นข้อมูลคุณอีก')) return;
    setBusy(true);
    await deleteProfile(s.friendCode).catch(() => {});
    setSettings({ friendsOn: false, friendCode: undefined }); setData(null); setBusy(false);
  };
  const add = async () => {
    const c = code.trim().toUpperCase();
    if (!isCode(c)) { setMsg('รหัสเพื่อนมี 6 ตัว เป็นตัวอักษรอังกฤษกับตัวเลข'); return; }
    setBusy(true);
    const r = await sendRequest(c, { name: mine.name, avatar: mine.avatar }).catch(() => 'error' as const);
    setMsg(r === 'sent' ? '✅ ส่งคำขอแล้ว รอเพื่อนกดรับ' : r === 'nocode' ? 'ไม่พบรหัสนี้' : r === 'self' ? 'นี่เป็นรหัสของคุณเอง' : 'ส่งไม่สำเร็จ ลองใหม่อีกครั้ง');
    if (r === 'sent') { setCode(''); refresh(); }
    setBusy(false);
  };
  const answer = async (r: Request, ok: boolean) => { setBusy(true); await answerRequest(r, ok).catch(() => setMsg('ทำรายการไม่สำเร็จ')); await refresh(); setBusy(false); };
  const remove = async (f: Friend) => { if (!confirm(`ลบ ${f.profile?.name ?? 'เพื่อนคนนี้'} ออกจากรายชื่อ? เขาจะไม่เห็นข้อมูลของคุณอีก`)) return; await removeFriend(f.uid); refresh(); };
  const copy = () => { navigator.clipboard?.writeText(s.friendCode ?? '').then(() => setMsg('📋 คัดลอกรหัสแล้ว')); };

  const head = <><h1 className="sb-page-h">เพื่อน</h1><p className="sb-page-sub">แอดเพื่อนด้วยรหัส 6 ตัว แล้วดูกันว่าสัปดาห์นี้ใครเรียนสม่ำเสมอที่สุด</p><button className="camp-quiet" onClick={()=>go('/couple')}>เรียนเป็นคู่ · ห้องส่วนตัวสองคน</button></>;
  if (!accountReady) return <div className="fr">{head}<p className="pet-empty">ระบบบัญชียังไม่เปิดใช้</p></div>;
  if (signed === null) return <div className="fr">{head}<p className="center pad">กำลังตรวจบัญชี…</p></div>;
  if (!signed) return <div className="fr">{head}<section className="pt-card"><p>ต้องเข้าสู่ระบบก่อนถึงจะแอดเพื่อนได้</p><button className="primary" onClick={() => go('/account')}>เข้าสู่ระบบ</button></section></div>;
  if (!s.friendsOn) return (
    <div className="fr">{head}
      <section className="pt-card fr-optin">
        <h2>🤝 เปิดใช้ระบบเพื่อน</h2>
        <p>เมื่อเปิด เพื่อนที่คุณกดรับแล้วเท่านั้นจะเห็นข้อมูลเหล่านี้:</p>
        <ul className="fr-shares">
          <li>{avatarSrc(mine.avatar) ? <img src={avatarSrc(mine.avatar)!} alt="" width={28} height={28} /> : '🐾'} ชื่อเล่น <b>{mine.name}</b> และอวาตาร์</li>
          <li>🏅 ระดับภาษา {mine.cefr || '(ยังไม่วัด)'} · 🐾 สัตว์เลี้ยง Lv.{mine.petLevel}</li>
          <li>⭐ สัปดาห์นี้ {mine.week}/7 วัน · XP {mine.xp}</li>
        </ul>
        <p className="acc-note">ไม่แชร์อีเมล ชื่อจริง คะแนนรายบท หรือคำตอบ · ปิดเมื่อไหร่ ข้อมูลบนเซิร์ฟเวอร์ถูกลบทันที</p>
        {!s.name && <p className="acc-note">💡 ตั้งชื่อเล่นได้ที่ <button className="link" onClick={() => go('/account')}>หน้าบัญชี</button> ไม่งั้นจะแสดงเป็น “นักเรียน”</p>}
        <button className="primary" disabled={busy} onClick={turnOn}>{busy ? 'กำลังเปิด…' : 'เปิดใช้และรับรหัสเพื่อน'}</button>
        {msg && <p className="fr-msg">{msg}</p>}
      </section>
    </div>
  );

  const list = data ? ranked(data.friends) : [];
  return (
    <div className="fr">{head}
      <div className="fr-layout">
        <div>
          <section className="pt-card fr-code">
            <p>รหัสเพื่อนของคุณ</p>
            <button className="fr-code-big" onClick={copy} aria-label={`รหัสเพื่อน ${s.friendCode} แตะเพื่อคัดลอก`}>{s.friendCode ?? '······'}</button>
            <small className="muted">ส่งรหัสนี้ให้เพื่อน แตะเพื่อคัดลอก</small>
          </section>
          <section className="pt-card fr-add">
            <h2>➕ แอดเพื่อน</h2>
            <form onSubmit={(e) => { e.preventDefault(); add(); }}>
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="รหัส 6 ตัว" maxLength={6} autoCapitalize="characters" aria-label="รหัสเพื่อน" />
              <button className="primary" disabled={busy || code.length !== 6}>ส่งคำขอ</button>
            </form>
            {msg && <p className="fr-msg">{msg}</p>}
          </section>
          {!!data?.incoming.length && (
            <section className="pt-card fr-req">
              <h2>📬 คำขอเป็นเพื่อน</h2>
              <ul>{data.incoming.map((r) => (
                <li key={r.id}><Face avatar={r.avatar} /><b>{r.name}</b>
                  <span className="fr-req-btns"><button className="primary" disabled={busy} onClick={() => answer(r, true)}>รับ</button><button disabled={busy} onClick={() => answer(r, false)}>ไม่รับ</button></span></li>
              ))}</ul>
            </section>
          )}
          {!!data?.outgoing.length && <p className="small muted">⏳ รอเพื่อนตอบรับ {data.outgoing.length} คำขอ</p>}
          <button className="link fr-off" disabled={busy} onClick={turnOff}>ปิดระบบเพื่อนและลบโปรไฟล์</button>
        </div>

        <section className="fr-board" aria-labelledby="board-h">
          <h2 id="board-h">🏆 อันดับสัปดาห์นี้</h2>
          <ol>
            {ranked([{ uid: 'me', profile: { ...mine, code: '' } }, ...list]).map((f, i) => (
              <li key={f.uid} className={f.uid === 'me' ? 'me' : ''}>
                <span className="fr-rank">{f.profile ? i + 1 : '–'}</span>
                <Face avatar={f.profile?.avatar} />
                {f.profile ? (
                  <span className="fr-who">
                    <b>{f.uid === 'me' ? `${f.profile.name} (ฉัน)` : f.profile.name}</b>
                    <small>{f.profile.cefr && <span className={`fr-cefr lv-${f.profile.cefr}`}>{f.profile.cefr}</span>} 🐾 {f.profile.petName} Lv.{f.profile.petLevel} · XP {f.profile.xp}</small>
                  </span>
                ) : <span className="fr-who"><b>รอเพื่อนยืนยัน</b><small>เห็นข้อมูลเมื่อเพื่อนรับคำขอแล้ว</small></span>}
                {f.profile && <span className="fr-nums"><span title="สัปดาห์นี้">⭐ {f.profile.week}/7</span><span title="เลเวลสัตว์เลี้ยง">🐾 Lv.{f.profile.petLevel}</span></span>}
                {f.uid !== 'me' && <button className="link fr-x" aria-label="ลบเพื่อน" onClick={() => remove(f as Friend)}>✕</button>}
              </li>
            ))}
          </ol>
          {data && !data.friends.length && <p className="pet-empty">ยังไม่มีเพื่อน ส่งรหัสของคุณให้เพื่อน หรือใส่รหัสของเพื่อนทางซ้าย</p>}
          {!data && <p className="center pad">กำลังโหลด…</p>}
        </section>
      </div>
    </div>
  );
}

function Face({ avatar }: { avatar?: string }) {
  const src = avatarSrc(avatar);
  return src ? <img className="fr-face" src={src} alt="" width={44} height={44} /> : <span className="fr-face fr-face-empty" aria-hidden="true">🐾</span>;
}
