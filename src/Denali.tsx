import { useMemo, useState } from 'react';
import scenarios from '../content/shift.json';
import { asset } from './audio';
import { daysBetween, todayISO } from './dates';
import { computeDenaliReadiness } from './notion';
import { studyStreak } from './streak';
import { dueStages } from './microPractice';
import { getCoachMistakes } from './coachMemory';
import { findBook } from './bookCatalog';
import { useStore } from './store';
import type { Progress } from './types';

export const scenariosForDay = (p: Progress, date = todayISO()) => {
  const n = Math.abs(daysBetween('2026-12-20', date)) % scenarios.length;
  const queue = scenarios.slice(n).concat(scenarios.slice(0, n));
  return queue.find(x => !p.practice?.['shift-' + x.id + '/' + date]) ?? queue[0];
};

type StoryChapter = {
  id: 1 | 2 | 3;
  badge: string;
  title: string;
  subtitle: string;
  image: string;
  alt: string;
  downloadName: string;
};

const CHAPTERS: StoryChapter[] = [
  {
    id: 1,
    badge: 'บทที่ 1',
    title: 'เตรียมตัวจากกรุงเทพฯ สู่เดนาลี',
    subtitle: 'Bangkok Study Desk → 49th State Brewing',
    image: 'denali/pete-punch-ch1.webp',
    alt: 'การ์ตูนพีทและพั้นช์ใส่แว่นนั่งอ่านหนังสือภาษาอังกฤษและเตรียมพาสปอร์ตพร้อมโปสการ์ดเดนาลี อะแลสกา',
    downloadName: 'Pete-Punch-Denali-Ch1.webp',
  },
  {
    id: 2,
    badge: 'บทที่ 2',
    title: 'กะแรกในร้าน 49th State Brewing',
    subtitle: 'First Shift · Denali, Alaska',
    image: 'denali/pete-punch-ch2.webp',
    alt: 'การ์ตูนพีทและพั้นช์ใส่แว่นและผ้ากันเปื้อนสีเขียวเข้มกำลังเสิร์ฟและจดออร์เดอร์ในร้าน 49th State Brewing เดนาลี อะแลสกา',
    downloadName: 'Pete-Punch-Denali-Ch2.webp',
  },
  {
    id: 3,
    badge: 'บทที่ 3',
    title: 'ชนแก้วใต้แสงเหนือ อะแลสกา',
    subtitle: 'Midnight Aurora · Dream Achieved!',
    image: 'denali/pete-punch-ch3.webp',
    alt: 'การ์ตูนพีทและพั้นช์ใส่หมวกไหมพรมและเสื้อกันหนาวชนแก้วโกโก้ร้อนหน้า 49th State Brewing ใต้แสงเหนือเดนาลี อะแลสกา',
    downloadName: 'Pete-Punch-Denali-Ch3.webp',
  },
];

function dailySpeech(p: Progress, chapter: 1 | 2 | 3): { speaker: 'Pete' | 'Punch'; line: string } {
  const today = todayISO();
  const { current: streak } = studyStreak(p, today);
  const due = dueStages(p, today).length;
  const activeMistake = (p.coachMemory?.mistakes ?? getCoachMistakes()).find(m => !m.resolved);
  const recentBookId = Object.entries(p.books ?? {}).sort(([, a], [, b]) => b.at - a.at)[0]?.[0];
  const book = recentBookId ? findBook(recentBookId) : undefined;

  if (chapter === 3) {
    return { speaker: 'Punch', line: `เรามาถึงแสงเหนือที่เดนาลีแล้วพีท! Streak ${Math.max(1, streak)} วัน — วันนี้ซ้อมอีก 2 นาทีรักษาฟอร์มโปรกัน ✨` };
  }
  if (due > 0) {
    return { speaker: 'Punch', line: `พีท~ มีคิวทวน ${due} ด่านก่อนเข้ากะ 49th State Brewing ทำแค่ 2 นาทีก็เสร็จแล้วนะ! ☕` };
  }
  if (activeMistake) {
    return { speaker: 'Pete', line: `วันนี้ลองพูด "${activeMistake.fix}" ให้คล่องปากกัน — จุดนี้ลูกค้าที่เดนาลีได้ยินบ่อยแน่!` };
  }
  if (book) {
    return { speaker: 'Punch', line: `อ่าน "${book.title}" ต่ออีกสักหน้าไหม? เก็บศัพท์ Eng→Eng ไว้คุยกับลูกค้าที่อะแลสกากัน 📖` };
  }
  if (streak >= 2) {
    return { speaker: 'Pete', line: `ลุยติดกัน ${streak} วันแล้ว! ใกล้ได้ใส่ผ้ากันเปื้อน 49th State Brewing เต็มตัวแล้วนะพั้นช์ 🏔️` };
  }
  return { speaker: 'Punch', line: 'เป้าหมายปีใหม่ของเรา: Work & Travel ที่ 49th State Brewing เดนาลี — เริ่มแค่ 2 นาทีวันนี้เลยนะพีท! 🏔️' };
}

export function DenaliPhoto() {
  const { p } = useStore();
  const readiness = useMemo(() => computeDenaliReadiness(p), [p]);
  const [preview, setPreview] = useState<1 | 2 | 3 | null>(null);
  const [fallback, setFallback] = useState<Record<number, boolean>>({});

  const activeId = preview ?? readiness.chapter;
  const chapter = CHAPTERS.find(c => c.id === activeId) ?? CHAPTERS[0];
  const speech = useMemo(() => dailySpeech(p, activeId), [p, activeId]);
  const imgSrc = fallback[chapter.id] ? asset('denali/interior.webp') : asset(chapter.image);

  return <figure className="den-photo" data-chapter={chapter.id}>
    <div className="den-view" style={{ position: 'relative', overflow: 'hidden', borderRadius: 14 }}>
      <img
        className="den-venue"
        alt={chapter.alt}
        width="1280"
        height="800"
        src={imgSrc}
        onError={() => setFallback(prev => ({ ...prev, [chapter.id]: true }))}
        style={{ width: '100%', height: 'auto', display: 'block', objectFit: 'cover' }}
      />
      <div
        style={{
          position: 'absolute',
          top: 10,
          left: 10,
          right: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          pointerEvents: 'auto',
        }}
      >
        <span
          style={{
            background: 'rgba(20, 48, 41, 0.86)',
            color: '#fff9ed',
            padding: '4px 10px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 700,
            backdropFilter: 'blur(6px)',
          }}
        >
          {chapter.badge} · พร้อมลุย {readiness.overall}%
        </span>
        <div role="group" aria-label="สลับชมภาพเป้าหมายแต่ละบท" style={{ display: 'flex', gap: 4 }}>
          {CHAPTERS.map(c => (
            <button
              key={c.id}
              type="button"
              onClick={() => setPreview(c.id)}
              aria-pressed={activeId === c.id}
              style={{
                border: '1px solid rgba(255,249,237,0.45)',
                background: activeId === c.id ? '#f6d173' : 'rgba(20, 48, 41, 0.72)',
                color: activeId === c.id ? '#1c2b24' : '#fff9ed',
                borderRadius: 999,
                padding: '3px 8px',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                minHeight: 26,
              }}
            >
              บท {c.id}
            </button>
          ))}
        </div>
      </div>
    </div>

    <div
      style={{
        margin: '8px 4px 2px',
        padding: '8px 12px',
        borderRadius: 12,
        background: 'color-mix(in srgb, var(--surface, #fffaf0) 86%, var(--sage, #dcebe0))',
        border: '1.5px solid color-mix(in srgb, var(--l-green, #2e5a44) 26%, transparent)',
        fontFamily: "'Mali', var(--font-body), sans-serif",
        fontSize: 13.5,
        lineHeight: 1.45,
        color: 'var(--ink, #1f2e28)',
      }}
    >
      <strong style={{ color: 'var(--l-green, #24533f)' }}>{speech.speaker}: </strong>
      {speech.line}
    </div>

    <figcaption style={{ flexWrap: 'wrap', gap: 6 }}>
      <a
        className="den-wallpaper"
        href={imgSrc}
        download={chapter.downloadName}
        target="_blank"
        rel="noreferrer"
        aria-label={`ดาวน์โหลดภาพเป้าหมาย ${chapter.title}`}
        title="ดาวน์โหลดภาพเป้าหมาย (Wallpaper)"
      >
        ดาวน์โหลดภาพเป้าหมาย
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
        </svg>
      </a>
      <span className="den-credit" lang="en">
        <span style={{ fontSize: 12, opacity: 0.85 }}>{chapter.subtitle}</span>
      </span>
    </figcaption>
  </figure>;
}
