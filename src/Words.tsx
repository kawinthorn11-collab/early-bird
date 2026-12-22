import { useEffect, useState } from 'react';
import { useStore } from './store';
import { todayISO, thaiDate } from './dates';
import { bookUrl, exampleKey as keyOf, reviewWord, savedWords } from './reading';
import { findBook } from './bookCatalog';
import { courseVoice, fieldNotes, meaningVoice } from './lessonMedia';
import shiftCues from '../content/shift-listening.json';
import { episodeById } from './studyOutline';
import { stageNumber } from './path';
import { rounds, shiftAudio } from './microPractice';
import { Coach, Listen } from './Response';
import { stopAll } from './audio';
import { go } from './ui';
import { firstShift } from './firstShift';
import { rolePath } from './dialoguePractice';
import { roleDefinition, roleRecording, usageVoice } from './roleWord';
import type { BookWord } from './types';

const cardAudio = (card:BookWord) => card.role ? roleRecording(card) : card.scene ? shiftAudio(card.scene,'line') : card.lesson ? courseVoice(card.lesson) : undefined;
const sourceTitle = (card: BookWord) => card.role !== undefined
  ? (card.guided?'กะแรก · ':'สวมบท · ') + card.role + ' · ' + ((card.guided ? firstShift.find(j=>j.key===card.role)?.title : undefined) ?? episodeById(card.role.split('-')[0])?.title_th ?? '')
  : card.lesson !== undefined
  ? 'ด่านที่ ' + stageNumber(card.lesson) + ' · ' + (episodeById(card.lesson)?.title_th ?? card.lesson)
  : card.scene !== undefined ? 'ฝึกพูด · ' + (rounds.find(r=>r.id===card.scene)?.goal ?? card.scene)
  : (findBook(card.book)?.title ?? 'หนังสือ') + ' · หน้า ' + card.page;

function WordAudio({card}:{card:BookWord}) {
  // Play the learner's edited English as written. A recording is only valid for the original definition.
  const src = card.role ? roleDefinition(card) : card.scene && shiftCues[card.scene as keyof typeof shiftCues]?.meaning===card.meaning
    ? shiftAudio(card.scene,'meaning')
    : card.lesson && fieldNotes[card.lesson]?.meaning===card.meaning ? meaningVoice(card.lesson) : undefined;
  return <Listen line={card.meaning} src={src} title="ฟังความหมาย"/>;
}

function Source({ card }: { card: BookWord }) {
  const href = card.role!==undefined ? rolePath(card.role,card.guided) : card.lesson !== undefined ? '/ep/' + card.lesson : card.scene !== undefined ? '/shift/' + card.scene : bookUrl(card.book,card.page);
  return <button className="eb-link word-source" onClick={() => go(href)}>
    {sourceTitle(card)} ↗
  </button>;
}

function WordNotes({ card }: { card: BookWord }) {
  const { update } = useStore();
  const [own, setOwn] = useState(card.own ?? '');
  const [meaning, setMeaning] = useState(card.meaning);
  const changed = (card.own ?? '') !== own || card.meaning !== meaning;
  const english = (t: string) => /[a-z]/i.test(t) && !/[\u0E00-\u0E7F]/.test(t);
  const valid = english(meaning) && (!own.trim() || english(own));
  return <>
    <label className="eb-field">Meaning in your own words
      <input lang="en" maxLength={180} value={meaning} onChange={e => setMeaning(e.target.value)} />
    </label>
    <blockquote lang="en">{card.sentence}</blockquote>
    <div className="eb-actions">{card.role && <Listen line={card.word} src={usageVoice(card.role,'focus')} title="ฟังคำ"/>}
      {meaning===card.meaning && <WordAudio card={card}/>}<Listen line={card.sentence} src={cardAudio(card)} title="ฟังประโยค" /><Source card={card} /></div>
    <label className="eb-field">My sentence
      <textarea lang="en" value={own} maxLength={280} onChange={e => setOwn(e.target.value)} rows={2}
        placeholder={`Use “${card.word}” in your own sentence…`} />
    </label>
    {!valid && <small>เขียนเป็นภาษาอังกฤษง่าย ๆ ได้เลย</small>}
    <div className="eb-actions"><button className="eb-tool" disabled={!valid || !changed} onClick={() => {
      update(pp => {
        const saved = pp.bookWords?.[keyOf(card)];
        if (!saved || !('word' in saved)) return;
        saved.own = own.trim(); saved.meaning = meaning.trim(); saved.at = Date.now();
      });
      setMeaning(meaning.trim()); setOwn(own.trim());
    }}>{changed ? 'เก็บประโยคและความหมาย' : 'บันทึกแล้ว ✓'}</button>
      <button className="eb-link" onClick={() => update(pp => {
        const saved = pp.bookWords?.[keyOf(card)];
        if (saved && 'word' in saved) { saved.difficult = !saved.difficult; saved.at = Date.now(); }
      })}>{card.difficult ? 'เอาออกจากคำยาก' : 'จัดเป็นคำยาก'}</button>
      <button className="eb-link" onClick={() => {
        if (confirm(`ลบ “${card.word}” พร้อมประโยคที่เขียนไว้จากสมุด?`)) {
          update(pp => { pp.bookWords![keyOf(card)] = { removed: true, at: Date.now() }; });
        }
      }}>ลบคำนี้</button></div>
    {card.own && !changed && <Coach key={card.own} task={`Can I use "${card.word}" this way? My sentence: ${card.own}`} />}
  </>;
}

function Recall({ card, count, onRated }: { card: BookWord; count: number; onRated: (known: boolean) => void }) {
  const [show, reveal] = useState(false);
  const [guess, setGuess] = useState('');
  const { update } = useStore();
  const rate = (known: boolean) => {
    stopAll();
    update(pp => reviewWord(pp, card.word, known, card.lesson, card.scene, card.role));
    onRated(known);
  };
  return <div className="eb-paper word-recall">
    <span className="eb-kicker">เหลือ {count} คำ · ลองนึกเป็นภาษาอังกฤษก่อน</span>
    <h2 lang="en">{card.word}</h2>
    <Listen line={card.word} src={card.role?usageVoice(card.role,"focus"):undefined} title="ฟังคำ" />
    {!show ? <form onSubmit={e => { e.preventDefault(); reveal(true); }}>
      <input lang="en" aria-label="ลองเขียนความหมาย" maxLength={160} placeholder="It means… (or say it out loud)" value={guess} onChange={e => setGuess(e.target.value)} />
      <button className="eb-primary">ดูความหมาย →</button>
    </form> : <>
      {guess && <p lang="en" className="muted">My guess · {guess}</p>}
      <p className="ink-meaning" lang="en">{card.meaning}</p>
      <WordAudio card={card}/>
      <blockquote lang="en">{card.sentence}</blockquote>
      {card.own && <p lang="en">My sentence · {card.own}</p>}
      <div className="eb-actions"><Listen line={card.sentence} src={cardAudio(card)} title="ฟังประโยค" /><Source card={card} /></div>
      <div className="eb-actions"><button className="eb-tool" onClick={() => rate(false)}>ยังยาก · พรุ่งนี้</button>
        <button className="eb-primary" onClick={() => rate(true)}>นึกออก ✓</button></div>
    </>}
  </div>;
}

export function Words({ start }: {start?:string}) {
  const { p } = useStore();
  const all = savedWords(p);
  const today = todayISO();
  const pending = all.filter(w => w.due <= today).sort((a, b) => a.due.localeCompare(b.due));
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [review, setReview] = useState(start==='review' && !!pending.length);
  const [rated, setRated] = useState(0);
  const [known, setKnown] = useState(0);
  const [max, setMax] = useState(24);
  const [open, setOpen] = useState('');
  const search = q.trim().toLowerCase();
  const shown = all.filter(w => {
    if (filter === 'hard' && !w.difficult || filter === 'due' && w.due > today ||
        filter === 'roles' && !w.role || filter === 'lessons' && !w.lesson || filter === 'shift' && !w.scene || filter === 'books' && !w.book) return false;
    return !search || [w.word,w.meaning,w.sentence,w.own,w.lesson,sourceTitle(w)].join(' ').toLowerCase().includes(search);
  });
  const selected=new Set(shown.map(keyOf));
  const due=pending.filter(w=>selected.has(keyOf(w)));
  const next = shown.map(w => w.due).sort()[0];
  const filtered=!!search || filter!=='all';
  const resetRound=()=>{ setReview(false); setRated(0); setKnown(0); setOpen(''); };
  useEffect(() => () => stopAll(), []);
  return <div className="eb-words">
    <button className="eb-link" onClick={() => go('/books')}>← ห้องสมุด</button>
    <header className="lib-heading"><h1>สมุดคำศัพท์ <small>{all.length} คำ</small></h1>
      <span className="eb-kicker">English → English</span></header>
    {!all.length ? <section className="eb-paper eb-empty">
      <h2>เริ่มจากคำเดียวในเรื่องที่ชอบ</h2>
      <p>แตะคำในหนังสือ เก็บวลีจากด่าน หรือฟังบทสนทนาแล้วเก็บวลีจากเฉลย</p>
      <div className="eb-actions"><button className="eb-primary" onClick={() => go('/path')}>เลือกด่าน →</button>
        <button className="eb-tool" onClick={() => go('/books')}>เลือกหนังสือ →</button>
        <button className="eb-tool" onClick={() => go('/path/roles')}>สวมบทสนทนา →</button></div>
    </section> : <>
      {review && due.length ? <>
        <Recall key={keyOf(due[0])} card={due[0]} count={due.length} onRated={ok => {
          setRated(v => v + 1); if (ok) setKnown(v => v + 1);
        }} />
        <button className="eb-link" onClick={() => setReview(false)}>พักก่อน · กลับสมุด</button>
      </> : <>
        {(shown.length>0 || rated>0) && <div className="eb-paper word-summary">
          <div><h2>{due.length ? `ถึงเวลาทวน ${due.length} คำ` : rated ? `ทวนครบ ${rated} คำแล้ว` : filtered ? 'กลุ่มนี้ทวนครบแล้ว' : 'วันนี้ทวนครบแล้ว'}</h2>
            {!due.length && !!rated && <p role="status">นึกออก {known} คำ{known < rated && <> · อีก {rated - known} คำค่อยลองใหม่พรุ่งนี้</>}</p>}
            <small>{due.length ? 'คำที่นึกออกจะกลับมาใน 1, 3, 7, 16 และ 30 วัน' : next ? 'พบกันรอบถัดไป ' + thaiDate(next, false) : 'เลือกกลุ่มอื่นเพื่อทวนต่อ'}</small></div>
          {due.length ? <button className="eb-primary" onClick={() => { setOpen(''); setReview(true); }}>ทวนตอนนี้ →</button> :
            <button className="eb-primary" onClick={() => go('/shift')}>ฝึกตอบลูกค้า →</button>}
        </div>}
        <div className="word-filters"><input type="search" aria-label="ค้นหาคำศัพท์" placeholder="ค้นหาคำ ความหมาย หรือชื่อเรื่อง" value={q} onChange={e => { resetRound(); setQ(e.target.value); setMax(24); }} />
          <select aria-label="แสดงคำศัพท์" value={filter} onChange={e => { resetRound(); setFilter(e.target.value); setMax(24); }}>
            <option value="all">ทุกคำ</option><option value="lessons">จากด่าน</option><option value="books">จากหนังสือ</option><option value="shift">จากฝึกพูด</option><option value="roles">จากสวมบท</option><option value="hard">คำที่ยังยาก</option><option value="due">ถึงเวลาทวน</option></select></div>
        {!shown.length && <p>ยังไม่มีคำในกลุ่มนี้ <button className="eb-link" onClick={()=>{resetRound();setFilter('all');setQ('');}}>ดูทุกคำ</button></p>}
        <div className="word-list">{shown.slice(0, max).map(card => <article className="eb-paper" key={keyOf(card)}>
          <button className="word-title" aria-expanded={open === keyOf(card)} onClick={() => { stopAll(); setOpen(keyOf(card) === open ? '' : keyOf(card)); }}>
            <strong lang="en">{card.word}</strong><span lang="en">{card.meaning}</span>
            <small>{card.difficult && 'คำยาก · '}{card.due <= today ? 'ทวนวันนี้' : thaiDate(card.due, false)}</small>
            <span aria-hidden="true">{open === keyOf(card) ? '−' : '＋'}</span>
          </button>
          {open === keyOf(card) && <div className="word-notes"><WordNotes card={card} /></div>}
        </article>)}</div>
        {shown.length > max && <button className="sb-all" onClick={() => setMax(max + 24)}>ดูเพิ่ม</button>}
      </>}
    </>}
    <p className="lib-credit">คำจากคลิปเสริมและบทเรียนเดิมอยู่ใน <button className="eb-link" onClick={() => go('/vocab')}>คลังคำเดิม ↗</button></p>
  </div>;
}
