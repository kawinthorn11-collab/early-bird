import {recentEvidence} from './journey';
import {todayISO} from './dates';
import {guestLabels,guestReport} from './guestPractice';
import {Icon} from './Icon';
import type {Progress} from './types';

export function GuestReport({p,period}:{p:Progress;period:7|30}){
  const day=todayISO();
  const report=guestReport(recentEvidence(p,period,day),day);
  return <section className="camp-paper day-block guest-report">
    <header className="camp-row"><h2>ฟังลูกค้าครั้งเดียวทันไหม</h2><small>{period} วันล่าสุด</small></header>
    {report.n>0?<>
      <dl>{report.stats.map(({voice,n,right,used,pct})=><div key={voice}>
        <dt>{guestLabels[voice]}</dt>
        <dd>{n?right+' / '+n:'ยังไม่ได้ลอง'}</dd>
        {!!n&&<dd className="guest-meter"><i style={{width:pct+'%'}}/></dd>}
        {!!used&&<dd className="guest-assisted">ใช้ตัวช่วยหรือฟังซ้ำ {used} ครั้ง</dd>}
      </div>)}</dl>
      <p>{report.focus?'ลองฝึกเสียง'+guestLabels[report.focus]+'เพิ่มอีกนิด แล้วฟังซ้ำเปรียบเทียบสองเสียง':
        report.enough?'ลองฟังคนละเสียงในสถานการณ์ใหม่ ดูว่ายังจับใจความได้ไหม':'ลองฟังให้ได้อย่างน้อยแบบละ 4 ครั้งจาก 3 สถานการณ์ เพื่อดูว่าเสียงไหนควรฝึกเพิ่ม'}</p>
      <details>
        <summary>วิธีนับผลการฟัง</summary>
        <small>ตัวแรกคือจำนวนที่ถูกโดยไม่ฟังซ้ำ เปิดบทพูด หรือขอคำใบ้ ตัวหลังนับครั้งแรกที่ฟังจบและตอบในแต่ละสถานการณ์ต่อวัน การสลับเสียงหลังตอบไม่มีผลต่อสถิติ</small>
        <small>นี่คือผลจากเสียงสังเคราะห์ในแบบฝึกนี้โดยเฉพาะ หัวข้อและคำศัพท์มีผลต่อความยากด้วย แผนรายวันใช้ข้อมูลย้อนหลัง 28 วัน</small>
      </details>
    </>:<p>ลองฟังลูกค้าคนละเสียง ตอบคำถามแล้วสลับฟังประโยคเดิมได้ทั้งอเมริกัน อังกฤษ และอเมริกันที่เร็วขึ้น</p>}
    <a className="camp-quiet" href="#/session/voices"><Icon name="headset" size={18}/>เลือกเสียงลูกค้า <Icon name="next" size={16}/></a>
  </section>;
}
