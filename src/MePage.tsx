import {useStore,level} from './store';
import {practiceRhythm} from './practiceRhythm';
import {studyStreak,studyDays} from './streak';
import {todayISO,thaiDate,addDays} from './dates';
import {Icon,type SymbolName} from './Icon';
import {asset} from './audio';
import {avatarSrc,companionName} from './avatars';
import {LESSON_STOPS} from './path';
import {useSignedIn} from './membership';
import {petStatus} from './petCare';
import {InstallCard} from './InstallCard';
import './hubs.css';

function Menu({items}:{items:[string,SymbolName,string,string][]}){
  return <div className="me-list">{items.map(([url,icon,title,note])=>
    <a key={url} href={'#'+url}>
      <Icon name={icon} size={21}/><span><b>{title}</b><small>{note}</small></span><Icon name="next" size={16}/>
    </a>)}</div>;
}

export default function MePage(){
  const {p,s,setSettings}=useStore();
  const signed=useSignedIn();
  const day=todayISO(),minutes=p.days[day]?.min??0;
  const streak=studyStreak(p,day);
  const week=studyDays(p).filter(d=>d>=addDays(day,-6)&&d<=day);
  const learner=s.name?.trim()||'ตัวฉัน';
  const name=p.pet?.name?.trim()||companionName(s.avatar);
  const status=petStatus(p,day);
  const rhythm=practiceRhythm(p.journey?.log,day);
  const goal=s.dailyMinutes??0;
  const complete=goal>0&&minutes>=goal;
  const lessons=LESSON_STOPS.filter(step=>!!p.b2?.eps[step.id]).length;
  return <div className="camp-page hub-me">
    <header className="camp-row"><h1>ตัวฉัน</h1>
      <a href="#/settings" className="camp-link"><Icon name="filter" size={18}/>ตั้งค่า</a>
    </header>
    <div className="me-column">
      <div className="camp-stack">
        <section className="me-pass camp-paper">
          <div className="me-art">
            <img src={asset('camp/light/aurora.webp')} alt=""/>
            <img src={avatarSrc(s.avatar,'hug')} width={150} height={150} alt=""/>
            <div>
              <span className="hub-eyeline">EARLY BIRD · BU</span>
              <h2>{learner==='ตัวฉัน'?'เส้นทางของฉัน':learner}</h2>
              <p>Lv.{level(p.xp)} · {p.xp.toLocaleString()} XP</p>
            </div>
          </div>
          <div className="me-metrics">
            <a href="#/journal"><b>{streak.current}</b>วันติดกัน</a>
            <a href="#/journal/os"><b>{week.length}<small> / 7</small></b>วันที่ฝึก</a>
            <a href="#/path"><b>{lessons}<small> / {LESSON_STOPS.length}</small></b>ด่านที่ผ่าน</a>
          </div>
          <a href="#/pet" className="me-friend"><Icon name="paw" size={22}/><span><b>{name}</b>{status.shortLabel}</span><Icon name="next" size={17}/></a>
        </section>

        <section className="camp-paper me-goal">
          <div className="camp-row"><h2>เป้าหมายวันนี้</h2><span>{thaiDate(day,false)}</span></div>
          <p className="me-goal-stat"><b>{minutes}</b>{goal?' / '+goal:''} นาที {complete&&<Icon name="check" size={21}/>}</p>
          {goal>0&&<progress value={Math.min(minutes,goal)} max={goal} aria-label="เวลาเรียนเทียบกับเป้าหมาย"/>}
          <div className="me-length" role="group" aria-label="เป้าหมายรายวันเป็นนาที">
            {([0,3,10,25,60] as const).map(n=><button type="button" key={n} aria-pressed={goal===n} aria-label={n?n+' นาที':'ไม่กำหนด'} onClick={()=>setSettings({dailyMinutes:n})}>{n||'อิสระ'}</button>)}
          </div>
          <p role="status">{complete?(s.focusReward?'ถึงเป้าแล้ว · '+s.focusReward:'ถึงเป้าแล้ว วันนี้พักได้เลย'):
            goal?'เหลืออีก '+(goal-minutes)+' นาที แบ่งฝึกสั้น ๆ ได้ทั้งวัน':'เลือกจำนวนนาทีที่อยากฝึก หรือปล่อยเป็นอิสระได้'}</p>
          <a className="camp-action" href="#/session">เลือกรอบฝึก <Icon name="arrow" size={17}/></a>
          <details>
            <summary>เวลาเรียนและเป้าหมายของฉัน</summary>
            {rhythm.window&&<div className="routine-tip">
              <b>คุณฝึกบ่อยช่วง {rhythm.window.from}–{rhythm.window.to} น.</b>
              <p>ฝึกช่วงนี้ {rhythm.window.days} จาก {rhythm.active} วันที่มีกิจกรรมใน 28 วันล่าสุด ตามเวลาเครื่องนี้</p>
              {!s.focusRoutine&&<button type="button" className="camp-quiet"
                onClick={()=>setSettings({focusRoutine:rhythm.window!.time})}>ใช้เวลา {rhythm.window.time} น.</button>}
            </div>}
            <label>อยากเริ่มเรียนตอนกี่โมง
              <input type="time" value={s.focusRoutine??''} onChange={e=>setSettings({focusRoutine:e.target.value})}/>
            </label>
            <label>ครั้งหน้าจะลองทำอะไร
              <textarea value={s.focusNext??''} maxLength={160} rows={2} placeholder="เช่น ฟังออร์เดอร์โดยไม่เปิดซับ" onChange={e=>setSettings({focusNext:e.target.value})}/>
            </label>
            <label>รางวัลที่อยากให้ตัวเอง
              <input value={s.focusReward??''} maxLength={90} placeholder="เช่น พักดูหนัง 1 ตอน" onChange={e=>setSettings({focusReward:e.target.value})}/>
            </label>
            <p>ตัวเลือกนี้เก็บในเครื่องและแสดงเวลาในหน้าวันนี้ ไม่มีการแจ้งเตือน</p>
            <a href="#/account" className="camp-link">แก้เป้าหมายระยะยาวในบัญชี <Icon name="next" size={15}/></a>
          </details>
        </section>
      </div>
      <div className="camp-stack">
        <section className="camp-paper me-index">
          <h2>การเรียนของฉัน</h2>
          <Menu items={[
            ['/journal/os','journal','สมุด 7 วัน','รายงาน AI และส่งเข้า Notion'],
            ['/journal','calendar','บันทึกการเรียน','ทบทวนสิ่งที่ถึงคิว ตั้งค่าการเชื่อม Notion'],
            ['/skills','target','ผลฝึก 6 ทักษะ','เช็กระดับ A2 ถึง B2 และนัดทวน'],
            ['/voice-progress','wave','พัฒนาการพูด','ย้อนดูผลการฝึกพูด'],
            ['/portfolio','reward','แฟ้มผลงาน','รวมสิ่งที่ฝึกสำหรับยื่นทุน'],
          ]}/>
        </section>
        <section className="camp-paper me-index">
          <h2>เพื่อนและบัญชี</h2>
          <Menu items={[
            ['/couple','heart','เรียนเป็นคู่','สร้างห้องส่วนตัวหรือทดลองคนเดียว'],
            ['/friends','group','เพื่อน','เพิ่มเพื่อนและดูผลการเรียนร่วมกัน'],
            ['/account','user',signed?'บัญชีและการซิงก์':'เข้าสู่ระบบ',signed?'ข้อมูลส่วนตัวและการสำรองข้อมูล':'เก็บความคืบหน้าไว้ใช้ข้ามเครื่อง'],
            ['/settings','filter','ตั้งค่า','หน้าจอ เพลง แผน BU และสำรองข้อมูล'],
            ['/privacy','lock','ความเป็นส่วนตัว','ข้อมูลที่เก็บและวิธีจัดการ'],
          ]}/>
        </section>
      </div>
    </div>
    <InstallCard/>
  </div>;
}
