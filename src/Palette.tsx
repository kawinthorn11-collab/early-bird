// Quick jump (⌘K / Ctrl+K or "/"): type a few letters of a page or a lesson title and press Enter.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from './store';
import { PATH } from './path';
import { MORE } from './Today';
import { go } from './ui';
import { BOOKS } from './bookCatalog';
import { bookUrl, GENRES, STYLES } from './reading';
import { guidePath, rounds, stagePath, unitPath, units } from './microPractice';

type Hit = { to: string; icon: string; label: string; note: string };

const PLACES: Hit[] = [
  { to: '/', icon: '☀️', label: 'เส้นทางเดนาลี', note: 'หน้าแรก ด่านของวันนี้' },
  { to: '/path', icon: '📚', label: 'หลักสูตร BU', note: 'บทเรียนทุกวัน ฝึกสู่ B2' },
  ...MORE,
];
const LIBRARY: Hit[] = BOOKS.map(book => ({
  to: bookUrl(book.id), icon: '📖', label: book.title,
  note: [GENRES[book.category], STYLES[book.style], book.level].join(' · '),
}));
const TRAIL: Hit[] = units.flatMap(u=>[
  {to:unitPath(u.id),icon:'🏔️',label:'หน่วย '+u.id+' · '+u.title,note:'Denali · '+u.english},
  {to:guidePath(u.id),icon:'📚',label:u.guide.phrase,note:'สอนวลี · '+u.guide.title},
]);
const SHORT: Hit[] = rounds.map(s=>({to:stagePath(s.id),icon:'🎧',label:s.goal,note:'ด่านฝึก · '+s.level+' · '+s.line}));
const SHIFT: Hit[] = rounds.map(scene => ({
  to: '/shift/' + scene.id, icon: '💬', label: scene.line,
  note: ['Denali', scene.goal, scene.level].join(' · '),
}));

export default function Palette({ onClose }: { onClose: () => void }) {
  const { p } = useStore();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const done = p.b2?.eps ?? {};
  const hits = useMemo(() => {
    const k = q.trim().toLowerCase();
    const lessons: Hit[] = PATH.map((st) => ({ to: st.to, icon: done[st.id] ? '✅' : st.icon, label: st.title, note: `วันที่ ${st.day} · ${st.note}` }));
    const all = k ? [...PLACES, ...TRAIL, ...SHORT, ...SHIFT, ...lessons, ...LIBRARY].filter((h) => `${h.label} ${h.note}`.toLowerCase().includes(k)) : PLACES;
    return all.slice(0, 12);
  }, [q, done]);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => setAt(0), [q]);
  const open = (h: Hit) => { onClose(); go(h.to); };
  return (
    <div className="pal-back" onClick={onClose}>
      <div className="pal" role="dialog" aria-modal="true" aria-label="ค้นหาด่วน" onClick={(e) => e.stopPropagation()}>
        <input ref={input} value={q} placeholder="ค้นหาหนังสือ บทสนทนา หรือบทเรียน…" aria-label="ค้นหา" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-activedescendant={hits[at] ? `pal-${at}` : undefined}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowDown') { e.preventDefault(); setAt((n) => Math.min(hits.length - 1, n + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((n) => Math.max(0, n - 1)); }
            else if (e.key === 'Enter' && hits[at]) open(hits[at]);
          }} />
        <ul id="pal-list" role="listbox">
          {hits.map((h, i) => (
            <li key={`${h.to}${i}`} id={`pal-${i}`} role="option" aria-selected={i === at} className={i === at ? 'on' : ''} onMouseEnter={() => setAt(i)} onClick={() => open(h)}>
              <span aria-hidden="true">{h.icon}</span><b>{h.label}</b><small>{h.note}</small>
            </li>
          ))}
          {!hits.length && <li className="pal-none">ไม่เจอ ลองคำอื่นดูนะ</li>}
        </ul>
        <p className="pal-keys"><kbd>↑</kbd><kbd>↓</kbd> เลือก · <kbd>Enter</kbd> เปิด · <kbd>Esc</kbd> ปิด</p>
      </div>
    </div>
  );
}
