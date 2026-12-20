import { useEffect, useState } from 'react';
import { useStore, markDone } from './store';
import { stopAll } from './audio';
import { thaiDate, todayISO } from './dates';
import { go, scrollStudy } from './ui';
import { Icon } from './Icon';
import { Listen, ResponseBox } from './Response';
import { FocusSound } from './FocusSound';
import { finalId, finishMicro, guideId, nextInUnit, stagePath, unitPath, units } from './microPractice';

export function Guide({ id }: {id?:string}) {
  const unit=units.find(u=>String(u.id)===id) ?? units[0];
  const {p,update}=useStore();
  const lesson=unit.guide;
  const key=guideId(unit.id);
  const day=todayISO();
  const sound='denali/shift/'+key+'-';
  const [stage,step]=useState(0);
  const [sub,show]=useState(false);
  const [lapsed,setLapsed]=useState(false);
  const [points,reward]=useState(false);
  const already=p.recall?.[key]?.date===day;
  const next=nextInUnit(p,unit);
  const move=(n:number)=>{
    stopAll();show(false);step(n);
    scrollStudy();
  };
  useEffect(()=>()=>stopAll(),[]);
  return <div className="micro field-notes">
    <header className="eb-between">
      <button className="eb-link" onClick={()=>go(unitPath(unit.id))}><Icon name="left" size={16}/> หน่วยที่ {unit.id}</button>
      <FocusSound/>
    </header>
    <section className="eb-paper micro-main">
      <div className="micro-top">
        <span className="eyeline"><Icon name="book" size={20}/> PHRASE LAB</span>
        <span>วลีประจำหน่วย · {unit.stages[0].level}</span>
      </div>
      <h1>{lesson.title}</h1>
      <ol className="micro-stages" aria-label="ขั้นตอนการเรียนวลี">
        {['เข้าใจ','พูดตาม','เปลี่ยนคำ'].map((label,i)=><li key={label} className={stage>i?'done':i===stage?'now':''} aria-current={i===stage?'step':undefined}>
          <i>{stage>i?<Icon name="check" size={14}/>:i+1}</i>{label}
        </li>)}
      </ol>
      {stage===0 && <div className="micro-task">
        <div className="guide-phrase" lang="en"><strong>{lesson.phrase}</strong><p>{lesson.meaning}</p></div>
        <h2>ใช้ยังไงในร้าน</h2>
        <p>{lesson.tip}</p>
        <button className="eb-primary micro-next" onClick={()=>move(1)}>ฟังตัวอย่าง <Icon name="arrow" size={18}/></button>
      </div>}
      {stage===1 && <div className="micro-task">
        <h2>พูดตามแล้วลองเปลี่ยนคำ</h2>
        <p className="micro-note">ฟังประโยคแรกหนึ่งรอบ พูดตามจนจบ แล้วฟังว่าประโยคที่สองเปลี่ยนตรงไหน</p>
        <div className="guide-examples">
          {(['first','second'] as const).map((part,i)=><div key={part}>
            <div className="eb-between"><b>ตัวอย่างที่ {i+1}</b>
              <div className="eb-actions">
                <Listen line={lesson[part]} src={sound+part+'.webm'} title={'ฟัง '+(i+1)}/>
                <Listen line={lesson[part]} src={sound+part+'.webm'} slow/>
              </div>
            </div>
            {sub && <p lang="en">{lesson[part]}</p>}
          </div>)}
        </div>
        <div className="eb-between">
          <button className="eb-link" onClick={()=>move(0)}>ดูหลักการ</button>
          <button className="eb-link" aria-pressed={sub} onClick={()=>show(!sub)}>{sub?'ซ่อนตัวอย่าง':'อ่านทั้งสองประโยค'}</button>
        </div>
        <button className="eb-primary micro-next" onClick={()=>move(2)}>ปิดตัวอย่างแล้วตอบเอง <Icon name="arrow" size={18}/></button>
      </div>}
      {stage>=2 && <div className="micro-speak">
        {stage===2 && <>
          <h2>{lesson.goal}</h2>
          <div className="micro-player">
            <blockquote lang="en">{lesson.line}</blockquote>
            <div className="eb-actions">
              <Listen line={lesson.line} src={sound+'line.webm'}/>
              <button className="eb-link" aria-pressed={lapsed} onClick={()=>{
                if(!lapsed)update(pp=>markDone(pp,'miss-'+key));
                setLapsed(!lapsed);
              }}>{lapsed?'ซ่อนวลี':'ขอดูวลีอีกครั้ง'}</button>
            </div>
            {lapsed && <p className="guide-reminder"><b lang="en">{lesson.phrase}</b>{!already && ' · เมื่อทำจบจะนัดทวนพรุ่งนี้'}</p>}
          </div>
        </>}
        <ResponseBox id={key} label={'วลี · '+lesson.title} example={lesson.answer} task={lesson.line+' Try using '+lesson.phrase}
          hint={lesson.hint} sound={sound+'answer.webm'} partner={[6,9,12].includes(unit.id)?'coworker':'guest'} minimumWords={3}
          onRetry={()=>{setLapsed(false);move(2);}}
          reviewId={key} onDone={again=>{
            reward(!p.practice?.[key+'/'+day]);
            update(pp=>finishMicro(pp,key,todayISO(),again));
            move(3);
          }}/>
        {stage===3 && <div className="micro-after">
          <div><Icon name="check" size={21}/><b>ฝึกวลีแล้ว{points?' · +10 XP':''}</b></div>
          {p.recall?.[key] && <p>นัดทวน {thaiDate(p.recall[key].due,false)} · ลองนึกวลีโดยไม่ดูก่อน</p>}
          <div className="eb-actions">
            <button className="eb-primary" onClick={()=>go(next===finalId(unit.id)?unitPath(unit.id):stagePath(next))}>{next===finalId(unit.id)?'กลับไปดูเส้นทาง':'ฝึกด่านในหน่วยนี้'} <Icon name="arrow" size={17}/></button>
            <button className="eb-link" onClick={()=>go('/journal')}>ดูบันทึก</button>
          </div>
        </div>}
      </div>}
    </section>
  </div>;
}
