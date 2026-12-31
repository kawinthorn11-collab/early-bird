import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Icon, type SymbolName } from './Icon';
import { PetSidekick, PetStatusPill } from './Pet';
import { LoanDesk } from './LoanDesk';
import { useTheme } from './useTheme';
import { useStore, level, syncMessage } from './store';
import { ErrorBoundary } from './ErrorBoundary';
import { FocusFlowBar } from './StudyFocus';
const MemoryPage=lazy(()=>import('./MemoryPage'));
const CouplePage=lazy(()=>import('./CouplePage'));
const VoiceLab=lazy(()=>import('./VoiceLab'));
const LifePage=lazy(()=>import('./LifePage'));
const SkillPage=lazy(()=>import('./SkillPage'));
const DaySetup=lazy(()=>import('./DaySetup'));
const DayRunner=lazy(()=>import('./DayRunner'));
const DailyPage = lazy(() => import('./Speak').then((m) => ({ default: m.DailyPage })));
const CampusWords = lazy(() => import('./CampusWords'));
const PlanPage = lazy(() => import('./pages').then((m) => ({ default: m.PlanPage })));
const CalendarPage = lazy(() => import('./pages').then((m) => ({ default: m.CalendarPage })));
const SettingsPage = lazy(() => import('./SettingsPage'));
const AdvisorPage = lazy(() => import('./AdvisorPage').then((m) => ({ default: m.AdvisorPage })));
const B2Page = lazy(() => import('./B2Page').then((m) => ({ default: m.B2Page })));
const MockPage = lazy(() => import('./B2Page').then((m) => ({ default: m.MockPage })));
const PortfolioPage = lazy(() => import('./Portfolio').then((m) => ({ default: m.PortfolioPage })));
const PetPage = lazy(()=>import('./PetHome'));
const TodayPage = lazy(() => import('./Today').then((m) => ({ default: m.TodayPage })));
const PathPage = lazy(() => import('./CourseMap').then((m) => ({ default: m.PathPage })));
const CourseReview = lazy(() => import('./CourseReview'));
const RoleShelf = lazy(() => import('./RoleShelf'));
const Cinema = lazy(() => import('./Cinema'));
const VideoShelf = lazy(() => import('./VideoShelf'));
const MorePage = lazy(() => import('./Today').then((m) => ({ default: m.MorePage })));
const AccountPage = lazy(() => import('./Account').then((m) => ({ default: m.AccountPage })));
const NotionDonePage = lazy(() => import('./Account').then((m) => ({ default: m.NotionDonePage })));
const AdminPage = lazy(() => import('./Account').then((m) => ({ default: m.AdminPage })));
const PrivacyPage = lazy(() => import('./Account').then((m) => ({ default: m.PrivacyPage })));
import { Ticker, useSpotlight, useTilt } from './fx';
const Palette = lazy(() => import('./Palette'));
const TutorPage = lazy(() => import('./Tutor').then((m) => ({ default: m.TutorPage })));
import { NotionAutoLog } from './NotionAutoLog';
const GamesHub = lazy(() => import('./Games').then((m) => ({ default: m.GamesHub })));
const GamePage = lazy(() => import('./Games').then((m) => ({ default: m.GamePage })));
const ToeicHome = lazy(() => import('./ToeicMock').then((m) => ({ default: m.ToeicHome })));
const ToeicExam = lazy(() => import('./ToeicMock').then((m) => ({ default: m.ToeicExam })));
const FriendsPage = lazy(() => import('./Friends').then((m) => ({ default: m.FriendsPage })));
const PlacementPage = lazy(() => import('./Placement').then((m) => ({ default: m.PlacementPage })));
const ClipPage = lazy(() => import('./Clip').then((m) => ({ default: m.ClipPage })));
const ClipsPage = lazy(() => import('./Clip').then((m) => ({ default: m.ClipsPage })));
const OrderCounter = lazy(() => import('./OrderCounter'));
const EarGame = lazy(() => import('./EarGame'));
const EpisodePage = lazy(() => import('./Episode').then((m) => ({ default: m.EpisodePage })));
const CoursePage = lazy(() => import('./CoursePage'));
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
const ShiftBeatEngine = lazy(() => import('./ShiftBeatEngine').then((m) => ({ default: m.ShiftBeatEngine })));
const WalkRadio = lazy(() => import('./WalkRadio').then((m) => ({ default: m.WalkRadio })));
import { Disclaimer, celebrate, go, scrollStudy } from './ui';
import { reducedMotion } from './motion';
import { useStudyTimer } from './studyTimer';
import { Season, Snow } from './SeasonDecor';
import { SoundStatus, FocusAudioPill } from './FocusSound';
const ListeningLibrary = lazy(() => import('./ListeningLibrary'));
const StoryQueue=lazy(()=>import('./StoryQueue'));
const BookRoom=lazy(()=>import('./BookRoom').then(m=>({default:m.BookRoom})));
const Library = lazy(() => import('./Library').then((m) => ({ default: m.Library })));
const Reader = lazy(() => import('./Reader').then((m) => ({ default: m.Reader })));
const Words = lazy(() => import('./Words').then((m) => ({ default: m.Words })));
const Guide = lazy(() => import('./Guide').then((m) => ({ default: m.Guide })));
const Checkpoint = lazy(() => import('./Checkpoint').then((m) => ({ default: m.Checkpoint })));
const JourneyBook = lazy(()=>import('./JourneyBook'));
const Journal = lazy(() => import('./Journal').then((m) => ({ default: m.Journal })));
const Micro = lazy(() => import('./Micro').then((m) => ({ default: m.Micro })));
const Shift = lazy(() => import('./Shift').then((m) => ({ default: m.Shift })));
import { startMemberSync } from './membership';

export const APP_NAME = 'Early Bird';

function useHash() {
  const [entry, setEntry] = useState({ path: location.hash.slice(1) || '/', key: 0 });
  useEffect(() => {
    const f = () => {
      const path = location.hash.slice(1) || '/';
      setEntry((e) => ({ path, key: e.key + 1 })); scrollStudy();
      const still = reducedMotion();
      document.querySelector('main.wrap')?.animate(
        still ? [{ opacity: 1 }, { opacity: 1 }]
          : [{ opacity: .6, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
        { duration: still ? 0 : 190, easing: 'cubic-bezier(.2, .8, .2, 1)' },
      );
    };
    addEventListener('hashchange', f); return () => removeEventListener('hashchange', f);
  }, []);
  return entry;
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
      <span className={`lv ${gain ? 'bump' : ''}`} key={`lv${gain?.id ?? ''}`}><span className="lv-count">Lv.{level(xp)} · </span><Ticker value={xp} id="xp" /> XP</span>
      <span className="sr" role="status" aria-live="polite" aria-atomic="true">
        {gain ? `+${gain.n} XP${gain.up ? ` เลเวลอัป เลเวล ${gain.up}` : ''}` : ''}
      </span>
      {gain && <div className={`xp-toast ${gain.up ? 'level-up' : ''}`} key={gain.id} aria-hidden="true">
        <span>+{gain.n} XP</span>{gain.up && <b>เลเวลอัป! Lv.{gain.up}</b>}
      </div>}
    </>
  );
}

/** Shared navigation across the phone dock and desktop rail. */
const TABS: { path: string; icon: SymbolName; label: string; match: string[] }[] = [
  { path: '', icon: 'home', label: 'วันนี้', match: ['', 'unit', 'more', 'pet', 'portfolio', 'notion-done', 'account', 'settings', 'friends', 'couple', 'plan', 'calendar', 'privacy', 'admin'] },
  { path: 'path', icon: 'trail', label: 'บทเรียน', match: ['path', 'b2', 'clips', 'toeic', 'games', 'ep', 'mock', 'clip', 'course', 'lesson', 'advisor', 'learn', 'run', 'daily', 'placement', 'videos', 'video', 'vocab', 'guide', 'check'] },
  { path: 'shift', icon: 'speech', label: 'ฟังพูด', match: ['ear', 'shift', 'shift-loop', 'radio', 'mini', 'speak', 'survival', 'interview', 'builder', 'tutor', 'calm', 'voice-progress'] },
  { path: 'books', icon: 'book', label: 'ห้องสมุด', match: ['books', 'read', 'words','cinema'] },
  { path: 'journal', icon: 'journal', label: 'บันทึก', match: ['journal'] },
];

const SHORTCUTS = [
  { path: 'words', icon: 'save', label: 'สมุดศัพท์' },
  { path: 'radio', icon: 'wave', label: 'วิทยุเดนาลี' },
  { path: 'games', icon: 'game', label: 'เกมฝึกภาษา' },
  { path: 'tutor', icon: 'speech', label: 'ถาม Mr.Pete' },
  { path: 'pet', icon: 'paw', label: 'เพื่อนร่วมเรียน' },
  { path: 'plan', icon: 'calendar', label: 'แผนเรียน BU' },
] as const;

const FOCUS_ROUTES = new Set(['ear', 'shift-loop', 'ep', 'read', 'shift', 'mini', 'guide', 'check', 'radio', 'run']);

const HUB_ITEMS: { to: string; icon: SymbolName; label: string; hint: string }[] = [
  { to: '/more', icon: 'layers', label: 'เมนูทั้งหมด', hint: 'ค้นหาเครื่องมือและแบบฝึก' },
  { to: '/words', icon: 'save', label: 'สมุดศัพท์', hint: 'เก็บและทวนคำศัพท์' },
  { to: '/journal', icon: 'journal', label: 'บันทึก & Notion', hint: 'ดูสถิติและซิงก์ Notion' },
  { to: '/pet', icon: 'paw', label: 'เพื่อนร่วมเรียน', hint: 'ป้อนอาหารและรางวัล' },
  { to: '/account', icon: 'user', label: 'บัญชี & ซิงก์คลาวด์', hint: 'จัดการบัญชีและสำรองข้อมูล' },
  { to: '/tutor', icon: 'headset', label: 'คุยกับ Mr.Pete', hint: 'ติวเตอร์ AI ส่วนตัว' },
  { to: '/games', icon: 'game', label: 'เกมฝึกภาษา', hint: 'เกมฝึกไวและข้อสอบจำลอง' },
  { to: '/plan', icon: 'path', label: 'แผนเรียน BU 4 ปี', hint: 'วิชาลงทะเบียน & ปฏิทิน' },
  { to: '/plan/week', icon: 'clock', label: 'ตารางเรียน BU', hint: 'ดูเวลาและห้องเรียนสำหรับรุ่น 1/1' },
  { to: '/calendar', icon: 'calendar', label: 'ปฏิทินการศึกษา', hint: 'วันเปิดภาคและกำหนดการ' },
  { to: '/couple', icon: 'heart', label: 'เรียนเป็นคู่', hint: 'ฝึกบทสนทนาและเก็บตราเดินทาง' },
  { to: '/friends', icon: 'group', label: 'เพื่อน & แฟ้มผลงาน', hint: 'อันดับเพื่อนและพอร์ตยื่นทุน' },
  { to: '/settings', icon: 'filter', label: 'ตั้งค่าเสียงและธีม', hint: 'เสียง ธีม และเครื่องมืออื่น' },
];

function ProfileHubMenu({ open, onToggle, onClose }: { open: boolean; onToggle: () => void; onClose: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <div className="profile-hub" ref={boxRef}>
      <button
        type="button"
        className={`hub-trigger ${open ? 'on' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="เมนูเพิ่มเติม บัญชี และตั้งค่า"
        title="บัญชี บันทึก Notion และตั้งค่า"
        onClick={onToggle}
      >
        <Icon name={open ? 'close' : 'more'} size={18} />
      </button>
      {open && (
        <div className="hub-popover eb-paper" role="menu" aria-label="เมนูเพิ่มเติม">
          <div className="hub-grid">
            {HUB_ITEMS.map((item) => (
              <button
                type="button"
                role="menuitem"
                key={item.to}
                className="hub-item"
                onClick={() => { onClose(); go(item.to); }}
              >
                <i><Icon name={item.icon} size={18} /></i>
                <span>
                  <b>{item.label}</b>
                  <small>{item.hint}</small>
                </span>
              </button>
            ))}
          </div>
          <div className="hub-foot">
            <button type="button" className="eb-link" onClick={() => { onClose(); go('/portfolio'); }}>
              แฟ้มผลงาน
            </button>
            <button type="button" className="eb-link" onClick={() => { onClose(); go('/toeic'); }}>
              สอบ TOEIC
            </button>
            <button type="button" className="eb-link" onClick={() => { onClose(); go('/more'); }}>
              ดูทั้งหมด →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const { ready, p, s, syncError } = useStore();
  const { path: h, key: entry } = useHash();
  const xmas = useTheme();
  useStudyTimer();
  useEffect(startMemberSync, []);
  useSpotlight();
  useTilt();
  const [pal, setPal] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [showFocusNav, setShowFocusNav] = useState(false);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable="true"]');
      if (document.querySelector('dialog[open]:not(.jump-dialog)')) return;
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); setPal((v) => !v); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);

  const [, a = '', b, c, d] = h.split('/');
  const tutorFrom = useRef('');
  const route = a.replace(/[^a-z0-9-]/g, '') || 'home';
  const rolePractice = route === 'path' && b === 'roles' && !!c && (c !== 'denali' || !!d);
  const isFocusRoute = (route==='cinema'&&!!b) || (route==='life'&&!!b) || (['session','skills'].includes(route)&&b==='run') || (route==='course' && !!c) || (route === 'games' && !!b) || (FOCUS_ROUTES.has(route) && (route !== 'shift' || !!b)) || rolePractice;
  const inFocusStudio = isFocusRoute && !showFocusNav;

  useEffect(() => {
    setPal(false);
    setHubOpen(false);
    setShowFocusNav(false);
    if (route !== 'tutor') tutorFrom.current =
      /^(?:ep|ear|mock|guide|check|unit|shift-loop|shift|mini|read)$/.test(route) ? '#' + h : '';
  }, [h, route]);

  useEffect(() => { document.documentElement.dataset.route = route; }, [route]);
  useEffect(() => {
    document.documentElement.dataset.focus = inFocusStudio ? 'studio' : '';
    return () => { document.documentElement.dataset.focus = ''; };
  }, [inFocusStudio]);

  if (!ready) return <div className="center pad">กำลังโหลด…</div>;

  let page;
  switch (a) {
    case '': page = <TodayPage />; break;
    case 'unit': page = <TodayPage unit={b} />; break;
    case 'guide': page = <Guide key={b} id={b} />; break;
    case 'check': page = <Checkpoint key={b} id={b} />; break;
    case 'journal': page = b==='os'?<JourneyBook/>:<Journal />; break;
    case 'path': page = b === 'review' ? <CourseReview /> : b === 'roles' ? <RoleShelf selected={c} jobKey={d} /> : b === 'videos' ? <VideoShelf selected={c} /> : <PathPage key={b} listing={b === 'find'} weekParam={Number(b === 'find' ? c : b)} />; break;
    case 'cinema': page=<Cinema key={h} id={b} anchor={c}/>;break;
    case 'books': page = b==='queue'?<StoryQueue/>:b==='smart'||b==='offline'?<BookRoom key={b} offline={b==='offline'}/>:b==='listen' || b==='phrases' ? <ListeningLibrary key={h} practice={b==='phrases'} start={c}/> : <Library key={b+'-'+c} subject={b} format={c} />; break;
    case 'read': page = <Reader id={b} start={c} />; break;
    case 'words': page = <Words start={b} />; break;
    case 'mini': page = <Micro key={b} id={b} />; break;
    case 'shift': page = <Shift key={b} id={b} />; break;
    case 'ear': page = <EarGame chosen={b} key={b} />; break;
    case 'shift-loop': page = <ShiftBeatEngine key={h} mode={b} initial={c} />; break;
    case 'radio': page = <WalkRadio key={b+"-"+c} start={b} first={c}/>; break;
    case 'more': page = <MorePage find={() => setPal(true)} />; break;
    case 'account': page = <AccountPage section={b} bookId={c} />; break;
    case 'notion-done': page = <NotionDonePage payload={h.slice('/notion-done/'.length)} />; break;
    case 'privacy': page = <PrivacyPage />; break;
    case 'admin': page = <AdminPage />; break;
    case 'run': page = <QuickRun />; break;
    case 'memory': page=<MemoryPage/>;break;
    case 'lab': page=<VoiceLab initial={b}/>;break;
    case 'life': page=<LifePage id={b}/>;break;
    case 'skills': page=<SkillPage run={b==='run'}/>;break;
    case 'session': page=b==='run'?<DayRunner/>:<DaySetup/>;break;
    case 'daily': page = <DailyPage />; break;
    case 'b2': page = <B2Page />; break;
    case 'portfolio': page = <PortfolioPage />; break;
    case 'ep': page = <EpisodePage key={b} id={b} minute={c === 'minute'} />; break;
    case 'clip': page = <ClipPage key={b} id={b} />; break;
    case 'clips': page = <ClipsPage />; break;
    case 'placement': page = <PlacementPage />; break;
    case 'pet': page = <PetPage key={h} target={b} word={c}/>; break;
    case 'couple': page=<CouplePage key={h} demo={b==='demo'}/>;break;
    case 'friends': page = <FriendsPage />; break;
    case 'games': page = b==='orders' ? <OrderCounter key={h} chosen={c}/> : b ? <GamePage key={b} id={b} /> : <GamesHub />; break;
    case 'toeic': page = b ? <ToeicExam key={`${b}/${c}`} id={b} mode={(c?.split('?')[0] ?? 'full') as never} /> : <ToeicHome />; break;
    case 'mock': page = <MockPage key={b} id={b} />; break;
    case 'plan': page = b==='words'?<CampusWords/>:<PlanPage week={b==='week'} />; break;
    case 'advisor': page = <AdvisorPage />; break;
    case 'course': page = <CoursePage key={b} code={b} unitId={c} term={d}/>; break;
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
    case 'settings': page = <SettingsPage section={b} />; break;
    case 'learn': page = <LearnPage />; break;
    case 'tutor': page = <TutorPage temporary={b === 'quick'} from={tutorFrom.current} />; break;
    default: page = <TodayPage />;
  }

  const tab = TABS.find((t) => t.match.includes(a)) ?? TABS[0];
  const shortcut = ['calendar','advisor','course'].includes(route) ? 'plan' : route;
  const activeShortcut = route === 'settings' || SHORTCUTS.some(t=>t.path===shortcut);
  const practice = isFocusRoute || ['words', 'tutor'].includes(route);
  const hideTutorFab = ['couple','cinema','memory','lab','life','session','skills','plan','calendar','advisor','ear', 'read', 'home', 'unit', 'journal', 'books', 'tutor', 'more', 'account', 'privacy', 'path', 'pet', 'ep', 'mock', 'toeic', 'placement', 'games', 'lesson', 'run', 'settings', 'friends', 'course', 'interview', 'daily', 'survival', 'calm', 'shift', 'shift-loop', 'radio'].includes(route);
  const mountFloatingSidekick = inFocusStudio && !['cinema','life','session','skills','course', 'read', 'ear', 'ep', 'shift-loop', 'shift', 'radio', 'games'].includes(route);

  return (
    <ErrorBoundary scope="app" resetKey={h}>
      <div className={`app-shell docked${inFocusStudio ? ' focus-studio' : ''}`}>
        <a href="#main" className="sr-skip">ข้ามไปยังเนื้อหาหลัก</a>

        {isFocusRoute && (
          <FocusFlowBar
            route={route}
            exit={route==='cinema'&&history.state?.ebBack==='/words'?'/words':route==='course'
              ? (['/','/plan','/plan/week','/plan/words','/advisor','/calendar','/words'].includes(history.state?.ebBack) ? history.state.ebBack : '/course/'+b)
              : route==='read' && ['/','/words','/books/listen','/books/phrases'].includes(history.state?.ebBack)
                ? history.state.ebBack : undefined}
            navVisible={showFocusNav}
            onToggleNav={() => setShowFocusNav((v) => !v)}
          />
        )}

        <header className="top">
          <button className="brand" onClick={() => go('/')}><span className="early-symbol" aria-hidden="true">
            <svg width="37" height="37" viewBox="0 0 40 40" fill="none"><path d="M4 21Q6 9 18 13C21 2 35 6 34 17Q36 30 23 34Q10 37 4 21" fill="#c72f49" />
              <path d="M2 17q9 5 21 4-4 11-14 6Z" fill="#f68d63" /><path d="m32 15 7 4-7 3Z" fill="#efa527" /><circle fill="#fff6de" cx="27" cy="15" r="4" /><circle fill="#44222a" cx="28" cy="15" r="2" /><path d="m15 33-1 4m10-4 1 4" stroke="#ae5c23" strokeWidth="2" strokeLinecap="round" /></svg>
          </span>{APP_NAME}<small className="brand-sub">BU</small></button>
          <button className="find-btn" onClick={() => setPal(true)} aria-label="ค้นหาด่วน" aria-haspopup="dialog" aria-expanded={pal} title="ค้นหาด่วน (⌘K หรือ /)"><Icon name="search" size={19} /><span>ค้นหาด่าน หนังสือ หรือศัพท์ BU</span><kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd></button>
          <div className="top-tools">
            <FocusAudioPill />
            <XpChip xp={p.xp} />
            <PetStatusPill />
            <ProfileHubMenu open={hubOpen} onToggle={() => setHubOpen((v) => !v)} onClose={() => setHubOpen(false)} />
          </div>
          {xmas && s.season === 'on' && <Season />}
        </header>

        <div className="fx-scroll" aria-hidden="true" />
        <div className="fx-bg" aria-hidden="true"><i /><i /><i /></div>
        {xmas && s.season === 'on' && !practice && route !== 'tutor' && <Snow />}
        <SoundStatus practice={practice || route === 'home' || route === 'unit' || route === 'books'} />
        {pal && <Suspense fallback={null}><Palette onClose={() => setPal(false)} /></Suspense>}
        <NotionAutoLog />
        {TUTOR_API && !practice && !hideTutorFab && <button className="tutor-fab" onClick={() => go('/tutor')} title="ถาม Mr.Pete"><span aria-hidden="true">🎓</span><b>ถาม Mr.Pete</b></button>}

        <div className="study-viewport">
          <LoanDesk view={['home', 'unit', 'books', 'read'].includes(route) ? h : null}>
            <main id="main" tabIndex={-1} className="wrap">
              {syncError && route !== 'account' && (
                <div className="eb-paper eb-between" role="status" style={{ marginBottom: 12, padding: '10px 14px', gap: 12 }}>
                  <small>{syncMessage[syncError]}</small>
                  <button type="button" className="eb-link" onClick={() => go('/account')}>ดูบัญชี <Icon name="next" size={14} /></button>
                </div>
              )}
              <ErrorBoundary scope="page" resetKey={h}>
                <div className="page-in" key={entry}><Suspense fallback={<div className="center pad">กำลังโหลด…</div>}>{page}</Suspense></div>
              </ErrorBoundary>
            </main>
          </LoanDesk>
          {!practice && <footer className="foot">
            <Disclaimer />
            <p>เตรียมตัวจากรายละเอียดหลักสูตร สาขาวิชาภาษาอังกฤษ (V.67.3), Year Plan 2570 และปฏิทินการศึกษา 2570 ที่มหาวิทยาลัยเผยแพร่ เนื้อหาจริงในห้องขึ้นกับอาจารย์ผู้สอน วันที่อาจเปลี่ยนตามประกาศของมหาวิทยาลัย</p>
            <p className="small">เว็บนี้ใช้ reCAPTCHA ป้องกันบอต ภายใต้<a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">นโยบายความเป็นส่วนตัว</a>และ<a href="https://policies.google.com/terms" target="_blank" rel="noreferrer">ข้อกำหนด</a>ของ Google</p>
          </footer>}
        </div>

        {mountFloatingSidekick && (
          <div className="focus-sidekick-dock">
            <PetSidekick />
          </div>
        )}

        <nav className="study-dock" aria-label="เมนูหลัก">
          <b className="camp-rail-label">การเรียน</b>
          {TABS.map((t) => (
            <button key={t.path} className={tab === t ? (activeShortcut ? "on camp-parent" : "on") : ""} aria-current={a === t.path ? 'page' : undefined} onClick={() => go(`/${t.path}`)}>
              <span aria-hidden="true"><Icon name={t.icon} size={23} /></span>
              {t.label}
            </button>
          ))}
          <div className="camp-rail-extra">
            <b className="camp-rail-label">ทางลัด</b>
            {SHORTCUTS.map(t => <button key={t.path} className={shortcut === t.path ? 'on' : ''}
              aria-current={shortcut === t.path ? route===t.path ? 'page' : 'location' : undefined} onClick={() => go('/' + t.path)}>
              <span aria-hidden="true"><Icon name={t.icon} size={20}/></span>{t.label}
            </button>)}
            <button className={"camp-rail-settings" + (route==="settings"?" on":"")} aria-current={route==="settings"?"page":undefined} onClick={() => go('/settings')}>
              <span aria-hidden="true"><Icon name="filter" size={20}/></span>ตั้งค่า
            </button>
          </div>
        </nav>
      </div>
    </ErrorBoundary>
  );
}
