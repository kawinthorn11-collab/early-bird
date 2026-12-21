import { useEffect, useMemo, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { shuffled } from './shuffle';
import { sfx } from './audio';
import { Check, burst, cheer, comfort, flash, rich, LETTERS } from './ui';
import { announceAnswer } from './motion';
import { useStore, recordAnswer, markDone } from './store';
import skills from '../content/skills.json';
import type { MCQ } from './types';

// A hint needs only the name of the skill or unit, not the other courses' question banks.
const units = new Map(Object.values(import.meta.glob<[string,string][]>('../content/courses/*.json',
  {eager:true,query:'?headings',import:'default'})).flat());
const skillName = (id:string) => skills.find(s=>s.id===id)?.name_th ?? id;

/** Feedback panel shown after every answer: why the right one is right AND why each wrong option is wrong. */
export function Explain({ q, picked }: { q: MCQ; picked: number }) {
  const [all, setAll] = useState(false);
  const ok = picked === q.answer;
  return (
    <div className={`explain ${ok ? 'ok' : 'no'}`}>
      <div className="explain-head">{ok ? cheer() : comfort()}</div>
      {!ok && q.why_wrong[picked] && <p><b>ที่เลือก "{q.options[picked]}" ผิดเพราะ:</b> {q.why_wrong[picked]}</p>}
      <p><b>คำตอบคือ "{q.options[q.answer]}":</b> {q.explanation_th}</p>
      {q.why_wrong.some(Boolean) && <button className="link" onClick={() => setAll(!all)}>{all ? 'ซ่อน' : 'ดูว่าทำไมตัวเลือกอื่นผิดทุกตัว'}</button>}
      {all && (
        <ul className="why">
          {q.options.map((o, i) => i !== q.answer && <li key={i}><b>{o}</b>: {q.why_wrong[i]}</li>)}
        </ul>
      )}
      <div className="muted small">{units.has(q.skill) ? `หน่วย: ${units.get(q.skill)}` : `กฎ: ${skillName(q.skill)}`}</div>
    </div>
  );
}

export function QuestionCard({ q, onAnswered, context, selected }: { q: MCQ; selected?: number | null; onAnswered: (ok: boolean, picked: number) => void; context?: ReactNode }) {
  const [ownPick, setPicked] = useState<number | null>(null);
  // Course practice owns the selection so another device can restore it while a question is open.
  const picked = selected === undefined ? ownPick : selected;
  const choose = (i: number, e: MouseEvent<HTMLElement>) => {
    if (picked !== null) return;
    if (selected === undefined) setPicked(i);
    sfx(i === q.answer ? 'ok' : 'no');
    if (i === q.answer) burst(e, 'var(--green)');
    flash(i === q.answer);
    announceAnswer(i === q.answer);
    onAnswered(i === q.answer, i);
  };
  return (
    <div className={`qcard ${picked !== null && picked !== q.answer ? 'missed' : ''}`}>
      {context}
      <div className="stem">{rich(q.stem.replace(/___/g, '_____'))}</div>
      <div className="opts">
        {q.options.map((o, i) => {
          const state = picked === null ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
          return (
            <button key={i} onClick={(e) => choose(i, e)} className={`opt ${state} ${picked === i ? 'picked' : ''}`}>
              <span className="optn">{state === 'right' ? <Check size={16} /> : state === 'wrong' ? <Check size={16} cross /> : LETTERS[i]}</span>{o}
              {state === 'right' && picked === i && <span className="plus-one" aria-hidden="true">+1</span>}
            </button>
          );
        })}
      </div>
      {picked !== null && <Explain q={q} picked={picked} />}
    </div>
  );
}

/** Runs a list of questions one by one. Records stats + SRS for each answer. */
export function Quiz({ items, onDone, title, srsKeys, context, onIndex, completionKey }: {
  items: MCQ[]; onDone: (score: number, total: number) => void; title?: string; srsKeys?: string[]; context?: (q: MCQ) => ReactNode; onIndex?: (i: number) => void; completionKey?:string;
}) {
  // True/False/Not Given keeps its fixed order, like the real IELTS paper
  const qs = useMemo(() => items.map((q) => (q.options.some((o) => /^not given$/i.test(o)) ? q : shuffled(q))), [items]);
  const { update } = useStore();
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [marks, setMarks] = useState<boolean[]>([]);
  const combo = marks.length - 1 - marks.lastIndexOf(false);
  useEffect(() => { onIndex?.(i); }, [i]);
  if (!qs.length) return <div className="card">ยังไม่มีข้อในหมวดนี้ <button onClick={() => onDone(0, 0)}>ไปต่อ</button></div>;
  const q = qs[i];
  return (
    <div>
      <div className="quiz-top"><span>{title}</span><span>ข้อ {i + 1}/{qs.length} · ถูก <span className="bump" key={score}>{score}</span></span></div>
      <ol className="qdots" aria-hidden="true">{qs.map((_, k) => <li key={k} className={k < marks.length ? (marks[k] ? 'ok' : 'no') : k === i ? 'now' : ''} style={{ '--k': k } as CSSProperties} />)}</ol>
      {answered && combo >= 3 && <div className="q-combo" key={i} role="status">ถูก {combo} ข้อติด</div>}
      <QuestionCard key={`${q.id}-${i}`} q={q} context={context?.(q)} onAnswered={(ok) => {
        setAnswered(true);
        setMarks((m) => [...m, ok]);
        if (ok) setScore((s) => s + 1);
        update((p) => {
          recordAnswer(p, items[i], ok, srsKeys?.[i]);
          if (completionKey && i+1===items.length) markDone(p,completionKey);
        });
      }} />
      {answered && (
        <button className="primary next" onClick={() => {
          setAnswered(false);
          if (i + 1 < qs.length) setI(i + 1); else onDone(score, qs.length);
        }}>{i + 1 < qs.length ? 'ข้อต่อไป →' : 'ดูผล →'}</button>
      )}
    </div>
  );
}
