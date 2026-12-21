import { useMemo, useState } from 'react';
import type { MCQ } from './types';
import { QuestionCard } from './Quiz';
import { shuffle } from './practice';
import { useStore, recordAnswer } from './store';
import { answerAt, courseDraft, saveRun, scoreOf, type CourseDraft } from './courseProgress';
import { Icon } from './Icon';
import { scrollStudy } from './ui';

type Props = {
  id: string; draft: CourseDraft; items: MCQ[];
  onDone: (ok: number, total: number) => void; rest: () => void;
};

export function CoursePractice({ id, draft, items, onDone, rest }: Props) {
  const { update } = useStore();
  const [paused, setPaused] = useState(false);
  const { cursor, picks } = draft;
  const q = items[cursor];
  const order = useMemo(() => {
    const indexes = q.options.map((_,i)=>i);
    return q.options.some(o=>/^not given$/i.test(o)) ? indexes : shuffle(indexes);
  }, [q]);
  const shown: MCQ = { ...q, answer: order.indexOf(q.answer),
    options: order.map(i=>q.options[i]), why_wrong: order.map(i=>q.why_wrong[i]) };
  const answered = picks.length > cursor;
  const right = scoreOf(items, picks);
  const end = cursor === items.length - 1;
  const checkpoint = !end && (cursor+1)%4===0;
  const advance = () => {
    if (end) return onDone(right, items.length);
    update(p=>{
      const current = courseDraft(p,id);
      if (current && current.cursor===cursor && current.picks.length===cursor+1)
        saveRun(p,id,{...current,cursor:cursor+1});
    });
    setPaused(checkpoint);
    scrollStudy();
  };
  if (paused) return <div className="cw-rest">
    <Icon name="coffee" size={36}/>
    <h2>จบชุดที่ {Math.ceil(cursor/4)} แล้ว</h2>
    <p>ตอบไป {picks.length} จาก {items.length} ข้อ · ถูก {right} ข้อ</p>
    <p>พักตรงนี้ได้เลย กลับมาจะเริ่มที่ข้อ {cursor+1}</p>
    <div className="cw-actions">
      <button className="eb-primary" onClick={()=>setPaused(false)}>ต่ออีก {Math.min(4,items.length-cursor)} ข้อ <Icon name="arrow" size={17}/></button>
      <button className="eb-tool" onClick={rest}>พักก่อน</button>
    </div>
  </div>;
  return <div className="cw-quiz">
    <div className="cw-quiz-meter">
      <span aria-live="polite">ข้อ {cursor+1} / {items.length}</span>
      <div aria-hidden="true">{items.map((item,i)=><i key={item.id} className={i<picks.length ? item.answer===picks[i]?'ok':'no' : cursor===i?'current':''}/>)}</div>
      <span>ถูก {right}</span>
    </div>
    <QuestionCard key={q.id} q={shown} selected={answered?order.indexOf(picks[cursor]):null} onAnswered={(ok,idx)=>{
      update(p=>{
        const prev=courseDraft(p,id);
        if (!prev) return;
        const after=answerAt(prev,cursor,order[idx],items);
        if (!after) return;
        saveRun(p,id,after);
        recordAnswer(p,q,ok);
      });
    }}/>
    {answered && <div className="cw-foot"><button className="eb-primary" onClick={advance}>
      {end?'ดูผลด่านนี้':checkpoint?'จบชุดนี้':'ข้อต่อไป'} <Icon name="arrow" size={16}/></button></div>}
  </div>;
}
