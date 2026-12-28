import { useMemo } from 'react';
import type { MCQ } from './types';
import { Companion } from './Companion';
import { QuestionCard } from './Quiz';
import { shuffle } from './shuffle';
import { useStore, recordAnswer } from './store';
import { answerAt, courseDraft, saveRun, scoreOf, type CourseDraft } from './courseProgress';
import { Icon } from './Icon';
import { scrollStudy } from './ui';

type Props = {
  id: string; draft: CourseDraft; items: MCQ[];
  onDone: (ok: number, total: number) => void; rest: () => void;
};

export function CoursePractice({ id, draft, items, onDone }: Props) {
  const { update } = useStore();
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
  let combo = 0;
  for (let i = picks.length - 1; i >= 0 && items[i]?.answer === picks[i]; i--) combo++;
  const advance = () => {
    if (end) return onDone(right, items.length);
    update(p=>{
      const current = courseDraft(p,id);
      if (current && current.cursor===cursor && current.picks.length===cursor+1)
        saveRun(p,id,{...current,cursor:cursor+1});
    });
    scrollStudy();
  };
  return <div className="cw-quiz">
    <div className="cw-quiz-meter">
      <span aria-live="polite">ข้อ {cursor+1} / {items.length}</span>
      <div aria-hidden="true">{items.map((item,i)=><i key={item.id} className={i<picks.length ? item.answer===picks[i]?'ok':'no' : cursor===i?'current':''}/>)}</div>
      <span>ถูก {right}</span>
    </div>
    {answered && <div key={q.id + '-cheer'} className="camp-quiz-cheer" role="status">
      <Companion pose={combo ? 'win' : 'read'} size={62}/>
      <span>{combo > 1 ? 'ถูกติดต่อกัน ' + combo + ' ข้อ' : combo === 1 ? 'เก็บได้อีกข้อแล้ว' : 'ฟังตัวอย่างแล้วลองพูดตาม'}</span>
    </div>}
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
      {end?'ดูผลด่านนี้':'ข้อต่อไป'} <Icon name="arrow" size={16}/></button></div>}
  </div>;
}
