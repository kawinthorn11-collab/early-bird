import { useStore, recordAnswer } from './store';
import { QuestionCard } from './Quiz';
import { scrollStudy } from './ui';
import { scoreOf } from './courseProgress';
import { saveCampus, type CampusDraft } from './campusProgress';
import { answerCampus, advanceCampusQuiz } from './campusQuestions';
import type { MCQ } from './types';

type Props={id:string;version:number|undefined;draft:CampusDraft;items:MCQ[]};

export default function CampusQuiz({id,version,draft,items}:Props) {
  const {update}=useStore();
  const {cursor,picks,order}=draft;
  const q=items[cursor];
  const shown={...q,answer:order.indexOf(q.answer),options:order.map(i=>q.options[i]),why_wrong:order.map(i=>q.why_wrong[i])};
  const answered=picks.length>cursor;
  const correct=scoreOf(items,picks);
  const advance=()=>{
    const next=advanceCampusQuiz(draft,items);
    if (!next) return;
    update(p=>{saveCampus(p,id,version,next);});
    scrollStudy();
  };
  let combo=0;
  for (let i=picks.length-1;i>=0 && picks[i]===items[i].answer;i--) combo++;
  return <div>
    <div className="quiz-top" aria-live="polite">
      <span>ฝึกหน่วยนี้</span><span>ข้อ {cursor+1}/{items.length} · ถูก <span className="bump" key={correct}>{correct}</span></span>
    </div>
    <ol className="qdots" aria-hidden="true">
      {items.map((item,i)=><li key={item.id} className={i<picks.length?(picks[i]===item.answer?'ok':'no'):i===cursor?'now':''}/>)}
    </ol>
    {answered && combo>=3 && <div className="q-combo" key={cursor} role="status">ถูก {combo} ข้อติด</div>}
    <QuestionCard key={q.id} q={shown} selected={answered?order.indexOf(picks[cursor]):null}
      onAnswered={(ok,i)=>{
        const next=answerCampus(draft,q,i);
        if (next) update(p=>{
          if (saveCampus(p,id,version,next)) recordAnswer(p,q,ok);
        });
      }}/>
    {answered && <button className="primary next" onClick={advance}>
      {cursor+1<items.length?'ข้อต่อไป →':'ไปฝึกพูด →'}
    </button>}
  </div>;
}
