import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTheme } from './useTheme';
import { useStore, level } from './store';
const DailyPage = lazy(() => import('./pages').then((m) => ({ default: m.DailyPage })));
const PlanPage = lazy(() => import('./pages').then((m) => ({ default: m.PlanPage })));
const CalendarPage = lazy(() => import('./pages').then((m) => ({ default: m.CalendarPage })));
const SettingsPage = lazy(() => import('./pages').then((m) => ({ default: m.SettingsPage })));
const AdvisorPage = lazy(() => import('./AdvisorPage').then((m) => ({ default: m.AdvisorPage })));
const B2Page = lazy(() => import('./B2Page').then((m) => ({ default: m.B2Page })));
const MockPage = lazy(() => import('./B2Page').then((m) => ({ default: m.MockPage })));
const PortfolioPage = lazy(() => import('./Portfolio').then((m) => ({ default: m.PortfolioPage })));
const TodayPage = lazy(() => import('./Today').then((m) => ({ default: m.TodayPage })));
const PathPage = lazy(() => import('./Today').then((m) => ({ default: m.PathPage })));
const MorePage = lazy(() => import('./Today').then((m) => ({ default: m.MorePage })));
const AccountPage = lazy(() => import('./Account').then((m) => ({ default: m.AccountPage })));
const NotionDonePage = lazy(() => import('./Account').then((m) => ({ default: m.NotionDonePage })));
const AdminPage = lazy(() => import('./Account').then((m) => ({ default: m.AdminPage })));
const PrivacyPage = lazy(() => import('./Account').then((m) => ({ default: m.PrivacyPage })));
import { MeBadge } from './MeBadge';
import { Ticker, useSpotlight, useTilt } from './fx';
const Palette = lazy(() => import('./Palette'));
const TutorPage = lazy(() => import('./Tutor').then((m) => ({ default: m.TutorPage })));
import { NotionAutoLog } from './NotionAutoLog';
const GamesHub = lazy(() => import('./Games').then((m) => ({ default: m.GamesHub })));
const GamePage = lazy(() => import('./Games').then((m) => ({ default: m.GamePage })));
const ToeicHome = lazy(() => import('./ToeicMock').then((m) => ({ default: m.ToeicHome })));
const ToeicExam = lazy(() => import('./ToeicMock').then((m) => ({ default: m.ToeicExam })));
const FriendsPage = lazy(() => import('./Friends').then((m) => ({ default: m.FriendsPage })));
const PetPage = lazy(() => import('./Pet').then((m) => ({ default: m.PetPage })));
const PlacementPage = lazy(() => import('./Placement').then((m) => ({ default: m.PlacementPage })));
const ClipPage = lazy(() => import('./Clip').then((m) => ({ default: m.ClipPage })));
const ClipsPage = lazy(() => import('./Clip').then((m) => ({ default: m.ClipsPage })));
const EpisodePage = lazy(() => import('./Episode').then((m) => ({ default: m.EpisodePage })));
const CoursePage = lazy(() => import('./Course').then((m) => ({ default: m.CoursePage })));
const UnitPlayer = lazy(() => import('./Course').then((m) => ({ default: m.UnitPlayer })));
const LessonPlayer = lazy(() => import('./Lesson').then((m) => ({ default: m.LessonPlayer })));
const SpeakHub = lazy(() => import('./Speak').then((m) => ({ default: m.SpeakHub })));
const Survival = lazy(() => import('./Speak').then((m) => ({ default: m.Survival })));
const Calm = lazy(() => import('./Speak').then((m) => ({ default: m.Calm })));
const VoiceProgress = lazy(() => import('./Speak').then((m) => ({ default: m.VoiceProgress })));
const InterviewRoom = lazy(() => import('./Interview').then((m) => ({ default: m.InterviewRoom })));
import { TUTOR_API } from './audio';
const Builder = lazy(() => import('./Builder').then((m) => ({ default: m.Builder })));
const VideosPage = lazy(() => import('./Videos').then((m) => ({ default: m.VideosPage })));
const VideoPage = lazy(() => import('./Videos').then((m) => ({ default: m.VideoPage })));
const VocabPage = lazy(() => import('./Videos').then((m) => ({ default: m.VocabPage })));
const LearnPage = lazy(() => import('./Learn').then((m) => ({ default: m.LearnPage })));
const QuickRun = lazy(() => import('./QuickRun').then((m) => ({ default: m.QuickRun })));
import { Disclaimer, celebrate, go } from './ui';
import { reducedMotion } from './motion';
import { useStudyTimer } from './studyTimer';
import { Season, Snow } from './SeasonDecor';
import { SoundStatus } from './FocusSound';
const Library = lazy(() => import('./Library').then(m => ({ default: m.Library })));
const Reader = lazy(() => import('./Reader').then(m => ({ default: m.Reader })));
const Words = lazy(() => import('./Words').then(m => ({ default: m.Words })));
const Shift = lazy(() => import('./Shift').then(m => ({ default: m.Shift })));
import { startMemberSync } from './membership';

export const APP_NAME = 'Early Bird';

function useHash() {
  const [h, setH] = useState(location.hash.slice(1) || '/');
  useEffect(() => {
    const f = () => {
      setH(location.hash.slice(1) || '/'); window.scrollTo(0, 0);
      const still = reducedMotion();
      document.querySelector('main.wrap')?.animate(
        still ? [{ opacity: 0 }, { opacity: 1 }]
          : document.documentElement.dataset.look === '3d' ? [{ opacity: 0, transform: 'perspective(1200px) rotateX(-10deg) translateY(28px) scale(.97)' }, { opacity: 1, transform: 'none' }]
          : [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
        { duration: still ? 150 : 420, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    };
    addEventListener('hashchange', f); return () => removeEventListener('hashchange', f);
  }, []);
  return h;
}

/** Level chip that floats every real XP gain above the header, and celebrates once when the level goes up. */
function XpChip({ xp }: { xp: number }) {
  const prev = useRef(xp);
  const [gain, setGain] = useState<{ n: number; up: number | null; id: number } | null>(null);
  useEffect(() => {
    const before = prev.current; prev.current = xp;
    if (xp <= before) { setGain(null); return; }
    const up = level(xp) > level(before) ? level(xp) : null;
    setGain({ n: xp - before, up, id: Date.now() });
    if (up) celebrate();
    const t = setTimeout(() => setGain(null), up ? 3200 : 1800);
    return () => clearTimeout(t);
  }, [xp]);
  return (
    <>
      <span className={`lv ${gain ? 'bump' : ''}`} key={`lv${gain?.id ?? ''}`}>Lv.{level(xp)} · <Ticker value={xp} id="xp" /> XP</span>
      {gain && <div className={`xp-toast ${gain.up ? 'level-up' : ''}`} key={gain.id} role="status">
        <span>+{gain.n} XP</span>{gain.up && <b>เลเวลอัป! Lv.{gain.up}</b>}
      </div>}
    </>
  );
}

const TABS: { path: string; icon: string; label: string; match: string[] }[] = [
  { path: '', icon: '☀️', label: 'วันนี้', match: ['', 'ep', 'mock', 'clip'] },
  { path: 'path', icon: '📚', label: 'บทเรียน', match: ['path', 'b2', 'clips', 'toeic', 'games'] },
  { path: 'books', icon: '📖', label: 'ห้องสมุด', match: ['books', 'read', 'words'] },
  { path: 'shift', icon: '💬', label: 'ฝึกพูด', match: ['shift'] },
  { path: 'more', icon: '☰', label: 'เพิ่มเติม', match: [] },
];

export default function App() {
  const { ready, p, s, setSettings } = useStore();
  const h = useHash();
  const xmas = useTheme();
  useStudyTimer();
  useEffect(startMemberSync, []);
  useSpotlight();
  useTilt();
  const [pal, setPal] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable="true"]');
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); setPal((v) => !v); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  const [, a = '', b, c] = h.split('/');
  const route = a.replace(/[^a-z-]/g, '') || 'home';
  useEffect(() => { document.documentElement.dataset.route = route; }, [route]);
  if (!ready) return <div className="center pad">กำลังโหลด…</div>;
  let page;
  switch (a) {
    case '': page = <TodayPage />; break;
    case 'path': page = <PathPage />; break;
    case 'books': page = <Library />; break;
    case 'read': page = <Reader id={b} start={c} />; break;
    case 'words': page = <Words />; break;
    case 'shift': page = <Shift id={b} />; break;
    case 'more': page = <MorePage />; break;
    case 'account': page = <AccountPage />; break;
    case 'notion-done': page = <NotionDonePage payload={h.slice('/notion-done/'.length)} />; break;
    case 'privacy': page = <PrivacyPage />; break;
    case 'admin': page = <AdminPage />; break;
    case 'run': page = <QuickRun />; break;
    case 'daily': page = <DailyPage />; break;
    case 'b2': page = <B2Page />; break;
    case 'portfolio': page = <PortfolioPage />; break;
    case 'ep': page = <EpisodePage key={b} id={b} />; break;
    case 'clip': page = <ClipPage key={b} id={b} />; break;
    case 'clips': page = <ClipsPage />; break;
    case 'placement': page = <PlacementPage />; break;
    case 'pet': page = <PetPage />; break;
    case 'friends': page = <FriendsPage />; break;
    case 'games': page = b ? <GamePage key={b} id={b} /> : <GamesHub />; break;
    case 'toeic': page = b ? <ToeicExam key={`${b}/${c}`} id={b} mode={(c?.split('?')[0] ?? 'full') as never} /> : <ToeicHome />; break;
    case 'mock': page = <MockPage key={b} id={b} />; break;
    case 'plan': page = <PlanPage />; break;
    case 'advisor': page = <AdvisorPage />; break;
    case 'course': page = c ? <UnitPlayer key={c} code={b} unitId={c} /> : <CoursePage key={b} code={b} />; break;
    case 'lesson': page = <LessonPlayer key={b} id={b} />; break;
    case 'calendar': page = <CalendarPage />; break;
    case 'speak': page = <SpeakHub key={b} step={b ? Number(b) : undefined} />; break;
    case 'interview': page = <InterviewRoom />; break;
    case 'builder': page = <Builder />; break;
    case 'survival': page = <Survival />; break;
    case 'calm': page = <Calm />; break;
    case 'voice-progress': page = <VoiceProgress />; break;
    case 'videos': page = <VideosPage />; break;
    case 'video': page = <VideoPage key={b} id={b} />; break;
    case 'vocab': page = <VocabPage />; break;
    case 'settings': page = <SettingsPage />; break;
    case 'learn': page = <LearnPage />; break;
    case 'tutor': page = <TutorPage temporary={b === 'quick'} />; break;
    default: page = <TodayPage />;
  }
  const tab = TABS.find((t) => t.match.includes(a)) ?? TABS[TABS.length - 1];
  const practice = ['read', 'words', 'shift'].includes(route);
  return (
    <>
      <header className="top">
        <button className="brand" onClick={() => go('/')}><span className="brand-mark" aria-hidden="true" />{APP_NAME}<small className="brand-sub">เรียนล่วงหน้า เอกอังกฤษ</small></button>
        <nav className="tabs-nav" aria-label="เมนูหลัก">
          {TABS.map((t) => <button key={t.path} className={tab === t ? 'on' : ''} aria-current={tab === t ? 'page' : undefined} onClick={() => go(`/${t.path}`)}><span aria-hidden="true">{t.icon}</span>{t.label}</button>)}
        </nav>
        <div className="top-tools">
          <button className="find-btn" onClick={() => setPal(true)} aria-label="ค้นหาด่วน" title="ค้นหาด่วน (⌘K หรือ /)"><span aria-hidden="true">🔍</span><kbd>⌘K</kbd></button>
          <button className={`snow-toggle ${xmas ? 'on' : ''}`} aria-pressed={xmas} aria-label={xmas ? 'ปิดหิมะและไฟคริสต์มาส' : 'เปิดหิมะและไฟคริสต์มาส'} title={xmas ? 'ปิดหิมะและไฟคริสต์มาส' : 'เปิดหิมะและไฟคริสต์มาส'} onClick={() => setSettings({ season: xmas ? 'off' : 'on' })}><span aria-hidden="true">❄️</span></button>
          <span className="sound-spot">
            <button className={`sound-toggle ${s.music ? 'on' : ''}`} aria-pressed={s.music} title={s.music ? 'ปิดเสียงประกอบ' : 'เปิดเสียงประกอบ'} onClick={() => setSettings({ music: !s.music })}>
              <span className="eq" aria-hidden="true"><i /><i /><i /></span><span className="sr">เสียงประกอบ</span>
            </button>

          </span>
          <MeBadge />
          <XpChip xp={p.xp} />
        </div>
        {xmas && <Season />}
      </header>
      <div className="fx-scroll" aria-hidden="true" />
      <div className="fx-bg" aria-hidden="true"><i /><i /><i /></div>
      {xmas && !practice && route !== 'tutor' && <Snow />}
      <SoundStatus practice={practice || route === 'home' || route === 'books'} />
      {pal && <Suspense fallback={null}><Palette onClose={() => setPal(false)} /></Suspense>}
      <NotionAutoLog />
      {TUTOR_API && !practice && !['books','tutor','more','account','privacy'].includes(route) && <button className="tutor-fab" onClick={() => { sessionStorage.setItem('eb-tutor-from', location.hash); go('/tutor'); }} title="ถาม Mr.Pete"><span className={route === 'home' ? 'pete-icon' : ''} aria-hidden="true">{route === 'home' ? '' : '🎓'}</span><b>ถาม Mr.Pete</b></button>}
      <main className="wrap"><div className="page-in" key={h}><Suspense fallback={<div className="center pad">กำลังโหลด…</div>}>{page}</Suspense></div></main>
      {!practice && <footer className="foot">
        <Disclaimer />
        <p>เตรียมตัวจากรายละเอียดหลักสูตร สาขาวิชาภาษาอังกฤษ (V.67.3), Year Plan 2570 และปฏิทินการศึกษา 2570 ที่มหาวิทยาลัยเผยแพร่ เนื้อหาจริงในห้องขึ้นกับอาจารย์ผู้สอน วันที่อาจเปลี่ยนตามประกาศของมหาวิทยาลัย</p>
        <p className="small">เว็บนี้ใช้ reCAPTCHA ป้องกันบอต ภายใต้<a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">นโยบายความเป็นส่วนตัว</a>และ<a href="https://policies.google.com/terms" target="_blank" rel="noreferrer">ข้อกำหนด</a>ของ Google</p>
      </footer>}
    </>
  );
}
