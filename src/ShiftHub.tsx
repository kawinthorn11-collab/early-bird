import { useState } from 'react';
import { asset } from './audio';
import { Companion } from './Companion';
import { Icon } from './Icon';
import { todayISO } from './dates';
import { rounds } from './microPractice';
import { helped, suggestShift } from './shiftSession';
import { useStore } from './store';
import { go } from './ui';

const kinds = ['ทั้งหมด', ...new Set(rounds.map(r => r.category))];
const tools = [
  ['wave','ห้องฝึกพูด','ฟังแยกเสียง · อัดและเทียบทีละคำ','/lab'],
  ['mountain','เส้นทางสู่ Denali','17 ตอน · เลือกบทสนทนาเอง','/life'],
  ['headset','ฟังแล้วเลือก','30 วินาที · 1 ฉาก','/shift-loop/rescue'],
  ['cutlery','ฟังแล้วเสิร์ฟ','จัดถาดและทวนออเดอร์','/games/orders'],
  ['speak','ทวน 6 ข้อ','เลือกจับเวลาได้','/shift-loop/blitz'],
  ['speech','วิทยุเดินเล่น','ฟัง เว้นจังหวะ แล้วพูดตาม','/radio'],
] as const;

export function ShiftHub() {
  const { p } = useStore();
  const [filter, setFilter] = useState(kinds[0]);
  const [query, search] = useState('');
  const [limit, show] = useState(12);
  const day = todayISO();
  const next = suggestShift(p);
  const visible = rounds.filter(r => (filter===kinds[0] || r.category===filter)
    && (r.goal + ' ' + r.line + ' ' + r.category + ' ' + r.level).toLowerCase().includes(query.trim().toLowerCase()));
  const count = new Set(Object.keys(p.practice ?? {}).map(k=>k.match(/^(?:shift|table)-([a-z-]+)\//)?.[1])
    .filter(id=>id && rounds.some(r=>r.id===id))).size;
  return <div className="camp-page counter-hub">
    <div className="camp-row">
      <h1>ฟังและพูด</h1>
      <button className="camp-link" onClick={() => go('/journal')}>ฝึกแล้ว {count}/{rounds.length} ฉาก <Icon name="next" size={16}/></button>
    </div>
    <section className="counter-main">
      <img className="counter-picture" src={asset('camp/scenes/shift.webp')} alt=""/>
      <div>
        <small>49th State Brewing · Denali</small>
        <h2>{next.goal}</h2>
        <p>{next.level} · {next.category} · ประมาณ 90 วินาที</p>
        <div className="counter-main-links">
          <button data-start-audio className="camp-action" onClick={() => go('/shift-loop/' + next.id)}>
            <Icon name="play" filled size={17}/> เริ่มซ้อม
          </button>
          <button className="camp-sample" onClick={() => go('/shift/' + next.id)}>ตอบอิสระ</button>
        </div>
      </div>
      <Companion pose="listen" size={182}/>
    </section>
    <div className="camp-games">
      {tools.map(([icon, name, hint, route]) => <button type="button" className="camp-paper camp-game" data-icon={icon} key={route} onClick={() => go(route)}>
        <i><Icon name={icon} size={24}/></i><span><b>{name}</b><small>{hint}</small></span><Icon name="next" size={16}/>
      </button>)}
    </div>
    <section className="counter-catalog" aria-labelledby="counter-library">
      <header className="camp-row">
        <h2 id="counter-library">เลือกสถานการณ์</h2>
        <label><Icon name="search" size={18}/>
          <input type="search" value={query} aria-label="ค้นหาสถานการณ์" placeholder="ค้นหา เช่น ออร์เดอร์ หรือ B1"
            onChange={e => { search(e.target.value); show(12); }}/>
        </label>
      </header>
      <div className="counter-filters" role="group" aria-label="ประเภทสถานการณ์">
        {kinds.map(label => <button key={label} aria-pressed={filter === label}
          onClick={() => { setFilter(label); show(12); }}>{label}</button>)}
      </div>
      <div className="counter-shelf">
        {visible.slice(0,limit).map(r => {
          const done = helped(p,r.id,day);
          return <article className="camp-paper" key={r.id}>
            <small>{r.level} · {r.category}{done ? ' · ฝึกวันนี้แล้ว' : ''}</small>
            <h3>{r.goal}</h3>
            <div>
              <button className="camp-link" onClick={() => go('/shift-loop/' + r.id)} data-start-audio>
                <Icon name={done ? 'repeat' : 'play'} size={16}/> {done ? 'ฝึกอีกครั้ง' : 'ฝึกบทสนทนา'}
              </button>
              <button className="camp-link" onClick={() => go('/shift/' + r.id)}>ตอบอิสระ <Icon name="next" size={14}/></button>
            </div>
          </article>;
        })}
      </div>
      {visible.length>limit && <button className="camp-quiet" onClick={() => show(n => n+12)}>
        ดูอีก {Math.min(visible.length-limit,12)} ฉาก <Icon name="down" size={17}/>
      </button>}
      {!visible.length && <div className="camp-paper">
        <p role="status">ไม่พบฉากที่ตรงกัน ลองค้นด้วยหัวข้อสั้น ๆ หรือระดับภาษา</p>
        <button className="camp-link" onClick={() => { search(''); setFilter(kinds[0]); }}>ดูทั้งหมด</button>
      </div>}
    </section>
    <p className="counter-credit">สถานการณ์จำลองสำหรับฝึกภาษาอังกฤษในร้านอาหาร · เลือกตอบด้วยการพิมพ์หรือใช้ไมค์ได้</p>
  </div>;
}
