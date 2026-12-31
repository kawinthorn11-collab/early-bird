import {useEffect,useState} from 'react';
import {ACTIVITY_KINDS,effectiveKinds,type ActivityKind} from './notionPolicy';
import {setAutoKinds,type NotionLink} from './notion';
import type {Activity} from './notionActivity';
import './notion-controls.css';

const hints:Partial<Record<ActivityKind,string>>={
  'คำศัพท์':'คำ ประโยคตัวอย่าง และที่มา',
  'สัตว์เลี้ยง':'ชื่อน้องและเลเวลล่าสุด',
  'ฝึกใช้ภาษา':'หัวข้อและบทตัวอย่าง',
  'ผ่านหน่วย':'ชื่อวิชา BU และหน่วยที่ผ่าน',
  'อ่านหนังสือ':'ชื่อเล่มที่จบและคำถามท้ายเล่ม',
};
export function NotionControls({link,missing}:{link:NotionLink;missing:Activity[]}){
  const active=effectiveKinds(link);
  const policy=active.join('|');
  const [picks,choose]=useState(active),[status,set]=useState('');
  const [expanded,toggle]=useState(!active.length);
  useEffect(()=>{choose(effectiveKinds({autoKinds:policy.split('|')}))},[policy]);
  const editable=active.some(k=>!picks.includes(k))||picks.some(k=>!active.includes(k));
  const count=missing.filter(a=>picks.includes(a.kind)).length;
  const change=(selected:ActivityKind[])=>{choose(selected);set('')};
  const apply=()=>{
    const ok=setAutoKinds(link,picks);
    set(ok?'บันทึกตัวเลือกในเครื่องนี้แล้ว':'สมุดที่เชื่อมเปลี่ยนแล้ว กรุณาตรวจอีกครั้ง');
  };
  return <details className="notion-choices" open={expanded} onToggle={e=>toggle(e.currentTarget.open)}>
    <summary>บันทึกอัตโนมัติ · {active.length} / {ACTIVITY_KINDS.length} ประเภท</summary>
    <p>เลือกแถวที่จะส่งจากเครื่องนี้ รวมรายการย้อนหลังที่ยังไม่ได้ส่ง แต่ละแถวมีวันที่ ผลการฝึก และลิงก์กลับตามข้อมูลที่มี</p>
    <div className="eb-actions">
      <button className="eb-link" onClick={()=>change([...ACTIVITY_KINDS])}>เลือกทั้งหมด</button>
      <button className="eb-link" onClick={()=>change([])}>ยกเลิกทั้งหมด</button>
    </div>
    <fieldset><legend className="sr-only">กิจกรรมอัตโนมัติ</legend>
      {ACTIVITY_KINDS.map(kind=>{
        const on=picks.includes(kind),n=missing.filter(a=>a.kind===kind).length;
        return <label key={kind}><input type="checkbox" checked={on} onChange={()=>change(on?picks.filter(x=>x!==kind):[...picks,kind])}/>
          <span>{kind}{hints[kind]&&<small>{hints[kind]}</small>}</span><small>{n}</small>
        </label>;
      })}
    </fieldset>
    <p>{picks.length?(link.paused?'พักส่งอยู่ · เมื่อเปิดต่อจะมี ':'หลังบันทึกมีคิวส่ง ')+count+' รายการ':'จะเก็บกิจกรรมในแอป จนกว่าคุณจะเลือกประเภทที่จะส่ง'}</p>
    <p>ปิดหมวดแล้วแถวเดิมใน Notion ยังอยู่ รายงานที่เลือกส่งเองแยกจากคิวนี้</p>
    <button className="eb-primary" disabled={!editable} onClick={apply}>บันทึกตัวเลือก</button>
    <small role="status">{status}</small>
  </details>;
}
