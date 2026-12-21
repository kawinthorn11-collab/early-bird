import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Dialogue } from './Dialogue';
import { Listen } from './Listen';
import { Icon } from './Icon';
import { roleVoice, type Round } from './dialoguePractice';
import { stopAll } from './audio';

// The same listen → speak → improvise sequence works in the course and on file://.
// The signed-in app supplies a journal-backed reply. The portable version keeps only component state.
type Props={round:Round; stage?:boolean; response?:(onRecording:(recording:boolean)=>void)=>ReactNode};

export function PracticePair({round,response,stage}:Props) {
  const {brief,key,scene}=round;
  const [performed,finish]=useState(false);
  const [recording,mic]=useState(false);
  const [reveal,compare]=useState(false);
  const [writing,type]=useState('');
  const next=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if (performed) {
      next.current?.focus({preventScroll:true});
      next.current?.scrollIntoView({block:'start'});
    }
  },[performed]);
  useLayoutEffect(()=>()=>{stopAll();},[]);
  return <div className="scene-round">
    <fieldset className="dialogue-room" disabled={recording} aria-label={scene.head}>
      <Dialogue stage={stage} scene={scene} round={round} onPerformed={()=>finish(true)}/>
    </fieldset>
    {performed && <section className="scene-free">
      <div className="scene-prompt" tabIndex={-1} ref={next}>
        <b><Icon name="speech" size={19}/> จบฉากแล้ว · ลองตอบนอกบท</b>
        <p>ฟังคำถามใหม่ ลองตอบด้วยคำของคุณเอง</p>
        {!recording && <div className="cw-actions">
          <Listen line={brief.extra} src={roleVoice(key,'extra')} title="ฟังคำถาม"/>
          <Listen line={brief.extra} src={roleVoice(key,'extra')} slow title="ฟังช้า"/>
        </div>}
        <details><summary>ดูคำถามภาษาอังกฤษ</summary><p lang="en">{brief.extra}</p></details>
      </div>
      {response ? response(mic) : <div className="scene-compare">
        <label>พูดกับตัวเอง หรือเขียนคำตอบสั้น ๆ
          <textarea rows={2} maxLength={400} value={writing} lang="en" onChange={e=>type(e.target.value)} placeholder="My reply…"/>
        </label>
        <small>คำตอบอยู่ในหน้านี้เท่านั้น</small>
        {reveal ? <>
          <b>ตัวอย่างหนึ่งที่ใช้ได้</b><p lang="en">{brief.answer}</p>
          <div className="cw-actions">
            <Listen line={brief.answer} src={roleVoice(key,'answer')} title="ฟังตัวอย่าง"/>
            <button className="eb-link" onClick={()=>compare(false)}>ปิดตัวอย่าง</button>
          </div>
        </>:<button type="button" className="eb-tool" onClick={()=>compare(true)}>ตอบแล้ว ดูตัวอย่าง</button>}
      </div>}
    </section>}
  </div>;
}
