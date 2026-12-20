import scenarios from '../content/shift.json';
import { asset } from './audio';
import { daysBetween, todayISO } from './dates';
import { bookUrl, readingChoice, savedWords } from './reading';
import { BOOKS, bookFile } from './bookCatalog';
import { useStore } from './store';
import { go } from './ui';
import { FocusSound } from './FocusSound';
import type { Progress } from './types';

export const scenariosForDay = (p: Progress, date = todayISO()) => {
  const n = Math.abs(daysBetween('2026-12-20', date)) % scenarios.length;
  const queue = scenarios.slice(n).concat(scenarios.slice(0, n));
  return queue.find(x => !p.practice?.['shift-' + x.id + '/' + date]) ?? queue[0];
};

export function DenaliPhoto() {
  return <figure className="den-photo">
    <div className="den-view">
      <img className="den-venue" alt="ภาพถ่ายภายในร้าน 49th State Brewing เดนาลี อะแลสกา" width="1600" height="1066" src={asset('denali/interior.webp')} />
      <img className="den-team" alt="หมูน้อยพีทกับพั้นช์ใส่แว่นและผ้ากันเปื้อน พีทเสิร์ฟกาแฟกับมัฟฟิน พั้นช์จดออร์เดอร์" width="1536" height="1024" src={asset('denali/pete-punch.webp')} />
    </div>
    <figcaption><a className="den-wallpaper" lang="en" href={asset('denali/Pete-Punch-Phone.png')} target="_blank" rel="noreferrer"
      aria-label="เปิดวอลเปเปอร์มือถือ Pete & Punch" title="เปิดวอลเปเปอร์มือถือ">Pete &amp; Punch <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg></a>
      <span className="den-credit" lang="en">
        <a href="https://commons.wikimedia.org/wiki/File:Interior_of_the_49th_State_Brewing_Co_-_Denali.jpg" rel="noreferrer" target="_blank" aria-label="ภาพภายในร้านโดย EllenMal นำมาปรับขนาดและซ้อนตัวละคร">Denali · EllenMal</a>
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">Remix · CC BY-SA 4.0 ↗</a>
      </span>
    </figcaption>
  </figure>;
}

export function DenaliHome({ welcome = false }: { welcome?: boolean }) {
  const { p, s, setSettings } = useStore();
  const today = todayISO();
  const scene = scenariosForDay(p, today);
  const partner = scene.category === 'ทำงานเป็นทีม' ? 'เพื่อนร่วมงาน' : 'ลูกค้า';
  const book = readingChoice(BOOKS, p);
  const mark = p.books?.[book.id];
  const words = savedWords(p);
  const due = words.filter(w => w.due <= today).length;
  const route = (path: string) => { if (welcome) setSettings({ welcomed: true }); go(path); };
  const tasks = p.days[today]?.done ?? [];
  const goals = [
    { label: 'อ่าน 1 หน้า', done: tasks.includes('reading'), path: bookUrl(book.id) },
    { label: due ? 'ทวน 1 คำ' : 'เก็บ 1 คำ', done: tasks.includes('book-word') || tasks.includes('word-review'), path: words.length ? '/words' : bookUrl(book.id) },
    { label: 'ตอบ 1 ประโยค', done: tasks.some(x => /^(shift|retell)-/.test(x)), path: '/shift' },
  ];
  const complete = goals.filter(g => g.done).length;
  const Title = welcome ? 'h1' : 'h2';
  return <div className="denali">
    <section className="den-feature eb-paper">
      <DenaliPhoto />
      <div className="den-copy">
        <span className="eb-kicker den-kicker"><i aria-hidden="true" /> Work &amp; Travel · Alaska</span>
        <Title>วันนี้ที่เดนาลี</Title>
        <a className="den-place" href="https://www.49thstatebrewing.com/denali/" rel="noreferrer" target="_blank">49th State Brewing · Denali ↗</a>
        <blockquote lang="en">“{scene.line}”</blockquote>
        <p>ถ้า{partner}พูดแบบนี้ คุณจะตอบว่าอะไร?</p>
        <div className="eb-actions">
          <button className="eb-primary" data-start-audio onClick={() => route('/shift/' + scene.id)}>ลองตอบ{partner} <span aria-hidden="true">→</span></button>
          <button className="eb-tool" onClick={() => route('/books')}>ห้องสมุด {BOOKS.length} เล่ม</button>
        </div>
        <div className="den-foot"><FocusSound /><small>{s.focusRoutine ? 'เวลาฝึกของฉัน ' + s.focusRoutine : 'เริ่มสั้น ๆ แค่ประโยคเดียว'}</small></div>
      </div>
    </section>
    <div className="den-today">
      <button className="den-continue eb-paper" data-start-audio onClick={() => route(bookUrl(book.id))}>
        <img src={bookFile(book.id, '0.jpg')} width="74" height="82" alt="" />
        <span><small>{mark?.at ? 'อ่านต่อหน้า ' + mark.page : 'ลองอ่านเล่มนี้'} · {book.level}</small><strong lang="en">{book.title}</strong>
          <span>{book.pages} หน้า · แตะคำเพื่อเก็บศัพท์</span></span><b aria-hidden="true">→</b>
      </button>
      <section className="den-steps eb-paper"><div className="eb-between"><strong>{complete === 3 ? 'วันนี้ครบแล้ว พักได้เลย' : 'สามก้าวเล็ก ๆ วันนี้'}</strong><b>{complete}/3</b></div>
        <div>{goals.map(g => <button key={g.label} className={g.done ? 'checked' : ''} onClick={() => route(g.path)}>
          <span aria-hidden="true">{g.done ? '✓' : ''}</span>{g.label}{g.done && <span className="sr"> เสร็จแล้ว</span>}
        </button>)}</div>
      </section>
    </div>
  </div>;
}
