import {counterReport,elapsedLabel} from './counterStats';
import type {Progress} from './types';
import {Icon} from './Icon';
import {go} from './ui';
import './counter-report.css';

type Speed={n:number;ms:number|null};
function SpeedRow({label,now,prior}:{label:string;now:Speed;prior:Speed}){
  const delta=now.n>=3&&prior.n>=3&&now.ms!==null&&prior.ms!==null?Math.round((now.ms-prior.ms)/100)*100:null;
  return <div>
    <dt>{label}</dt>
    <dd>{now.ms===null?'ยังไม่มีเวลา':elapsedLabel(now.ms)+' · '+now.n+' ครั้ง'}</dd>
    {delta!==null&&<dd className="counter-change">{delta===0?'เท่าเดิม':(delta<0?'เร็วขึ้น ':'ช้าลง ')+elapsedLabel(Math.abs(delta))+' จากรอบก่อน'}</dd>}
  </div>;
}
export function CounterReport({p,period=7,link=true}:{p:Progress;period?:7|30;link?:boolean}){
  const {now,before}=counterReport(p,period);
  return <section className="camp-paper day-block counter-report">
    <header className="camp-row"><h2>พร้อมเข้ากะหรือยัง</h2><small>{period} วันล่าสุด</small></header>
    {now.total||now.once.n?<><dl className="counter-rates">
      {([['ฟังครั้งเดียวเข้าใจ',now.once],['ตามทันตอนเปลี่ยนออร์เดอร์',now.orders],['ขอให้ลูกค้าอธิบายเพิ่ม',now.request]] as const).map(([label,stat])=>
        <div key={label}><dt>{label}</dt><dd>{stat.n?stat.right+' / '+stat.n:'ยังไม่ลอง'}</dd>
          {stat.n>0&&<dd className="counter-meter"><span style={{width:stat.pct+'%'}}/></dd>}</div>)}
    </dl><small>บรรทัดแรกนับข้อฟังที่ตรวจได้ ยกเว้นแบบฝึกแยกเสียงที่เห็นคำ อีกสองบรรทัดนับเฉพาะกะฝึกงาน รวมข้อที่ใช้ตัวช่วยไว้ในตัวหาร</small>
    <details className="counter-timing">
      <summary>ใช้เวลาคิดนานแค่ไหนและพูดต่อเนื่องได้นานเท่าไร</summary>
      <dl className="counter-rates">
        <SpeedRow label="ไมค์พร้อมถึงเริ่มมีเสียง" now={now.voice} prior={before.voice}/>
        <SpeedRow label="เสียงจบถึงเริ่มพิมพ์" now={now.keys} prior={before.keys}/>
        <div><dt>ช่วงเล่าเรื่องยาวที่สุด</dt><dd>{now.story.best?elapsedLabel(now.story.best)+' · '+now.story.n+' รอบ':'ยังไม่ได้อัดเรื่องเล่า'}</dd></div>
      </dl>
      <small>จับเวลาจากการขอรายละเอียดที่ผ่านเองรอบแรก แยกค่ากลางของเสียงกับการพิมพ์ เทียบกับ {period} วันก่อนเมื่อทั้งสองช่วงมีอย่างน้อย 3 ตัวอย่างต่อวิธี</small>
      <small>ช่วงเล่าเรื่องนับจากระดับเสียงโดยประมาณ ตัดเมื่อเงียบตั้งแต่ 1.5 วินาที เสียงรอบข้างมีผลได้</small>
    </details></>:<p>ลองฟังลูกค้าสั่งอาหาร แยกสิ่งที่เปลี่ยนทีละโต๊ะ แล้วขอให้ลูกค้าช่วยอธิบายให้ชัดขึ้น</p>}
    {link&&<button type="button" className="camp-action" onClick={()=>go('/skills/shift')}><Icon name="cutlery" size={18}/>ลองกะฝึกงาน <Icon name="arrow" size={18}/></button>}
  </section>;
}
