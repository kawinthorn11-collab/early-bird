import {roomSource} from './roomWords';
import {filmSource} from './cinemaLines';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {interval,memoryStep,steps,wordPriority} from './wordMemory';
import { useStore } from './store';
import { todayISO, thaiDate } from './dates';
import {
  bookUrl, clozeSentence, hideRepeatedAnswer, exampleKey as keyOf, saveWord, wordKey, knownWordCount, reviewWordGrade, savedWords, wordFamiliarity,
  type Familiarity,
} from './reading';
import { findBook } from './bookCatalog';
import { courseVoice, fieldNotes } from './lessonMedia';
import { episodeById } from './studyOutline';
import { stageNumber } from './path';
import { rounds } from './microPractice';
import { Coach, Listen } from './Response';
import { sfx, stopAll } from './audio';
import { celebrate, go, openFromList, listState, scrollStudy } from './ui';
import { cardAudio, cardDefinition, cardRange, cardWord } from './wordAudio';
import { campusSource } from './campusAudio';
import { findOrder, dinerPath } from './diner';
import { firstShift } from './firstShift';
import { rolePath } from './dialoguePractice';
import { Icon } from './Icon';
import { Companion } from './Companion';
import { EchoLine } from './EchoLine';
import { SpokenLine, useSpokenWord } from './SpokenLine';
import type { BookWord } from './types';

const FAM_TH: Record<Familiarity, string> = {
  unseen: 'ใหม่',
  new: 'ใหม่',
  learning: 'กำลังจำ',
  familiar: 'คุ้นแล้ว',
  known: 'จำแม่น',
};

const sourceTitle = (card: BookWord) => card.role !== undefined
  ? (card.guided ? 'กะแรก · ' : 'สวมบท · ') + card.role + ' · ' + ((card.guided ? firstShift.find(j => j.key === card.role)?.title : undefined) ?? episodeById(card.role.split('-')[0])?.title_th ?? '')
  : card.lesson !== undefined
    ? 'ด่านที่ ' + stageNumber(card.lesson) + ' · ' + (episodeById(card.lesson)?.title_th ?? card.lesson)
    : roomSource(card.scene)?.title ? roomSource(card.scene)!.title
    : filmSource(card.scene)?.title ? 'Cinema · '+filmSource(card.scene)!.title
    : campusSource(card.scene) ? campusSource(card.scene)!.title
    : findOrder(card.scene) ? 'ฟังแล้วเสิร์ฟ · ' + findOrder(card.scene)!.level
    : card.scene !== undefined ? 'ฝึกพูด · ' + (rounds.find(r => r.id === card.scene)?.goal ?? card.scene)
      : (findBook(card.book)?.title ?? 'หนังสือ') + ' · หน้า ' + card.page;

const starters = ['C01','G01','T01'];
function WordStarter() {
  const { update }=useStore();
  const [index, choose]=useState(0);
  const lesson = starters[index];
  const note = fieldNotes[lesson];
  const word = note.focus;
  const line=useSpokenWord(courseVoice(lesson));
  return <section className="camp-paper word-starter">
    <div className="camp-row">
      <div>
        <span className="camp-cap">วลีเริ่มต้น {index+1}/{starters.length}</span>
        <h2>ลองเก็บวลีแรก</h2>
      </div>
      <Companion size={88} pose="read"/>
    </div>
    <div key={lesson} className="word-demo">
      <div className="camp-row">
        <h3 lang="en">{word}</h3>
        <Listen line={note.line} src={courseVoice(lesson)} onProgress={line.follow} title="ฟังประโยค"/>
      </div>
      <p lang="en">{note.meaning}</p>
      <blockquote><SpokenLine line={note.line} word={line.word} accent={note}/></blockquote>
    </div>
    <div className="word-starter-actions">
      <button className="camp-quiet" onClick={()=>{stopAll();choose((index+1)%starters.length);}}>
        <Icon name="repeat" size={17}/> เปลี่ยนวลี</button>
      <button className="camp-action" onClick={()=>{
        stopAll();
        update(pp=>saveWord(pp,{lesson,word,meaning:note.meaning,sentence:note.line}));
      }}><Icon name="save" size={17}/> เก็บลงสมุด</button>
    </div>
    <p className="word-start-tip">เมื่อเจอคำที่ชอบในหนังสือหรือบทเรียน แตะเก็บไว้พร้อมประโยคจริง แล้วกลับมาทวนที่นี่ได้</p>
    <div className="word-more">
      <button className="camp-link" onClick={()=>go('/books')}><Icon name="book" size={17}/> หนังสือ</button>
      <button className="camp-link" onClick={()=>go('/path')}><Icon name="trail" size={17}/> บทเรียน</button>
      <button className="camp-link" onClick={()=>go('/path/roles')}><Icon name="speech" size={17}/> สวมบท</button>
    </div>
  </section>;
}

function WordAudio({ card }: { card: BookWord }) {
  return <Listen line={card.meaning} src={cardDefinition(card)} title="ฟังความหมาย" />;
}

type WordView={filter:string;q:string;max:number;open:string};
function Source({ card,view }: { card: BookWord;view?:WordView }) {
  const href = card.role !== undefined
    ? rolePath(card.role, card.guided)
    : card.lesson !== undefined ? '/ep/' + card.lesson
      : roomSource(card.scene)?.path ? roomSource(card.scene)!.path
      : filmSource(card.scene)?.path ? filmSource(card.scene)!.path
      : campusSource(card.scene) ? campusSource(card.scene)!.path
      : findOrder(card.scene) ? dinerPath(card.scene)
      : card.scene !== undefined ? '/shift/' + card.scene
        : bookUrl(card.book, card.page);
  return (
    <button className="eb-link word-source" onClick={() => roomSource(card.scene) || filmSource(card.scene) || campusSource(card.scene) || (view && card.book) ? openFromList('/words',view??{},href) : go(href)}>
      {sourceTitle(card)} ↗
    </button>
  );
}

function WordNotes({ card,view }: { card: BookWord;view:WordView }) {
  const { update } = useStore();
  const notes=useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState(card.own ?? '');
  const [meaning, setMeaning] = useState(card.meaning);
  const selected=clozeSentence(card.sentence,card.word,card.book?card.wordAt:undefined);
  const source=cardAudio(card);
  const {word,follow}=useSpokenWord(source??'');
  const lesson=card.lesson && fieldNotes[card.lesson]?.line===card.sentence && fieldNotes[card.lesson]?.focus===card.word ? card.lesson : undefined;
  const changed = (card.own ?? '') !== own || card.meaning !== meaning;
  const english = (t: string) => /[a-z]/i.test(t) && !/[\u0E00-\u0E7F]/.test(t);
  const valid = english(meaning) && (!own.trim() || english(own));
  useLayoutEffect(()=>{
    // Bring the top of a newly expanded card into view without taking keyboard focus.
    const article=notes.current?.closest('article');
    if (article && article.getBoundingClientRect().top>window.innerHeight*.37) {
      article.scrollIntoView({block:'start',behavior:'instant'});
    }
  },[]);
  return <>
    <div className="word-listen" ref={notes}>
    {lesson ? <EchoLine id={lesson}/> : <blockquote lang="en">
      <SpokenLine line={card.sentence} word={word} accent={selected ? {focus:selected.match,focusAt:selected.before.length} : undefined}/>
    </blockquote>}
    <div className="eb-actions">
      <Listen line={card.word} src={cardWord(card)} title={card.word.includes(' ')?'ฟังวลี':'ฟังคำ'} />
      {meaning === card.meaning && <WordAudio card={card} />}
      {!lesson && <Listen line={card.sentence} src={source} range={cardRange(card)} title="ฟังประโยค" onProgress={follow} />}
      <Source card={card} view={view}/>
      {card.book && <button className="eb-link" disabled={changed} onClick={()=>openFromList('/words',view,'/books/listen',{phrase:card.word})}>
        ค้นตัวอย่างในหนังสือ ↗
      </button>}
    </div>
    </div>
    <label className="eb-field">Meaning in your own words
      <textarea rows={3} lang="en" maxLength={180} value={meaning} onChange={e => setMeaning(e.target.value)}/>
    </label>
    <label className="eb-field">My sentence
      <textarea lang="en" value={own} maxLength={280} onChange={e => setOwn(e.target.value)} rows={2}
        placeholder={`Use “${card.word}” in your own sentence…`} />
    </label>
    {!valid && <small>เขียนเป็นภาษาอังกฤษง่าย ๆ ได้เลย</small>}
    <div className="eb-actions">
      <button className="eb-tool" disabled={!valid || !changed} onClick={() => {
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
      }}>ลบคำนี้</button>
    </div>
    {card.own && !changed && <Coach key={card.own} task={`Can I use "${card.word}" this way? My sentence: ${card.own}`} />}
  </>;
}

/** Words 2.0: 60-Second Eng→Eng Cloze-in-Context Sprint card. */
function ClozeSprintCard({
  card, remaining, combo, secondsLeft, sprintXp, onRated,
}: {
  card: BookWord;
  remaining: number;
  combo: number;
  secondsLeft: number;
  sprintXp: number;
  onRated: (grade: 'again' | 'good' | 'easy') => void;
}) {
  const [show, reveal] = useState(false);
  const [guess, setGuess] = useState('');
  const { update } = useStore();
  const phrase=card.word.includes(' ');
  const cloze = clozeSentence(card.sentence, card.word, card.book?card.wordAt:undefined);

  const rate = (grade: 'again' | 'good' | 'easy') => {
    stopAll();
    update(pp => reviewWordGrade(pp,card,grade,undefined,undefined,undefined,exactMatch&&grade!=='again'?'recall':'rate'));
    sfx(grade === 'again' ? 'no' : 'ok');
    onRated(grade);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]') ||
        (e.target as HTMLElement).closest('input,textarea,select,button,a,summary,[contenteditable="true"]')) return;
      if (!show && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); reveal(true); }
      else if (show && e.key === '1') { e.preventDefault(); rate('again'); }
      else if (show && e.key === '2') { e.preventDefault(); rate('good'); }
      else if (show && e.key === '3') { e.preventDefault(); rate('easy'); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [show, card]);

  const normalize = (value:string) => wordKey(value).replace(/[,.!?]+$/,'').trim().replace(/\s+/g,' ');
  const exactMatch = normalize(guess) === normalize(card.word);

  return (
    <div className="eb-paper word-recall sprint-card">
      <div className="sprint-hud">
        <span className="sprint-pill">เหลือ {remaining} คำ</span>
        <span className={'sprint-pill' + (combo >= 2 ? ' is-fire' : '')}>
          {combo >= 2 ? `ติดกัน ${combo}` : `+${sprintXp} XP`}
        </span>
        <span className="sprint-pill" aria-label="เวลาสปรินต์">
          {secondsLeft > 0 ? `${secondsLeft} วิ` : 'ไม่จับเวลา'}
        </span>
      </div>
      <div hidden={!secondsLeft} className="sprint-timer-bar" aria-hidden="true">
        <i style={{ width: `${Math.max(0, Math.min(100, (secondsLeft / 60) * 100))}%` }} />
      </div>

      <span className="eb-kicker">{phrase?'เติมวลีจากประโยคที่เก็บไว้':'เติมคำจากประโยคที่เก็บไว้'}</span>

      <blockquote className="sprint-cloze" lang="en">
        {cloze ? (
          <>
            {show?cloze.before:hideRepeatedAnswer(cloze.before,card.word)}
            <mark className={'sprint-blank' + (show ? ' is-shown' : '')}>
              {show ? cloze.match : '______'}
            </mark>
            {show?cloze.after:hideRepeatedAnswer(cloze.after,card.word)}
          </>
        ) : (
          show ? card.sentence : 'Listen to the meaning. Which phrase is it?'
        )}
      </blockquote>

      <div className="sprint-hint-box">
        <small>ความหมายภาษาอังกฤษ</small>
        <p className="ink-meaning" lang="en">{card.meaning}</p>
        <div className="eb-actions sprint-audio-row">
          <WordAudio card={card} />
          <Listen line={card.sentence} src={cardAudio(card)} range={cardRange(card)} title="ฟังประโยค (คำใบ้)" slow />
        </div>
      </div>

      {!show ? (
        <form onSubmit={e => { e.preventDefault(); reveal(true); }}>
          <input
            lang="en"
            aria-label={phrase?'พิมพ์วลีที่หายไป หรือเว้นว่างแล้วเปิดเฉลย':'พิมพ์คำที่หายไป หรือเว้นว่างแล้วเปิดเฉลย'}
            maxLength={80}
            autoComplete="off"
            placeholder={phrase?'Type the missing phrase…':'Type the missing word…'}
            value={guess}
            onChange={e => setGuess(e.target.value)}
          />
          <button className="eb-primary">เปิดเฉลย →</button>
        </form>
      ) : (
        <div className="sprint-reveal">
          <div className="sprint-answer-word">
            <h2 lang="en">{card.word}</h2>
            <Listen line={card.word} src={cardWord(card)} title={card.word.includes(' ')?'ฟังวลี':'ฟังคำ'} />
          </div>
          {guess.trim() && (
            <p className={'sprint-guess ' + (exactMatch ? 'is-hit' : '')} lang="en">
              {exactMatch ? '✓ Spot on! ' : 'Your guess: '}{guess.trim()}
            </p>
          )}
          {card.own && <p className="sprint-own" lang="en">My sentence · {card.own}</p>}
          <div className="eb-actions sprint-source-row">
            <Listen line={card.sentence} src={cardAudio(card)} range={cardRange(card)} title="ฟังเต็มประโยค" />
            <Source card={card} />
          </div>
          <div className="sprint-grades" role="group" aria-label="ประเมินความจำ">
            <button type="button" className="eb-tool grade-again" onClick={() => rate('again')}>
              <b>อีกครั้ง</b><small>พรุ่งนี้ · +1 XP</small>
            </button>
            <button type="button" className="eb-primary grade-good" onClick={() => rate('good')}>
              <b>จำได้</b><small>{interval(card,'good')} วัน · +5 XP</small>
            </button>
            <button type="button" className="eb-tool grade-easy" onClick={() => rate('easy')}>
              <b>ง่ายมาก</b><small>{interval(card,'easy')} วัน · +7 XP</small>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Words({ start }: { start?: string }) {
  const { p } = useStore();
  const all = savedWords(p);
  const knownTotal = knownWordCount(p);
  const today = todayISO();
  const pending = all.filter(w => w.due <= today).sort(wordPriority);
  const [entry]=useState(()=>listState('/words',{q:'',filter:start==='cinema'?'cinema':start==='pet'?'pet':'all',max:24,open:''}));
  const [q, setQ] = useState(entry.filters.q);
  const [filter, setFilter] = useState(entry.filters.filter);
  const [review, setReview] = useState(start === 'review' && !!pending.length);
  const [rated, setRated] = useState(0);
  const [known, setKnown] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [sprintXp, setSprintXp] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [speedRound, setSpeed] = useState(false);
  const [max,setMax]=useState(entry.filters.max);
  const [open,setOpen]=useState(entry.filters.open);
  useEffect(()=>{
    if(entry.y===undefined) return;
    const frame=requestAnimationFrame(()=>scrollStudy(entry.y));
    return ()=>cancelAnimationFrame(frame);
  },[entry]);

  const search = wordKey(q.trim());
  const shown = all.filter(w => {
    if (filter === 'phrases' && !w.word.includes(' ')) return false;
    if (filter === 'hard' && !w.difficult || filter === 'due' && w.due > today ||
      filter === 'roles' && !w.role || filter === 'lessons' && !w.lesson || filter === 'shift' && (!w.scene || !!campusSource(w.scene)||!!filmSource(w.scene)||!!roomSource(w.scene)) ||
      filter === 'pet' && !roomSource(w.scene) ||
      filter === 'cinema' && !filmSource(w.scene) ||
      filter === 'campus' && !campusSource(w.scene) || filter === 'books' && !w.book) return false;
    return !search || [w.word, w.meaning, w.sentence, w.own, w.lesson, sourceTitle(w)].map(t=>wordKey(t??'')).join(' ').includes(search);
  });
  const selected = new Set(shown.map(keyOf));
  const due = pending.filter(w => selected.has(keyOf(w)));
  const next = shown.map(w => w.due).sort()[0];
  const filtered = !!search || filter !== 'all';

  const radio = () => {
    openFromList('/words',{filter,q,max,open},'/radio/words');
    // The URL never contains the learner's search, notes or vocabulary.
    if (filtered) history.replaceState({...history.state,ebRadio:shown.map(keyOf)},'');
  };

  const resetRound = () => {
    setReview(false); setRated(0); setKnown(0); setCombo(0); setBestCombo(0); setSprintXp(0); setSecondsLeft(60); setOpen('');
  };

  useEffect(() => () => stopAll(), []);

  useEffect(() => {
    if (speedRound && secondsLeft===0) stopAll();
    if (!review || !due.length || !speedRound || secondsLeft===0) return;
    const t = window.setInterval(() => { if (!document.hidden) setSecondsLeft(s0 => Math.max(0,s0 - 1)); }, 1000);
    return () => window.clearInterval(t);
  }, [review, speedRound, secondsLeft===0, due.length>0]);

  return (
    <div className="eb-words">
      <div className="camp-row">
        <button className="eb-link" onClick={() => go('/books')}>← ห้องสมุด</button>
        {(!review || !due.length) && <button className="eb-link" onClick={()=>openFromList('/words',{filter,q,max,open},'/plan/words')}>คลังศัพท์ BU ↗</button>}
      </div>
      <header className="lib-heading">
        <h1>สมุดคำศัพท์ <small>{all.length} คำ · คุ้นแล้ว {knownTotal} คำ</small></h1>
        <span className="eb-kicker">English → English</span>
      </header>

      {!review && <button className="camp-quiet" onClick={()=>openFromList('/words',{filter,q,max,open},'/memory')}>
        <Icon name="layers" size={18}/>ทวนตามความจำ · {pending.length?pending.length+' คำถึงคิว':'ดูรอบถัดไป'}<Icon name="next" size={16}/>
      </button>}
      {!all.length ? (
        <WordStarter/>
      ) : (
        <>
          {review && due.length ? (
            <>
              {speedRound && !secondsLeft && <div className="word-clock-result camp-paper" role="status">
                <h2>ครบ 1 นาที · ทวนไป {rated} คำ</h2>
                <p>เหลือ {due.length} คำ เลือกจังหวะที่อยากฝึกต่อได้เลย</p>
                <div className="word-starter-actions">
                  <button className="camp-quiet" onClick={()=>setSpeed(false)}>ทวนแบบไม่จับเวลา</button>
                  <button className="camp-action" onClick={()=>{setRated(0); setKnown(0); setCombo(0); setBestCombo(0); setSprintXp(0); setSecondsLeft(60);}}>อีก 1 นาที</button>
                </div>
              </div>}
              {(!speedRound || !!secondsLeft) && <ClozeSprintCard
                key={keyOf(due[0])}
                card={due[0]}
                remaining={due.length}
                combo={combo}
                secondsLeft={speedRound ? secondsLeft : 0}
                sprintXp={sprintXp}
                onRated={grade => {
                  const ok = grade !== 'again';
                  const nextRated = rated + 1;
                  setRated(nextRated);
                  if (ok) {
                    setKnown(v => v + 1);
                    setCombo(combo+1); setBestCombo(b => Math.max(b,combo+1));
                    setSprintXp(x => x + (grade === 'easy' ? 7 : 5));
                  } else {
                    setCombo(0);
                    setSprintXp(x => x + 1);
                  }
                  if (due.length === 1) {
                    sfx('win');
                    celebrate();
                  }
                }}
              />}
              <button className="eb-link" onClick={() => { stopAll(); setReview(false); }}>พักก่อน · กลับสมุดคำศัพท์</button>
            </>
          ) : (
            <>
              {(shown.length > 0 || rated > 0) && (
                <div className="eb-paper word-summary">
                  <div className="word-brief">
                    <Companion pose={due.length?'listen':'win'} size={108}/>
                    <div>
                    <h2>
                      {due.length
                        ? `มี ${due.length} คำให้ทวน`
                        : rated
                          ? `ทวนแล้ว ${rated} คำ! (+${sprintXp} XP${bestCombo >= 2 ? ` · ติดกัน ${bestCombo}` : ''})`
                          : filtered ? 'กลุ่มนี้ทวนครบแล้ว' : 'วันนี้ทวนครบแล้ว ✓'}
                    </h2>
                    {!due.length && !!rated && (
                      <p role="status">
                        จำได้ {known} คำ{known < rated && <> · อีก {rated - known} คำจะกลับมาทวนพรุ่งนี้</>}
                      </p>
                    )}
                    <small>
                      {due.length
                        ? 'ฟังความหมายแล้วเติมคำในประโยค'
                        : next ? 'พบกันรอบถัดไป ' + thaiDate(next, false) : 'เลือกกลุ่มอื่นเพื่อทวนต่อ'}
                    </small>
                    </div>
                  </div>
                  <div className="word-modes">
                    {due.length>0 && <label className="word-round-control">
                      <input type="checkbox" checked={speedRound} onChange={e=>setSpeed(e.currentTarget.checked)}/> จับเวลา 60 วินาที
                    </label>}
                    <div>
                      {due.length ? <button className="camp-action" data-start-audio onClick={() => {
                          setOpen(''); setRated(0); setKnown(0); setCombo(0); setBestCombo(0); setSprintXp(0); setSecondsLeft(60); setReview(true);
                        }}>{speedRound?'เริ่ม 60 วิ':'เริ่มทวน'}<Icon name="next" size={18}/></button> :
                        <button className="camp-action" onClick={() => go('/books')}>อ่านต่อ<Icon name="next" size={18}/></button>}
                      {!!shown.length && <button className="camp-quiet" onClick={radio}>
                        <Icon name="headset" size={18}/>ฟัง {shown.length.toLocaleString('en')} คำ
                      </button>}
                    </div>
                  </div>
                </div>
              )}

              <div className="word-filters">
                <input
                  type="search"
                  aria-label="ค้นหาคำศัพท์"
                  placeholder="ค้นหาคำ ความหมาย หรือชื่อเรื่อง"
                  value={q}
                  onChange={e => { resetRound(); setQ(e.target.value); setMax(24); }}
                />
                <select aria-label="แสดงคำศัพท์" value={filter} onChange={e => { resetRound(); setFilter(e.target.value); setMax(24); }}>
                  <option value="all">ทุกคำ</option>
                  <option value="phrases">เฉพาะวลี</option>
                  <option value="books">จากหนังสือ</option>
                  <option value="lessons">จากด่าน</option>
                  <option value="pet">จากห้องของน้อง</option>
                  <option value="cinema">จาก Cinema</option>
                  <option value="shift">จากฝึกพูด</option>
                  <option value="campus">จากวิชา BU</option>
                  <option value="roles">จากสวมบท</option>
                  <option value="hard">คำที่ยังยาก</option>
                  <option value="due">ถึงเวลาทวน</option>
                </select>
              </div>

              {!shown.length && (
                <p>
                  ยังไม่มีคำในกลุ่มนี้{' '}
                  <button className="eb-link" onClick={() => { resetRound(); setFilter('all'); setQ(''); }}>ดูทุกคำ</button>
                </p>
              )}

              <div className="word-list">
                {shown.slice(0, max).map(card => {
                  const fam = wordFamiliarity(card);
                  return (
                    <article className="eb-paper" key={keyOf(card)}>
                      <button
                        className="word-title"
                        aria-expanded={open === keyOf(card)}
                        onClick={() => { stopAll(); setOpen(keyOf(card) === open ? '' : keyOf(card)); }}
                      >
                        <strong lang="en">
                          {card.word}
                          <em className="eb-fam-pill" data-fam={fam}>{card.memory?steps[memoryStep(card)][1]:FAM_TH[fam]}</em>
                        </strong>
                        <span lang="en">{card.meaning}</span>
                        <small>{card.difficult && 'คำยาก · '}{card.due <= today ? 'ทวนวันนี้' : thaiDate(card.due, false)}</small>
                        <span aria-hidden="true">{open === keyOf(card) ? '−' : '＋'}</span>
                      </button>
                      {open === keyOf(card) && <div className="word-notes"><WordNotes card={card} view={{filter,q,max,open}}/></div>}
                    </article>
                  );
                })}
              </div>
              {shown.length > max && <button className="sb-all" onClick={() => setMax(max + 24)}>ดูเพิ่ม</button>}
            </>
          )}
        </>
      )}
      <p className="lib-credit">
        คำจากคลิปเสริมและบทเรียนเดิมอยู่ใน <button className="eb-link" onClick={() => go('/vocab')}>คลังคำเดิม ↗</button>
      </p>
    </div>
  );
}
