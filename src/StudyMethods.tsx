export const methods = [
  ['2DdnWrfiOak', 136, 'ใช้คำง่ายให้คนเข้าใจก่อน ค่อยฟังตัวอย่างแล้วแก้อีกครั้ง'],
  ['87NSz9ieYVs', 430, 'เลือกเป้าเป็นจำนวนงานหรือเวลา เช่น ตอบครั้งเดียวหรือฝึก 5 นาที'],
  ['is_uC2iekJs', 683, 'ปิดเรื่องที่อ่านแล้วเล่าเอง แยกคำที่ยังยากไว้ทวนวันถัดไป'],
  ['2SYtN9Osr1Q', 537, 'นับถอยหลัง 3 วินาทีแล้วลงมือก่อนที่จะคิดเยอะ'],
  ['Q1dd_L3Z6zg', 343, 'เริ่มจากคำถามเดียว ใช้คำใบ้ได้ถ้ายังนึกไม่ออก'],
  ['Lq_t1qpF2CA', 467, 'จดสิ่งที่จะทำต่อไว้ก่อน แล้วกลับมาทำทีละอย่าง'],
  ['5tMGKHXm5GU', 622, 'ตั้งเวลาฝึกที่ทำซ้ำได้ทุกวัน วางโทรศัพท์ที่ไม่ใช้ไกลมือ'],
  ['WVN9iJt8GjU', 1307, 'พักสายตาเป็นช่วง เลือกพักหลังจบรอบได้เลย'],
  ['yMLQOe95doM', 620, 'เทียบคำตอบกับครั้งก่อนของตัวเอง นึกถึงวันทำงานที่อะแลสกา'],
  ['cAy-Uyx52Bw', 421, 'เลือกรางวัลและกำหนดเวลาพักไว้ก่อนเริ่ม'],
  ['9NOnHb28a3U', 230, 'นับความสำเร็จเล็ก ๆ เช่น อ่านครบหน้า หรือตอบได้หนึ่งประโยค'],
] as const;

export function StudyMethods() {
  return <details className="eb-methods eb-paper">
    <summary>วิธีฝึกจาก 11 คลิป</summary>
    <p>เลือกลองครั้งละวิธีก็พอ แต่ละข้อเปิดคลิปต้นทางตรงช่วงที่เกี่ยวข้องได้</p>
    <ol>{methods.map(([id, at, text]) => <li key={id}>
      <a href={`https://www.youtube.com/watch?v=${id}&t=${at}s`} target="_blank" rel="noreferrer">{text} <span>↗</span></a>
    </li>)}</ol>
  </details>;
}


// One concrete idea at the end of a round. Keep the full list off the task itself.
export function PracticeTip({ unit, missed, review }: { unit:number; missed:boolean; review:boolean }) {
  const index = missed ? 2 : review ? 8 : (unit - 1) % methods.length;
  const [id, at, tip] = methods[index];
  const time = Math.floor(at / 60) + ':' + String(at % 60).padStart(2,'0');
  return <aside className="practice-tip">
    <b>ลองครั้งหน้า</b>
    <span>{tip}</span>
    <a target="_blank" rel="noreferrer" href={'https://www.youtube.com/watch?v='+id+'&t='+at+'s'}>ดูเทคนิคในคลิป · {time} ↗</a>
  </aside>;
}
