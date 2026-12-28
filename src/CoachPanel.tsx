import { useState, type RefObject } from 'react';
import {
  DEFAULT_IDENTITY_GOAL, removeCoachEpisode, removeCoachMistake, resolveCoachMistake, type Memory,
} from './coachMemory';
import { Icon } from './Icon';

type Props = {
  memory: Memory;
  panel: RefObject<HTMLDetailsElement>;
  uid: string;
  guest: boolean;
  busy: boolean;
  hasDraft: boolean;
  remember: (patch: Partial<Memory>) => void;
  sync: () => void;
  practice: (draft:string) => void;
  clear: () => void;
};

export function CoachPanel({memory, panel, uid, guest, busy, hasDraft, remember, sync, practice, clear}: Props) {
  const [tab, pick] = useState(0);
  const { episodes, mistakes } = memory;
  const active = mistakes.filter(m => !m.resolved);
  const resolved = mistakes.filter(m => m.resolved);
  const tabs = ['วิธีสอน', 'หัวข้อ ' + (episodes.length + Number(!!memory.recent)), 'ประโยค ' + active.length];
  const editMistake = (id:string, action:'resolve'|'restore'|'remove') => {
    if (action === 'remove') removeCoachMistake(id,uid);
    else resolveCoachMistake(id,action==='resolve',uid);
    sync();
  };
  return <details ref={panel} className="eb-memory eb-paper coach-panel">
    <summary>
      <span><Icon name="journal" size={18}/> ความจำของ Mr.Pete</span>
      <Icon name="down" size={18}/>
    </summary>
    <div role="group" aria-label="ตั้งค่าความจำ" className="coach-switch">
      {tabs.map((label,index)=><button key={index} type="button" aria-pressed={tab===index}
        onClick={()=>pick(index)}>{label}</button>)}
    </div>
    {tab === 0 && <div className="coach-settings">
      <label>ให้เรียกว่าอะไร<input maxLength={32} value={memory.nickname} onChange={e=>remember({nickname:e.target.value})} placeholder="ชื่อเล่น"/></label>
      <label>เป้าหมาย<textarea rows={2} value={memory.goal} maxLength={180} onChange={e=>remember({goal:e.target.value})} placeholder={DEFAULT_IDENTITY_GOAL}/></label>
      <label>สไตล์การติว
        <select value={memory.adhdStyle} onChange={e=>remember({adhdStyle:e.target.value as Memory['adhdStyle']})}>
          <option value="bite-sized">สั้น กระชับ 2–3 บรรทัด</option>
          <option value="encouraging">ค่อย ๆ ฝึกทีละก้าว</option>
          <option value="challenge">ท้าทายด้วยคำถามสั้น ๆ</option>
        </select>
      </label>
      <label>สิ่งที่อยากให้จำเพิ่ม<textarea rows={2} value={memory.notes} maxLength={480} onChange={e=>remember({notes:e.target.value})}
        placeholder="เช่น ถามทีละข้อ แล้วทวนคำจากเล่มที่อ่านอยู่"/></label>
      <div className="coach-options">
        <label><input type="checkbox" checked={memory.english} onChange={e=>remember({english:e.target.checked})}/> ใช้ภาษาอังกฤษง่าย ๆ ทั้งแชต</label>
        <label><input type="checkbox" checked={memory.remember} onChange={e=>remember({remember:e.target.checked})}/> จำหัวข้อเพื่อคุยต่อครั้งหน้า</label>
        <label><input type="checkbox" checked={memory.corrections} onChange={e=>remember({corrections:e.target.checked})}/> เก็บประโยคที่แก้ไว้ทวน</label>
      </div>
      <small>{guest
        ? 'การตั้งค่านี้อยู่ในเครื่อง แยกจากบัญชีที่ลงชื่อเข้าใช้'
        : 'เก็บ 40 ข้อความล่าสุดในเครื่องนี้ ซิงก์เฉพาะข้อมูลที่ตั้งไว้ หัวข้อ และประโยคที่เก็บกับบัญชี'}</small>
      <small>ปิดการจำเพื่อพักการบันทึกและการใช้รายการนั้น ยังกลับมาดูหรือลบของเดิมได้</small>
    </div>}
    {tab === 1 && <div className="coach-items">
      <p>{memory.remember
        ? 'คุยครบ 3 รอบหรือกดเริ่มคุยใหม่ ระบบจะจดชื่อหัวข้อที่รู้จัก สูงสุด 20 หัวข้อ'
        : 'พักการจำหัวข้อแล้ว เปิดอีกครั้งได้ในวิธีสอน'}</p>
      {hasDraft && <small>ส่งหรือล้างข้อความที่พิมพ์ค้างไว้ก่อนเลือกฝึกต่อ</small>}
      {episodes.map(ep=><div key={ep.id} className="coach-topic">
        <small>{ep.topics?.includes('pinned') ? 'ปักหมุดเอง' : 'หัวข้อฝึก'} · {ep.date}</small>
        <strong>{ep.summary}</strong>
        <div>
          <button type="button" disabled={busy || hasDraft} onClick={()=>practice('Help me practice this topic in English. Ask one short question about ' + ep.summary + '.')}>
            <Icon name="speech" size={17}/> ฝึกต่อ</button>
          <button type="button" onClick={()=>{removeCoachEpisode(ep.id,uid); sync();}}>ลบ</button>
        </div>
      </div>)}
      {memory.recent && <div className="coach-topic">
        <small>คุยครั้งก่อน</small><strong>{memory.recent}</strong>
        <div><button type="button" onClick={()=>remember({recent:''})}>ลบ</button></div>
      </div>}
      {!memory.recent && !episodes.length && <small>ยังไม่มีหัวข้อที่จำไว้</small>}
    </div>}
    {tab === 2 && <div className="coach-items">
      <p>{memory.corrections ? 'ทวนประโยคที่ Mr.Pete ช่วยแก้ แล้วลองใช้ในสถานการณ์ใหม่' : 'พักการเก็บประโยคแล้ว เปิดอีกครั้งได้ในวิธีสอน'}</p>
      {!active.length && <small>ยังไม่มีประโยคที่ต้องทวน</small>}
      {active.map(m=><div key={m.id} className="coach-topic">
        <small>{m.pattern} · {m.count} ครั้ง</small>
        {m.wrong && <small>ที่เคยพูด · <span lang="en">{m.wrong}</span></small>}
        <strong lang="en">{m.fix}</strong>
        <div>
          <button type="button" disabled={busy || hasDraft} onClick={()=>practice('Give me a short scenario to practice this English phrase. Without showing the answer, let me try first. Phrase — ' + m.fix)}>ลองใช้</button>
          <button type="button" onClick={()=>editMistake(m.id,'resolve')}><Icon name="check" size={16}/> จำได้แล้ว</button>
          <button type="button" onClick={()=>editMistake(m.id,'remove')}>ลบ</button>
        </div>
      </div>)}
      {resolved.length > 0 && <details>
        <summary>จำได้แล้ว {resolved.length} ประโยค <Icon name="down" size={16}/></summary>
        {resolved.map(m=><div key={m.id} className="coach-topic">
          <strong lang="en">{m.fix}</strong><div>
            <button type="button" onClick={()=>editMistake(m.id,'restore')}>นำกลับมาทวน</button>
            <button type="button" onClick={()=>editMistake(m.id,'remove')}>ลบ</button>
          </div>
        </div>)}
      </details>}
    </div>}
    <div className="coach-options-foot">
      <button type="button" disabled={busy} onClick={()=>{
        if (confirm('ล้างแชตในเครื่องและข้อมูลความจำทั้งหมดของบัญชีนี้? การตั้งค่าเปิดปิดการจำจะคงเดิม')) clear();
      }}>ล้างแชตและความจำ</button>
      <button type="button" onClick={()=>{ if(panel.current){panel.current.open=false; panel.current.querySelector('summary')?.focus();} }}>เสร็จแล้ว</button>
    </div>
  </details>;
}
