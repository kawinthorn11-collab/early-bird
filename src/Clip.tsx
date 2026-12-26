// A YouTube clip with our Thai study notes and a shadowing mode that pauses after each sentence for the learner to repeat it.
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useStore, addXp, markDone } from './store';
import { CLIPS, KINDS, clipById, clipDone, clipKey, mmss, type Clip, type ClipKind } from './clips';
import { todayISO } from './dates';
import { go } from './ui';
import { FoodEarned } from './Pet';

type YTPlayer = {
  playVideo(): void; pauseVideo(): void; seekTo(s: number, allow: boolean): void; getCurrentTime(): number;
  getPlayerState(): number; setPlaybackRate(r: number): void; destroy(): void;
};
type YTNamespace = { Player: new (el: HTMLElement, o: object) => YTPlayer };
const win = window as unknown as { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void };
let api: Promise<YTNamespace> | null = null;
const loadApi = () => (api ??= new Promise((ok) => {
  if (win.YT?.Player) return ok(win.YT);
  const prev = win.onYouTubeIframeAPIReady;
  win.onYouTubeIframeAPIReady = () => { prev?.(); ok(win.YT!); };
  if (!document.getElementById('yt-api')) { const s = document.createElement('script'); s.id = 'yt-api'; s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s); }
}));

const PLAYING = 1;
const RATES = [0.75, 1];

export function ClipPage({ id }: { id: string }) {
  const clip = clipById(id);
  if (!clip) return <div className="center pad"><p>ไม่พบคลิปนี้</p><button onClick={() => go('/clips')}>ดูคลิปทั้งหมด</button></div>;
  return <ClipView clip={clip} />;
}

function ClipView({ clip }: { clip: Clip }) {
  const { p, update } = useStore();
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [t, setT] = useState(0);
  const [shadow, setShadow] = useState(clip.kind !== 'teach');
  const [rate, setRate] = useState(1);
  const [wait, setWait] = useState(0);
  const pausedAt = useRef(-1);
  const resume = useRef<number>();
  const doneToday = clipDone(p, clip.id, todayISO());
  const cuts = clip.cuts;
  const line = Math.max(0, cuts.findIndex((c, i) => t >= c && t < (cuts[i + 1] ?? Infinity)));

  useEffect(() => {
    let gone = false;
    loadApi().then((YT) => {
      if (gone || !host.current) return;
      player.current = new YT.Player(host.current, {
        videoId: clip.id, host: 'https://www.youtube-nocookie.com',
        playerVars: { cc_load_policy: 1, cc_lang_pref: 'en', hl: 'en', rel: 0, playsinline: 1, modestbranding: 1 },
        events: { onReady: () => setReady(true) },
      });
    });
    return () => { gone = true; clearTimeout(resume.current); player.current?.destroy(); player.current = null; };
  }, [clip.id]);

  useEffect(() => {
    if (!ready) return;
    const iv = setInterval(() => {
      const pl = player.current; if (!pl) return;
      const now = pl.getCurrentTime(); setT(now);
      if (!shadow || pl.getPlayerState() !== PLAYING) return;
      const i = cuts.findIndex((c, k) => now >= c && now < (cuts[k + 1] ?? Infinity));
      const end = cuts[i + 1];
      if (i < 0 || end == null || now < end - 0.12 || pausedAt.current === i) return;
      pausedAt.current = i;
      pl.pauseVideo();
      const secs = Math.min(12, Math.max(1.5, ((end - cuts[i]) * 1.15) / rate));
      setWait(secs);
      resume.current = window.setTimeout(() => { setWait(0); player.current?.playVideo(); }, secs * 1000);
    }, 80);
    return () => clearInterval(iv);
  }, [ready, shadow, rate, cuts]);

  const seek = (s: number) => { clearTimeout(resume.current); setWait(0); pausedAt.current = -1; player.current?.seekTo(Math.max(0, s), true); player.current?.playVideo(); };
  const again = () => { const i = line; pausedAt.current = -1; seek(cuts[i]); };
  const step = (d: number) => seek(cuts[Math.min(cuts.length - 2, Math.max(0, line + d))]);
  const setSpeed = (r: number) => { setRate(r); player.current?.setPlaybackRate(r); };
  const finish = () => update((pp) => { if (!clipDone(pp, clip.id)) addXp(pp, 30); markDone(pp, clipKey(clip.id)); });
  const sec = clip.sections.reduce((k, s, i) => (t >= s.at ? i : k), 0);
  const k = KINDS[clip.kind];

  return (
    <article className={`clip kind-${clip.kind}`}>
      <button className="back" onClick={() => history.length > 1 ? history.back() : go('/clips')}>← กลับ</button>
      <p className="clip-chip"><span aria-hidden="true">{k.icon}</span>{k.th} · {clip.level} · {clip.minutes} นาที</p>
      <h1 className="clip-h">{clip.title_th}</h1>
      <p className="clip-src">จากช่อง <b>{clip.channel}</b> · {clip.title}</p>

      <div className="clip-layout">
        <div className="clip-main">
          <div className="clip-frame"><div ref={host} /></div>
          <div className="clip-ctrl" role="group" aria-label="ควบคุมคลิป">
            <button onClick={() => step(-1)} disabled={!ready} aria-label="ประโยคก่อนหน้า">⏮</button>
            <button onClick={again} disabled={!ready}>🔁 ซ้ำประโยคนี้</button>
            <button onClick={() => step(1)} disabled={!ready} aria-label="ประโยคถัดไป">⏭</button>
            <span className="clip-rate">{RATES.map((r) => <button key={r} className={rate === r ? 'on' : ''} aria-pressed={rate === r} onClick={() => setSpeed(r)}>{r}×</button>)}</span>
            <label className="clip-shadow"><input type="checkbox" checked={shadow} onChange={(e) => setShadow(e.target.checked)} /> หยุดให้พูดตามทุกประโยค</label>
          </div>
          <p className={`clip-wait ${wait ? 'on' : ''}`}>
            <span aria-live="polite">{wait ? <>🗣️ พูดตามเลย! เล่นต่อใน {wait.toFixed(0)} วินาที <button className="link" onClick={() => seek(cuts[line + 1] ?? t)}>ข้าม</button></> : ''}</span>
            {!wait && <>ประโยคที่ {line + 1} / {cuts.length - 1} · {mmss(t)}</>}
          </p>
          <p className="clip-about">{clip.about_th}</p>
          {clip.tips_th.length > 0 && <ul className="clip-tips">{clip.tips_th.map((x) => <li key={x}>{x}</li>)}</ul>}
          {doneToday && <FoodEarned emoji="🥛" th="นมคลิปฝึก" />}
          <button className={`clip-done ${doneToday ? 'is-done' : ''}`} onClick={finish} disabled={doneToday}>{doneToday ? '✅ วันนี้ฝึกคลิปนี้แล้ว' : `✔️ ${k.verb}ครบแล้ว (+30 XP)`}</button>
        </div>

        <aside className="clip-notes">
          <h2>คลิปนี้พูดถึงอะไรบ้าง</h2>
          <ol className="clip-secs">
            {clip.sections.map((s, i) => (
              <li key={s.at} className={i === sec ? 'now' : ''}>
                <button onClick={() => seek(s.at)} disabled={!ready}><span className="clip-at">{mmss(s.at)}</span><b>{s.title_th}</b></button>
                <p>{s.detail_th}</p>
              </li>
            ))}
          </ol>
          <h2>{clip.kind === 'song' ? 'คำศัพท์ในเพลง' : 'วลีที่ควรจด'}</h2>
          <ul className="clip-phrases">
            {clip.phrases.map((x) => <li key={x.en + x.at}><button onClick={() => seek(x.at - 0.3)} disabled={!ready}><b lang="en">{x.en}</b><span className="clip-at">{mmss(x.at)}</span></button><p>{x.th}</p></li>)}
          </ul>
          <p className="small muted">ซับภาษาอังกฤษแสดงในตัวเล่นของ YouTube (กดปุ่ม CC ถ้ายังไม่ขึ้น) โน้ตภาษาไทยเราเขียนเอง คลิปเป็นของช่องเจ้าของ</p>
        </aside>
      </div>
    </article>
  );
}

const ORDER: ClipKind[] = ['shadow', 'teach', 'song'];

export function ClipsPage() {
  const { p } = useStore();
  const [kind, setKind] = useState<ClipKind>('shadow');
  const list = CLIPS.filter((c) => c.kind === kind);
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const onTabKey = (e: ReactKeyboardEvent<HTMLButtonElement>, idx: number) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % ORDER.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + ORDER.length) % ORDER.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = ORDER.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setKind(ORDER[next]);
    tabsRef.current[next]?.focus();
  };
  return (
    <div className="clips">
      <h1 className="sb-page-h">คลิปฝึกจาก YouTube</h1>
      <p className="sb-page-sub">พูดตามทีละประโยค ดูคลิปสอน และร้องเพลง · มีโน้ตภาษาไทยบอกว่าแต่ละช่วงพูดอะไร</p>
      <div className="clip-tabs" role="tablist" aria-label="ประเภทคลิป">
        {ORDER.map((x, idx) => (
          <button
            key={x}
            ref={(el) => { tabsRef.current[idx] = el; }}
            id={`clip-tab-${x}`}
            role="tab"
            aria-selected={kind === x}
            aria-controls="clip-panel"
            tabIndex={kind === x ? 0 : -1}
            className={kind === x ? 'on' : ''}
            onClick={() => setKind(x)}
            onKeyDown={(e) => onTabKey(e, idx)}
          >
            {KINDS[x].icon} {KINDS[x].th} <small>{CLIPS.filter((c) => c.kind === x).length}</small>
          </button>
        ))}
      </div>
      <div id="clip-panel" role="tabpanel" aria-labelledby={`clip-tab-${kind}`}>
        <ul className="clip-grid">
          {list.map((c) => (
            <li key={c.id}>
              <button className="clip-card" onClick={() => go(`/clip/${c.id}`)}>
                <img src={`https://i.ytimg.com/vi/${c.id}/mqdefault.jpg`} alt="" loading="lazy" width={320} height={180} />
                <span className="clip-card-text"><small>{c.level} · {c.minutes} นาที · {c.channel}</small><b>{c.title_th}</b></span>
                {clipDone(p, c.id) && <span className="clip-card-done" aria-label="ฝึกแล้ว">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
