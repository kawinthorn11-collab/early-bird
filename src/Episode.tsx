import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { lessonQuestion, TRACKS, type Episode, type Scene } from './lessonScript';
import { loadEpisode } from './lessonBank';
import { stopAll, asset } from './audio';
import { QuestionCard } from './Quiz';
import { CourseStage } from './CourseStage';
import { courseDraft, freshRun, saveRun, stepTo } from './courseProgress';
import { useStore, addXp, markDone, DAY } from './store';
import { Back, Card, celebrate, go, rich, scrollStudy } from './ui';
import { CountUp } from './motion';
import { PATH, ICON, weekRoute, stageTitle } from './path';
import { FREE_DAYS, useSignedIn } from './membership';
import { LoginGate, NotionAfterLesson } from './Account';
import { FoodEarned } from './Pet';
import { DISH } from './petCare';
import type { LogEntry } from './notion';
import { studyStreak } from './streak';
import { todayISO } from './dates';

const FullLesson = lazy(()=>import('./FullLesson'));
const MinuteLesson = lazy(()=>import('./MinuteLesson'));

/** Explain the rule in your own words: putting it into words is one of the strongest ways to remember it. */
function TeachBack({ ep }: { ep: Episode }) {
  const { p, update } = useStore();
  const k = `b2-teach-${ep.id}`;
  const [text, setText] = useState(p.myAnswers[k]?.th ?? '');
  const [saved, setSaved] = useState(!!p.myAnswers[k]);
  const tip = ep.scenes.find((s): s is Extract<Scene, { k: 'tip' }> => s.k === 'tip');
  return (
    <div className="teach-back">
      <h3>สอนกลับ 1 ประโยค</h3>
      <p className="small muted">ถ้าต้องอธิบายตอนนี้ให้เพื่อนฟัง จะพูดว่าอะไร (ไทยหรืออังกฤษก็ได้)</p>
      <textarea rows={3} value={text} onChange={(e) => { setText(e.target.value); setSaved(false); }} aria-label="อธิบายด้วยคำของฉัน" />
      <button disabled={!text.trim() || saved} onClick={() => { update((pp) => { pp.myAnswers[k] = { th: text.trim(), en: '' }; }); setSaved(true); }}>{saved ? 'บันทึกแล้ว' : 'บันทึก'}</button>
      {saved && tip && <p className="small">เทียบกับสรุปของครู: {rich(tip.text)}</p>}
    </div>
  );
}

export function SheetLink({ id, label = 'ดาวน์โหลดชีทสรุป A4 (PDF)' }: { id: string; label?: string }) {
  return <a className="button sheet-btn" href={asset(`sheets/${id}.pdf`)} download={`EarlyBird-${id}.pdf`} target="_blank" rel="noopener">
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>{label}</a>;
}

export function EpisodePage({ id, minute=false }: { id: string; minute?: boolean }) {
  const signed=useSignedIn();
  const stop=PATH.find(x=>x.kind==='ep' && x.id===id);
  if (!stop) return <div className="card">ไม่พบด่านนี้ <Back to="/path" /></div>;
  if (stop.day>FREE_DAYS && signed!==true) return <LoginGate day={stop.day} checking={signed===null}/>;
  if (minute) return <MinuteLesson key={id} stop={stop} member={signed===true}/>;
  return <LessonLoader key={id} id={id}/>;
}

function LessonLoader({id}:{id:string}) {
  const [ep,set]=useState<Episode>();
  const [failed,fail]=useState(false);
  useEffect(()=>{
    let active=true;
    loadEpisode(id).then(data=>{if (active) set(data);}).catch(()=>{if (active) fail(true);});
    return ()=>{active=false;};
  },[id]);
  if (failed) return <div className="eb-empty eb-paper">
    <p role="alert">ยังโหลดเนื้อหาด่านนี้ไม่ได้ ลองเช็กอินเทอร์เน็ตแล้วเปิดอีกครั้ง</p>
    <button className="eb-tool" onClick={()=>location.reload()}>โหลดใหม่</button> <Back to="/path"/>
  </div>;
  if (!ep) return <div className="center pad" role="status">กำลังเปิดด่าน…</div>;
  return <LessonRoom ep={ep}/>;
}

function LessonRoom({ep}:{ep:Episode}) {
  const id=ep.id;
  const { p, update } = useStore();
  const [phase, setPhase] = useState<'stage' | 'watch' | 'done'>('stage');
  const [missed, setMissed] = useState<number[]>([]);
  const [review, setReview] = useState(0);
  useLayoutEffect(() => { scrollStudy(); return () => stopAll(); },[phase]);
  const opened = useRef(Date.now());
  const [logged, setLogged] = useState<LogEntry | null>(null);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [first, setFirst] = useState(false);
  const [key, setKey] = useState(false);
  const [watched, setWatched] = useState(false);
  const items = useMemo(() => ep.quiz.map((_, i) => lessonQuestion(ep, i)), [ep]);
  const prev = p.b2?.eps[ep.id];
  const stop = PATH.find((x) => x.id === ep.id);
  const back=history.state?.ebBack==='/path/find'?'/path/find':weekRoute(ep.week);
  const following = PATH.find(x=>x.day>(stop?.day ?? 0) && !p.b2?.eps[x.id])
    ?? PATH.find(x=>x.id!==id && !p.b2?.eps[x.id]);
  const startQuiz=()=>{
    update(pp=>saveRun(pp,id,stepTo(courseDraft(pp,id)??freshRun(),4)));
    setPhase('stage');
  };
  const showFull=()=>{ setKey(false); setPhase('watch'); };
  const finish = (ok: number, n: number) => {
    const picks=courseDraft(p,id)?.picks ?? [];
    setMissed(picks.flatMap((answer,i)=>items[i]?.answer===answer?[]:[i]));
    setReview(0);
    setFirst(!p.b2?.eps[ep.id]);
    setScore([ok, n]); setPhase('done'); celebrate(ok / Math.max(1, n) >= 0.8);
    const today = todayISO();
    setLogged({ lesson: ep.title_th, day: stop?.day ?? 0, level: ep.level, minutes: Math.round((Date.now() - opened.current) / 60000), score: Math.round((100 * ok) / Math.max(1, n)), streak: studyStreak(p, today, true).current });
    update((pp) => {
      saveRun(pp,id,null);
      const b = (pp.b2 ??= { start: todayISO(), eps: {} });
      const best = Math.round((100 * ok) / Math.max(1, n));
      if (!b.eps[ep.id]) addXp(pp, 60 + ok * 5);
      b.eps[ep.id] = { done: todayISO(), best: Math.max(best, b.eps[ep.id]?.best ?? 0) };
      markDone(pp, `b2-${ep.id}`);
      // spaced retrieval: two questions from this clip come back tomorrow, then 3, 7 and 16 days later (wrong ones are already scheduled)
      const now = Date.now();
      items.filter((q) => !pp.srs[q.id]).slice(0, 2).forEach((q) => { pp.srs[q.id] = { skill: q.skill, qid: q.id, stage: 0, due: now + DAY }; });
    });
  };
  if (phase === 'stage') return <CourseStage ep={ep} items={items} openClass={showFull}
    sheet={<SheetLink id={id} label="ชีท A4"/>} finish={finish}/>;
  if (phase === 'done') return <div className="ep-page cw-finished">
    <Back to={back}/>
    <Card className="center finish">
      <span className="eb-kicker">{stop && stageTitle(stop)} · {ep.level}</span>
      <h1>{ep.title_th}</h1>
      <ScoreReveal ok={score[0]} n={score[1]} />
      <p>{!missed.length?'ถูกครบทุกข้อ เก็บวลีที่ชอบไปใช้สักประโยค': 'เก็บข้อที่พลาดไว้ทวนแล้ว ลองอีกครั้งได้โดยไม่เปลี่ยนคะแนนด่านนี้'}</p>
      {first && <FoodEarned emoji={DISH[ep.track][0]} th={DISH[ep.track][1]} />}
      <div className="row center">
        {following && <button className="eb-primary" onClick={()=>go(following.to)}>ไป{stageTitle(following)} →</button>}
        <button className="eb-tool" onClick={()=>go(weekRoute(ep.week))}>กลับแผนที่</button>
      </div>
      {logged && <NotionAfterLesson entry={logged} logKey={'ep:'+ep.id}/>}
      {missed.length>0 && <details className="cw-revise">
        <summary>{review===missed.length?'ทวนครบแล้ว':'ลองข้อที่พลาดอีกครั้ง'} · {review}/{missed.length}</summary>
        {review<missed.length && <Retry key={review} item={items[missed[review]]} next={()=>setReview(review+1)}/>}
      </details>}
      <TeachBack ep={ep} />
      <div className="row center"><SheetLink id={ep.id} label="เก็บชีทสรุป A4"/>
        <button onClick={()=>{opened.current=Date.now();startQuiz();}}>ทำแบบฝึกซ้ำ</button>
        <button onClick={()=>setPhase('stage')}>ฟังฉากแรกอีกครั้ง</button>
      </div>
    </Card>
  </div>;
  return <div className="ep-page cw-full">
    <nav className="episode-links" aria-label="บทสอนเต็ม">
      <button className="eb-tool" onClick={()=>setPhase('stage')}>← กลับเข้าด่าน</button>
      <button className="eb-tool" onClick={startQuiz}>ไปแบบฝึก</button>
      <SheetLink id={id} label="สรุป A4"/>
    </nav>
    <header className={'ep-head tone-'+ep.track}>
      <p className="ep-tags"><span className="sb-chip">{ICON[ep.track]} {TRACKS[ep.track].th} · {ep.level}</span>
        {prev && <span className="ep-passed">ผ่านแล้ว {prev.best}%</span>}</p>
      <h1 className="ep-h1">{ep.title_th}</h1>
      <p className="ep-en" lang="en">{ep.title_en}</p>
    </header>
    <Suspense fallback={<p role="status">กำลังเปิดบทสอนเต็ม…</p>}>
      <FullLesson ep={ep} reveal={watched||key} onEnd={()=>setWatched(true)}/>
    </Suspense>
    <div className="row">
      <button className="eb-primary" onClick={()=>setPhase('stage')}>กลับเข้าด่าน</button>
      <button onClick={startQuiz}>ไปแบบฝึก →</button>
      <button className="ghost" aria-expanded={key} onClick={()=>setKey(!key)}>{key?'ซ่อนเฉลย':'ดูเฉลยทั้งหมด'}</button>
    </div>
    {key && <Card className="answer-key"><h3>เฉลยแบบฝึก</h3><ol>{ep.quiz.map((q,i)=><li key={i}>
      <span lang="en">{rich(q.q)}</span> → <b lang="en">{q.o[q.a]}</b><br/><small className="muted">{q.coach||q.why}</small>
    </li>)}</ol></Card>}
  </div>;
}

function Retry({item,next}:{item:ReturnType<typeof lessonQuestion>;next:()=>void}) {
  const [answered,choose]=useState(false);
  return <div><QuestionCard q={item} onAnswered={()=>choose(true)}/>
    {answered && <button className="eb-tool" onClick={next}>ทวนข้อนี้แล้ว →</button>}
  </div>;
}

/** Lesson result: a ring fills while the score counts up, then a grade stamp lands. */
function ScoreReveal({ ok, n }: { ok: number; n: number }) {
  const pct = Math.round((100 * ok) / Math.max(1, n));
  const [id] = useState(() => `score-${Math.random()}`);
  const grade = pct === 100 ? 'PERFECT' : pct >= 80 ? 'A' : pct >= 60 ? 'B' : 'C';
  return (
    <div className={`score-reveal g-${grade}`} style={{ '--p': pct } as CSSProperties}>
      <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" /><circle className="fill" cx="60" cy="60" r="50" pathLength={100} /></svg>
      <div className="score-num"><b><CountUp to={ok} id={id} ms={900} /></b><small>/ {n}</small></div>
      <span className="grade-stamp" aria-label={`เกรด ${grade}`}>{grade}</span>
      <img className="score-marco" src={asset(`art/marco-${pct >= 80 ? 'wow' : 'think'}.png`)} alt="" width={84} />
    </div>
  );
}
