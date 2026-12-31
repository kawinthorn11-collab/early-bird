import { useEffect, useLayoutEffect, useState } from 'react';
import { Icon } from './Icon';
import { FocusAudioPill } from './FocusSound';
import { go } from './ui';

/** Manual focus toggle for screens that still expose an inline toggle; syncs cleanly with ink-quiet. */
export function StudyFocus({ compact = false }: { compact?: boolean }) {
  const [quiet, set] = useState(false);
  useLayoutEffect(() => {
    if (!quiet) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) set(false);
    };
    document.documentElement.classList.add('ink-quiet');
    addEventListener('keydown', key);
    return () => {
      removeEventListener('keydown', key);
      document.documentElement.classList.remove('ink-quiet');
    };
  }, [quiet]);
  const label = quiet ? 'ออกจากโฟกัส' : 'โฟกัส';
  return (
    <button
      type="button"
      className={'study-focus ' + (compact ? 'eb-link' : 'eb-tool')}
      aria-pressed={quiet}
      title={quiet ? 'แสดงเมนูอีกครั้ง (Esc)' : 'ซ่อนเมนูระหว่างฝึก'}
      onClick={() => set(!quiet)}
    >
      {compact && <Icon name={quiet ? 'close' : 'expand'} size={17} />}
      {label}
    </button>
  );
}

const EXIT_TARGET: Record<string, string> = {
  games: '/games',
  cinema:'/cinema',
  life:'/life',
  skills:'/skills',
  memory:'/memory/guests',
  ear: '/',
  read: '/books',
  words: '/books',
  ep: '/path',
  guide: '/path',
  check: '/path',
  shift: '/shift',
  'shift-loop': '/shift',
  radio: '/shift',
  mini: '/',
  run: '/',
};

const ROUTE_LABEL: Record<string, string> = {
  'shift-loop': 'ฝึกที่ร้านเดนาลี',
  radio: 'วิทยุฝึกฟังเดินเล่น',
  cinema:'English Cinema',
  life:'เส้นทางสู่ Denali',
  session:'รอบฝึกของคุณ',
  memory:'ฟังแล้วตอบ',
  skills:'วัดผล 6 ทักษะ',
  games: 'มินิเกม',
  course: 'เตรียมเรียน BU',
  ear: 'เกมฝึกฟัง',
  ep: 'บทเรียนหลัก',
  read: 'ห้องอ่านหนังสือ',
  shift: 'ฝึกพูดเดนาลี',
  mini: 'ฝึกสั้น 3 นาที',
  guide: 'คู่มือวลี',
  check: 'ด่านพิชิตหน่วย',
  run: 'ฝึกไว 2 นาที',
  path: 'สวมบทสนทนา',
};

/** Minimal distraction-free top bar shown automatically in Focus Studio Mode. */
export function FocusFlowBar({
  route,
  exit,
  navVisible,
  onToggleNav,
}: {
  route: string;
  exit?: string;
  navVisible: boolean;
  onToggleNav: () => void;
}) {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const timerText = mins > 0
    ? `${mins} นาที`
    : `${String(secs).padStart(2, '0')} วิ`;
  const exitTo = exit ?? EXIT_TARGET[route] ?? '/';

  return (
    <header className="focus-flow-bar" aria-label="แถบโหมดโฟกัส">
      <div className="focus-flow-left">
        <button type="button" className="focus-exit-btn" onClick={() => go(exitTo)}>
          <Icon name="left" size={17} />
          <span>ออก</span>
        </button>
        <span className="focus-route-pill">{ROUTE_LABEL[route] ?? 'โหมดโฟกัส'}</span>
      </div>

      <div className="focus-flow-right">
        <span className="focus-timer-pill" role="timer" aria-live="off" title="เวลาโฟกัสรอบนี้">
          <i className="focus-live-dot" aria-hidden="true" />
          <span><span className="focus-time-label">จดจ่อ </span>{timerText}</span>
        </span>
        <FocusAudioPill />
        <button
          type="button"
          className="focus-nav-toggle"
          aria-pressed={navVisible}
          onClick={onToggleNav}
          title={navVisible ? 'ซ่อนเมนูกลับเข้าโหมดโฟกัส' : 'แสดงแถบเมนูชั่วคราว'}
        >
          <Icon name={navVisible ? 'expand' : 'more'} size={16} />
          <span>{navVisible ? 'ซ่อนเมนู' : 'เมนู'}</span>
        </button>
      </div>
    </header>
  );
}
