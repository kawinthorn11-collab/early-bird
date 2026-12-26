import type {MouseEvent} from 'react';
import { Check, LETTERS } from './ui';
import type { MCQ } from './types';

export function AnswerOptions({q,picked,choose}:{
  q:MCQ; picked:number|null; choose:(i:number,e:MouseEvent<HTMLElement>)=>void;
}) {
  return (
    <div className="opts">
      {q.options.map((o, i) => {
        const state = picked === null ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
        return (
          <button key={i} aria-disabled={picked !== null} tabIndex={picked !== null ? -1 : undefined}
            onClick={(e) => choose(i, e)} className={`opt ${state} ${picked === i ? 'picked' : ''}`}>
            <span className="optn">{state === 'right' ? <Check size={16} /> : state === 'wrong' ? <Check size={16} cross /> : LETTERS[i]}</span>{o}
            {state === 'right' && <span className="sr"> · คำตอบที่ถูก</span>}
            {state === 'wrong' && <span className="sr"> · คำตอบที่เลือกผิด</span>}
            {state === 'right' && picked === i && <span className="plus-one" aria-hidden="true">+1</span>}
          </button>
        );
      })}
    </div>
  );
}
