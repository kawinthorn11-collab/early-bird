import { useState } from 'react';
import { asset, stopAll } from './audio';
import { jobVoice } from './dialoguePractice';
import { shiftIndex, type ShiftJob } from './firstShift';
import { Icon } from './Icon';
import { Listen } from './Listen';

// Optional transfer task. The first reply earns the daily credit, so learners can take it or leave it.
export function ShiftFollowup({job}:{job:ShiftJob}) {
  const [show,reveal]=useState(false);
  const page=shiftIndex(job.key)+1;
  const close=()=>{
    dispatchEvent(new Event('eb-listen'));
    stopAll();
    reveal(false);
  };
  return <div className="job-transfer">
    <p>{job.tip}</p>
    <details onToggle={e=>{
      if(e.currentTarget.open)e.currentTarget.scrollIntoView({block:'nearest'});
      else close();
    }}>
      <summary>เปลี่ยนโจทย์แล้วพูดอีกครั้ง</summary>
      <div>
        <span>ฟังว่าอะไรเปลี่ยน แล้วตอบโดยไม่อ่านบท</span>
        <div className="cw-actions">
          <Listen line={job.variation} src={jobVoice(job.key,'variation')} title="ฟังโจทย์ใหม่"/>
          <Listen line={job.variation} src={jobVoice(job.key,'variation')} slow title="ฟังช้า"/>
        </div>
        <details><summary>ดูคำถามกับคำขึ้นต้น</summary>
          <p lang="en">{job.variation}</p>
          <p lang="en"><b>{job.starter}</b></p>
        </details>
        {show ? <div role="status" className="job-model">
          <strong lang="en">{job.model}</strong>
          <p>{job.why}</p>
          <div className="cw-actions">
            <Listen line={job.model} src={jobVoice(job.key,'model')} title="ฟังแล้วพูดตาม"/>
            <button type="button" className="eb-link" onClick={close}>ซ่อนตัวอย่าง</button>
          </div>
        </div> : <button className="eb-tool" type="button" onClick={()=>reveal(true)}>พูดแล้ว ดูตัวอย่าง</button>}
        <a className="shift-sheet" target="_blank" rel="noopener" href={asset('sheets/first-shift.pdf#page='+page)}>
          <Icon name="pdf" size={17}/> สมุดฝึกหน้า {page} · ข้อ 3
        </a>
      </div>
    </details>
  </div>;
}
