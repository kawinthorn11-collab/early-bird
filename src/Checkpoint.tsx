import { useEffect, useState } from 'react';
import { markDone, useStore } from './store';
import { stopAll } from './audio';
import { go, scrollStudy } from './ui';
import { FocusSound } from './FocusSound';
import { Icon } from './Icon';
import { ResponseBox, Listen } from './Response';
import { thaiDate, todayISO } from './dates';
import { earned, finalId, finishMicro, finishedCount, nextInUnit, puzzle, stagePath, unitPath, units, unlocked, type Unit } from './microPractice';

export function Checkpoint({ id }: { id?:string }) {
  const { p } = useStore();
  const unit=units.find(u=>String(u.id)===id);
  if(!unit || !unlocked(p,unit)) return <section className="micro check-locked">
    <div className="eb-paper micro-main">
      <Icon name="lock" size={32}/>
      <h1>{unit ? 'เก็บให้ครบ 5 ด่านก่อน' : 'ไม่พบหน่วยนี้'}</h1>
      {unit && <p>ผ่านแล้ว {finishedCount(p,unit)} จาก 5 ด่าน · {unit.title}</p>}
      <div className="eb-actions">
        {unit && <button className="eb-primary" onClick={()=>go(stagePath(nextInUnit(p,unit)))}>ไปด่านที่ยังไม่จบ</button>}
        <button className="eb-link" onClick={()=>go(unit?unitPath(unit.id):'/')}>กลับไปดูเส้นทาง</button>
      </div>
    </div>
  </section>;
  return <FinalRound unit={unit}/>;
}

function FinalRound({ unit }: { unit:Unit }) {
  const { p, update } = useStore();
  const id=finalId(unit.id);
  const file='denali/shift/'+id+'-';
  const [choices] = useState(()=>puzzle(unit));
  const [built, build] = useState<string[]>([]);
  const [heard, listen] = useState(false);
  const [sub, show] = useState(false);
  const [missed, miss] = useState(-1);
  const [stage, advance] = useState(0);
  const [help, hint] = useState(false);
  const [points, gained] = useState(false);
  const [already] = useState(()=>earned(p,unit));
  const today = todayISO();
  const following = units.slice(unit.id).concat(units.slice(0,unit.id-1)).find(u=>!earned(p,u));
  useEffect(()=>()=>stopAll(),[]);
  const arrange = (chunks:string[]) => {build(chunks); miss(-1);};
  const verify = () => {
    const wrong = unit.chunks.findIndex((x,i)=>built[i]!==x);
    if (wrong < 0) { advance(1); stopAll(); }
    else { miss(wrong); update(pp=>markDone(pp,'miss-'+id)); }
  };
  const changeStep = (n:number) => { stopAll(); advance(n); scrollStudy(); };
  return <div className="micro finals">
    <header className="eb-between">
      <button className="eb-link" onClick={()=>go(unitPath(unit.id))}><Icon name="left" size={16}/> หน่วยที่ {unit.id}</button>
      <FocusSound/>
    </header>
    <section className="micro-main eb-paper">
      <div className="micro-top">
        <span className="eyeline"><Icon name="trophy" size={22}/> DENALI · {String(unit.id).padStart(2,'0')}</span>
        <span>{stage===3?'สำเร็จแล้ว':already?'ทวนท้ายหน่วย':'ด่านพิชิตหน่วย'}</span>
      </div>
      <h1>{unit.title}</h1>
      <ol className="micro-stages" aria-label="ภารกิจท้ายหน่วย">
        {['เรียงคำ','พูดตาม','พูดเอง'].map((name,i)=><li key={i} className={stage>i?'done':stage===i?'now':''} aria-current={stage===i?'step':undefined}>
          <i>{stage>i?<Icon size={14} name="check"/>:i+1}</i>{name}</li>)}
      </ol>
      {stage!==3 && <div className="micro-player">
        <div className="eb-actions">
          <Listen line={unit.line} src={file+'line.webm'} title={heard?'ฟังอีกครั้ง':'ฟังสถานการณ์ใหม่'} onListen={()=>listen(true)}/>
          <Listen line={unit.line} src={file+'line.webm'} slow onListen={()=>listen(true)}/>
          <button className="eb-link" aria-pressed={sub} onClick={()=>{listen(true);show(!sub);}}>{sub?'ซ่อนประโยค':'อ่านแทนเสียง'}</button>
        </div>
        {(sub || stage===1) && <blockquote lang="en">{unit.line}</blockquote>}
      </div>}
      {stage===0 && <div className="checkpoint-sort">
        <h2>เรียงคำตอบที่ใช้ได้ในสถานการณ์นี้</h2>
        <p className="micro-note">{heard?'แตะทีละส่วนตามลำดับ แตะคำที่วางแล้วเพื่อดึงกลับ':'ลองจับใจความด้วยหูก่อน หรือเปิดประโยคเพื่ออ่าน'}</p>
        <div className="phrase-mat" role="group" aria-label="ประโยคที่เรียงไว้">
          {!built.length && <span>เริ่มวางคำตรงนี้</span>}
          {built.map((text,i)=><button lang="en" key={text} className={i===missed?'try-again':''} onClick={()=>arrange(built.filter(x=>x!==text))}>{text}</button>)}
        </div>
        <div className="phrase-bank" role="group" aria-label="ตัวเลือก">
          {choices.map(text=><button lang="en" key={text} disabled={!heard || built.includes(text)} onClick={()=>arrange([...built,text])}>{text}</button>)}
        </div>
        {missed!==-1 && <div className="micro-feedback" role="status">
          <b>ลองเช็กส่วนที่ {missed+1} อีกที</b><p>ลำดับตัวอย่างเริ่มด้วย <span lang="en">{unit.chunks.slice(0,missed+1).join(' ')}</span></p>
          <button className="eb-link" onClick={()=>arrange(built.slice(0,missed))}>เก็บส่วนที่ถูกแล้วลองต่อ</button>
        </div>}
        <div className="eb-actions">
          <button className="eb-primary" onClick={verify} disabled={built.length!==choices.length}>ตรวจคำตอบ</button>
          <button className="eb-link" disabled={!built.length} onClick={()=>arrange([])}>เรียงใหม่</button>
          <button className="eb-link" aria-expanded={help} onClick={()=>hint(!help)}>{help?'ซ่อนคำใบ้':'ขอคำใบ้'}</button>
        </div>
        {help && <p className="eb-note" lang="en">{unit.hint}</p>}
      </div>}
      {stage===1 && <div className="micro-task">
        <h2>ฟังหนึ่งรอบ แล้วพูดตามเป็นช่วงสั้น ๆ</h2>
        <div className="micro-feedback correct"><p lang="en">{unit.answer}</p>
          <div className="eb-actions"><Listen line={unit.answer} src={file+'answer.webm'} title="ฟังตัวอย่าง"/>
            <Listen line={unit.answer} src={file+'answer.webm'} slow/></div>
        </div>
        <p className="micro-note">รอบถัดไปจะซ่อนคำตอบ ลองจำแค่ใจความแล้วใช้สำนวนของคุณเอง</p>
        <button className="eb-primary micro-next" onClick={()=>{show(false);changeStep(2);}}>ปิดตัวอย่างแล้วลองเอง <Icon name="arrow"/></button>
      </div>}
      {stage>=2 && <div className="micro-speak">
        {stage===2 && <><h2>ลองตอบเองสักประโยค</h2><p className="micro-note">{unit.goal}</p></>}
        <ResponseBox id={id} label={'พิชิตหน่วย '+unit.id+' · '+unit.title} task={unit.line} example={unit.answer} hint={unit.hint}
          minimumWords={3} sound={file+'answer.webm'} partner={[6,9].includes(unit.id)?'coworker':'guest'}
          onRetry={()=>advance(2)}
          reviewId={id} onDone={again=>{
            gained(!p.practice?.[id+'/'+today]);
            update(pp=>finishMicro(pp,id,todayISO(),again));
            changeStep(3);
          }}/>
        {stage===3 && <div className="micro-after">
          <div><Icon name="trophy" size={27}/><b>{already?'ทวนสำเร็จ':'ได้เหรียญ '+unit.english}{points && ' · +10 XP'}</b></div>
          {p.recall?.[id] && <p>นัดทวน {thaiDate(p.recall[id].due,false)}</p>}
          <div className="eb-actions">
            <button className="eb-primary" onClick={()=>go(following?unitPath(following.id):'/journal')}>{following?'ไปหน่วยที่ '+following.id:'ดูบันทึกการเรียน'} <Icon name="arrow"/></button>
            <button className="eb-link" onClick={()=>go(unitPath(unit.id))}>ดูเหรียญบนเส้นทาง</button>
          </div>
        </div>}
      </div>}
    </section>
  </div>;
}
