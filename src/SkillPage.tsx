import {useMemo,useState} from 'react';
import {Icon,type SymbolName} from './Icon';
import {GuestReport} from './GuestReport';
import {CounterReport} from './CounterReport';
import {Companion} from './Companion';
import {go} from './ui';
import {useStore} from './store';
import {RunPlan} from './DayRunner';
import {assessment,checkCard,skillSummary} from './skillCheck';
import {skills,type Skill} from './journey';
import './day.css';
import './skill-page.css';

const symbols:Record<Skill,SymbolName>={listen:'headset',read:'book',words:'save',form:'layers',speak:'speak',write:'journal'};
const target:Record<Skill,string>={listen:'/ear',read:'/books',words:'/memory',form:'/path',speak:'/lab',write:'/session'};
export default function SkillPage({run}:{run:boolean}){
  const {p,update}=useStore();
  const [period,set]=useState<7|30>(7);
  const report=useMemo(()=>skillSummary(p,period),[p,period]);
  const options=useMemo(()=>({weekly:assessment(p,'weekly'),range:assessment(p,'range'),review:assessment(p,'review')}),[p]);
  const active=p.journey?.check;
  const pending=active&&!active.closed;
  if(run&&active)return <RunPlan plan={active} make={checkCard}/>;
  const start=(mode:keyof typeof options)=>{
    if(!pending){
      const plan=assessment(p,mode);if(!plan)return;
      update(d=>{(d.journey??={}).check=plan});
    }
    go('/skills/run');
  };
  const placement=p.placement?.at(-1);
  const attempts=report.totals;
  return <div className="camp-page day-page skill-page">
    <header className="camp-row"><button className="camp-link" onClick={()=>go('/')}><Icon name="left"/>วันนี้</button>
      <button className="camp-link" onClick={()=>go('/journal')}>บันทึกการเรียน<Icon name="next" size={16}/></button>
    </header>
    <section className="camp-paper day-builder skill-invite">
      <header><div><span className="day-eyebrow">SKILL CHECK · A2–B2</span><h1>วันนี้ทำอะไรได้แล้วบ้าง</h1>
        <p>{pending?'ทำต่อจากข้อที่ '+(active.cursor+1)+' จาก '+active.tasks.length+' ข้อ':report.fresh?'ใช้โจทย์ที่ยังไม่เคยเห็น ลองอีกครั้งทุกสัปดาห์':'เริ่มจากฟังและอ่าน แล้วลองตอบด้วยคำของตัวเอง'}</p>
      </div><Companion pose="read" size={117}/></header>
      <div className="day-actions">
        {pending?<button className="camp-action" data-start-audio onClick={()=>start('weekly')}><Icon name="play" filled size={16}/>ทำต่อ</button>:
          <>
            {options.weekly&&<button className="camp-action" data-start-audio onClick={()=>start('weekly')}>รอบสั้น · {options.weekly.tasks.length} ข้อ</button>}
            {options.range&&options.range.tasks.length>(options.weekly?.tasks.length??0)&&<button className="camp-quiet" onClick={()=>start('range')}>ไล่ระดับ · {options.range.tasks.length} ข้อ</button>}
            {!options.weekly&&<p>ใช้โจทย์ใหม่ครบแล้ว ฝึกข้อเดิมได้ตามรอบความจำด้านล่าง</p>}
          </>}
      </div>
      <p className="day-fine">วัดจากการตอบครั้งแรกโดยไม่เปิดคำใบ้ ข้อพูดและเขียนตรวจคำสำคัญและความยาว ลองพูดหรือเลือกพิมพ์แทนได้</p>
    </section>
    <div className="camp-row skill-window"><h2>ผลฝึกย้อนหลัง</h2>
      <div role="group" aria-label="ช่วงเวลาของรายงานทั้งหมด" className="day-chips">
        {([7,30] as const).map(d=><button key={d} aria-pressed={period===d} onClick={()=>set(d)}>{d} วัน</button>)}
      </div>
    </div>
    <CounterReport p={p} period={period}/>
    <GuestReport p={p} period={period}/>
    <section className="camp-paper day-block skill-chart">
      <h2>ตอบเองได้แค่ไหน</h2>
      {report.weak&&<button className="skill-tip" onClick={()=>go(target[report.weak!])}><Icon name="target" size={19}/>รอบต่อไป ลองเน้น{skills[report.weak]}<Icon name="arrow" size={17}/></button>}
      <div className="skill-lines">
      {report.rows.map(row=><details key={row.skill}>
        <summary>
          <Icon name={symbols[row.skill]} size={20}/>
          <span>{row.label}</span>
          <span className="skill-bar" aria-hidden="true"><i style={{width:(row.stats.success.pct??0)+'%'}}/></span>
          <b>{row.stats.success.n?row.stats.success.right+' / '+row.stats.success.n:'—'}</b>
          <Icon name="down" size={16}/>
        </summary>
        <div className="skill-notes">
          <p>{row.stats.success.n?'ผ่านเอง '+row.stats.success.pct+'%':'ยังไม่มีข้อที่ตรวจได้'}
            {row.delta!==null?' · '+(row.delta>0?'+':'')+row.delta+' จุดจาก '+period+' วันก่อน':row.before.n?' · รอบก่อน '+row.before.right+'/'+row.before.n:''}</p>
          <p>ใช้ตัวช่วยแล้วตอบถูก {row.stats.helped.right}/{row.stats.helped.n} · เทียบเอง {row.stats.self} · ข้าม {row.stats.skipped}</p>
          <p>ผลโจทย์วัดระดับสะสม{row.level?' · ผ่านเกณฑ์ชุดฝึก '+row.level:' · กำลังเก็บตัวอย่าง'}</p>
          <div className="skill-bands">{row.bands.map(b=><span key={b.band} data-pass={b.met}>{b.band} <b>{b.n?b.correct+'/'+b.n:'—'}</b></span>)}</div>
          {row.output&&<p>นับการสื่อคำสำคัญเท่านั้น การใช้คำต่างจากตัวอย่างอาจตรวจไม่ครบ</p>}
          <button className="camp-link" onClick={()=>go(target[row.skill])}>ฝึก{row.label}ต่อ<Icon name="next" size={16}/></button>
        </div>
      </details>)}
      </div>
      <p className="day-fine">ตัวเลขคือข้อที่ผ่านครั้งแรกต่อข้อที่ตรวจได้ในรอบฝึกและโจทย์วัดผลใหม่ รวมข้อที่ใช้ตัวช่วยไว้ในตัวหาร</p>
      <small>แยกออกจากคะแนน · เทียบเอง {attempts.self} ครั้ง · ข้าม {attempts.skipped} ข้อ</small>
    </section>
    <section className="camp-paper day-block">
      <h2>ผ่านไปแล้ว ยังจำได้ไหม</h2>
      <p>กลับมาลองโจทย์เดิมหลัง 7 และ 30 วัน นับเฉพาะข้อที่เคยทำได้เอง แล้วตอบได้อีกครั้งโดยไม่ใช้ตัวช่วย</p>
      <div className="skill-recall">
        {report.retention.map(r=><div key={r.offset}><small>หลัง {r.offset} วัน</small><strong>{r.n?r.right+' / '+r.n:'รอรอบทวน'}</strong></div>)}
      </div>
      {!!options.review&&!pending&&<button className="camp-action" onClick={()=>start('review')}>ทวน {options.review.tasks.length} ข้อ · ถึงรอบ {report.pending} ข้อ</button>}
      {pending&&!!options.review&&<small>มีข้อทวนรออยู่ {report.pending} ข้อ กลับมาหลังทำรอบที่ค้างไว้ได้เลย</small>}
    </section>
    <section className="camp-paper day-block">
      <h2>อ่านผลยังไง</h2>
      <p>แตะแต่ละทักษะเพื่อดูผลย้อนหลัง ระดับ A2–B2 หมายถึงความยากที่กำหนดให้โจทย์ ใช้ติดตามตัวเอง ผลนี้ใช้แทนใบรับรอง CEFR หรือคะแนนสอบทางการไม่ได้</p>
      <p>แต่ละระดับใช้โจทย์ใหม่ล่าสุดไม่เกิน 6 ข้อ ผ่านเกณฑ์ชุดฝึกเมื่อทำได้เองอย่างน้อย 75% จากอย่างน้อย 3 ข้อใน 2 วันขึ้นไป เปรียบเทียบแนวโน้มเมื่อทั้งสองช่วงมีอย่างน้อยช่วงละ 3 ข้อ</p>
      <div className="day-actions">
        <button className="camp-quiet" onClick={()=>go('/placement')}>{placement?'แบบวัดพื้นฐาน · ล่าสุด '+placement.level:'แบบวัดพื้นฐาน 40 ข้อ'}</button>
        <button className="camp-link" onClick={()=>go('/session')}>จัดแผนวันนี้ <Icon name="arrow" size={17}/></button>
      </div>
    </section>
  </div>;
}
