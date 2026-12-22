import { asset } from './audio';
import { firstShift, shiftProgress } from './firstShift';
import { Icon } from './Icon';

export function FirstShiftMap({done,open,exit,guest,offline}:{
  done:Set<string>; open:(key:string)=>void; exit:()=>void; guest?:boolean; offline?:boolean;
}) {
  const {completed,next}=shiftProgress(done);
  return <section className="first-shift">
    <div className="cw-bar">
      <button className="eb-link" onClick={exit}><Icon name="left" size={16}/> {offline?'ห้องเรียน':'ทุกฉาก'}</button>
      <a className="shift-sheet" href={asset('sheets/first-shift.pdf')} target="_blank" rel="noopener">
        <Icon name="pdf" size={17}/> สมุดฝึก A4 · 8 หน้า
      </a>
    </div>
    <header>
      <img src={asset('denali/morning.webp')} alt="" className="first-mountain"/>
      <img src={asset('denali/pete-punch.webp')} alt="" className="first-pals"/>
      <span lang="en">Work &amp; Travel</span>
      <h1>กะแรกที่เดนาลี</h1>
      <div>{next?'ฝึกแล้ว '+completed+' / 7 งาน':'ฝึกครบ 7 งานแล้ว'}</div>
      <div className="first-stamps" aria-hidden="true">{firstShift.map(s=>
        <i key={s.key} data-past={done.has(s.key)} data-next={next===s}/>
      )}</div>
    </header>
    <p>{next ? <>A2–B1 · ฟังหนึ่งรอบ เล่นเป็นพนักงาน แล้ว{offline?'ตอบนอกบทและเปิดดูตัวอย่าง':'ส่งคำตอบนอกบท'}เพื่อจบงาน</>
      : <>ลองกลับไปเล่นเป็นลูกค้า หรือเปิด «เปลี่ยนโจทย์» หลังตอบเพื่อฝึกฟังรายละเอียดใหม่</>}</p>
    {guest && <p className="first-login"><Icon name="lock" size={16}/> เข้าระบบเมื่อเปิดฉากเพื่อเก็บความคืบหน้า</p>}
    <ol>
      {firstShift.map((item,i)=>{
        const current=next===item;
        const complete=done.has(item.key);
        return <li key={item.key} data-current={current} data-past={complete}>
          <button type="button" onClick={()=>open(item.key)} aria-current={current?'step':undefined}>
            <i>{complete?<Icon name="check" size={22}/>:current?<Icon name="play" size={21} filled/>:i+1}</i>
            <span>
              <small>{complete?'ผ่านแล้ว · ':current?'เริ่มตรงนี้ · ':''}งาน {i+1} · <span lang="en">{item.role}</span></small>
              <strong>{item.title}</strong>
              {current && <span>{item.cue}</span>}
            </span>
            <Icon name="next" size={17}/>
          </button>
        </li>;
      })}
    </ol>
    <p>{offline?'จำงานที่ฝึกแล้วไว้ในหน้านี้จนกว่าจะปิดหรือโหลดใหม่':'แยกคำตอบจากห้องสวมบท ฉากเดียวกันได้ XP วันละครั้ง'}</p>
  </section>;
}
