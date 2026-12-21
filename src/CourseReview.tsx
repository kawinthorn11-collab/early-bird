import { useEffect, useState } from 'react';
import { go, scrollStudy } from './ui';
import { Icon } from './Icon';
import { useMemberKey } from './membership';
import { thaiDate, todayISO } from './dates';
import { useCourseQueue } from './courseQueue';
import { loadReview, type ReviewSet } from './lessonBank';
import { Quiz } from './Quiz';
import { Listen } from './Response';
import { stopAll } from './audio';
import { fieldNotes, courseVoice } from './lessonMedia';
import { stageNumber } from './path';
import { StudyFocus } from './StudyFocus';
import { FieldArt } from './FieldArt';

export function ReviewCard() {
  const {due}=useCourseQueue();
  if(!due.length) return null;
  return <button className="review-link" onClick={()=>go('/path/review')}>
    <Icon name="repeat" size={23}/><span>ทวนบทเรียน · {due.length} ข้อ</span><Icon name="next" size={16}/>
  </button>;
}

export default function CourseReview(){
  const member=useMemberKey();
  if(!member)return <p className="center" role="status">กำลังตรวจรอบทวน…</p>;
  return <ReviewRoom key={member}/>;
}

function ReviewRoom(){
  const {due,later,checking}=useCourseQueue();
  const [pending,busy]=useState(false);
  const [error,warn]=useState('');
  const [round,begin]=useState<ReviewSet>();
  const [done,result]=useState<[number,number]>();
  useEffect(()=>()=>stopAll(),[]);
  const next=()=>{stopAll();scrollStudy();};
  const start=async (size:number)=>{
    if(pending)return;
    warn('');busy(true);
    try {
      const loaded=await loadReview(due.slice(0,size));
      if (loaded.items.length) { result(undefined);begin(loaded); }
      else warn('ข้อฝึกชุดนี้เปลี่ยนไปแล้ว กลับไปเลือกบทเรียนใหม่ได้เลย');
    } catch {warn('ยังโหลดข้อทวนไม่ได้ ลองเช็กอินเทอร์เน็ตแล้วกดใหม่');}
    finally {busy(false);}
  };
  const running=!!round && !done;
  return <div className="course-room course-review">
    <header className="cw-bar">
      <button className="eb-link" onClick={()=>go('/path')}><Icon name="left" size={17}/> บทเรียน</button>
      <StudyFocus compact/>
    </header>
    <section className={'cw-card eb-paper '+(running?'cw-quiz':'review-ready')}>
      {running && round ? <>
        <h1>ทวนบทเรียน</h1>
        <Quiz items={round.items} srsKeys={round.keys} completionKey="course-review" title="นึกก่อนดูเฉลย" onIndex={next}
          context={q=>{
            const id=q.id.split('-')[0];
            if (q.practice?.sources.length) return null;
            return <div className="review-listen"><Icon name="trail" size={17}/>ด่าน {stageNumber(id)}
              <Listen line={fieldNotes[id].line} src={courseVoice(id)} title="ฟังฉากเดิม" />
            </div>;
          }}
          onDone={(ok,total)=>{next();result([ok,total]);}}/>
      </> : <>
        <FieldArt name={done?'coffee':'words'}/>
        <h1>{checking?'กำลังตรวจรอบทวน…':done?'ตอบถูก '+done[0]+' จาก '+done[1]+' ข้อ':due.length?'ถึงเวลาทวน '+due.length+' ข้อ':'ยังไม่มีข้อที่ต้องทวน'}</h1>
        {done && <p>บันทึกแต่ละข้อแล้ว {done[0]<done[1]?'ข้อที่พลาดจะกลับมาให้ลองใหม่พรุ่งนี้':'ดูรอบทวนถัดไปในบันทึกได้เลย'}</p>}
        {due.length>0 ? <>
          <p>{done?'ยังมีอีก '+due.length+' ข้อ เลือกทวนต่อหรือพักก่อนได้':'ลองฟังฉากเดิมแล้วนึกคำตอบทีละข้อ เริ่มรอบสั้น ๆ ได้เลย'}</p>
          <div className="cw-actions">
            <button className="eb-primary" disabled={pending} onClick={()=>start(3)}>
              <Icon name="repeat" size={18}/>{pending?'กำลังโหลด…':'ทวน '+Math.min(3,due.length)+' ข้อ'}
            </button>
            {due.length>3 && <button className="eb-tool" disabled={pending} onClick={()=>start(12)}>ทวน {Math.min(12,due.length)} ข้อ</button>}
          </div>
        </> : <>
          {later.length ? <p>นัดถัดไป {thaiDate(todayISO(later[0].due),false)}</p>
            : !done && <p>หลังเรียนจบด่าน ระบบจะเลือกข้อให้กลับมาลองอีกครั้ง</p>}
          <button className="eb-primary" onClick={()=>go('/path')}>ไปเลือกด่าน <Icon name="next" size={16}/></button>
        </>}
        {error && <p role="alert">{error}</p>}
      </>}
    </section>
    <div className="cw-below">
      <button className="eb-link" onClick={()=>go('/journal')}><Icon name="journal" size={16}/> บันทึกการเรียน</button>
      <button className="eb-link" onClick={()=>go('/words')}><Icon name="book" size={16}/> สมุดคำศัพท์</button>
    </div>
  </div>;
}
