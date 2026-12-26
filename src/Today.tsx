// Home, the full path and the "more" page, laid out like a scrapbook: open the app and see one thing to do today.
import { lazy, Suspense, useState } from 'react';
import { useStore } from './store';
import { todayOf, type Stop } from './path';
import { Lodge } from './Lodge';
import { Icon } from './Icon';
import { MORE } from './menu';
import { todayISO } from './dates';
import { go } from './ui';
import { KINDS, clipDone, clipsForDay } from './clipIndex';
import { Ring } from './fx';
const Phrases = lazy(()=>import('./Phrases'));

export function TodayPage({ unit }: {unit?:string}) {
  const { p } = useStore();
  const t = todayOf(p);
  return <Lodge unitId={unit} extras={<Suspense fallback={null}><DayPlan stop={t.now} lessonDone={t.doneToday} /><Phrases /></Suspense>} />;
}

/** Today's list: the path lesson plus one shadowing clip, one teaching clip and one song. */
function DayPlan({ stop, lessonDone }: { stop: Stop; lessonDone: boolean }) {
  const { p } = useStore();
  const today = todayISO();
  const clips = clipsForDay(stop.day);
  if (!clips.length) return null;
  const done = [lessonDone, ...clips.map((c) => clipDone(p, c.id, today))];
  return (
    <section className="sb-plan" aria-labelledby="plan-h">
      <h2 id="plan-h">แผนวันนี้ <Ring value={done.filter(Boolean).length} max={done.length} label={`ทำแล้ว ${done.filter(Boolean).length} จาก ${done.length}`}>{done.filter(Boolean).length}/{done.length}</Ring></h2>
      <ol>
        <li className={lessonDone ? 'done' : ''}><button className="plan-row fx-glow" onClick={()=>go(stop.to)}><span className="plan-tick" aria-hidden="true">{lessonDone ? '✓' : '1'}</span><span><b>บทเรียนหลัก</b><small>{stop.title}</small></span><Icon name="next" size={16}/></button></li>
        {clips.map((c, i) => (
          <li key={c.id} className={done[i + 1] ? 'done' : ''}>
            <button className="plan-row fx-glow" onClick={() => go(`/clip/${c.id}`)}>
              <span className="plan-tick" aria-hidden="true">{done[i + 1] ? '✓' : i + 2}</span>
              <img src={`https://i.ytimg.com/vi/${c.id}/mqdefault.jpg`} alt="" referrerPolicy="no-referrer" loading="lazy" width={96} height={54} />
              <span><b>{KINDS[c.kind].icon} {c.title_th}</b><small>{KINDS[c.kind].th} · {c.minutes} นาที · {c.level}</small></span>
            </button>
          </li>
        ))}
      </ol>
      <button className="link" onClick={() => go('/clips')}>ดูคลิปทั้งหมด →</button>
    </section>
  );
}


const LOOKS = [{ id: '3d', label: '3D' }, { id: 'modern', label: 'โมเดิร์น' }, { id: 'scrapbook', label: 'สมุดภาพ' }] as const;
const groups = [
  {name:'อ่านและฝึกใช้',short:'ฝึกใช้',icon:'speech',routes:['/mini','/books','/words','/shift','/tutor','/placement']},
  {name:'ฝึกทักษะ',short:'ฝึกทักษะ',icon:'headset',routes:['/path/roles','/path/roles/denali','/path/videos','/run','/clips','/speak','/games','/toeic']},
  {name:'ชีวิตที่ BU',short:'ชีวิต BU',icon:'group',routes:['/pet','/friends','/plan','/calendar','/portfolio']},
  {name:'บัญชีและการตั้งค่า',short:'ตั้งค่า',icon:'filter',routes:['/account','/settings','/journal']},
] as const;
export function MorePage({ find }: { find: () => void }) {
  const { s, setSettings } = useStore();
  const look = s.look ?? '3d';
  const [chosen,select]=useState<number>(()=>history.state?.ebMenu ?? 0);
  const pick=(i:number)=>{
    select(i);
    history.replaceState({...history.state,ebMenu:i},'');
  };
  return <div className="study-map">
    <div className="eb-between">
      <h1>เพิ่มเติม</h1>
      <button className="eb-tool" onClick={find}><Icon name="search" size={18}/> ค้นหาทั้งเว็บ</button>
    </div>
    <div className="map-picker" role="group" aria-label="หมวดเมนู">
      {groups.map((g,i)=><button key={g.short} aria-pressed={chosen===i} aria-controls={'more-'+i} onClick={()=>pick(i)}>
        <Icon name={g.icon} size={22}/>{g.short}
      </button>)}
    </div>
    <div className="map-groups">
      {groups.map(({name,routes},i) => <section className="map-group" key={name} id={'more-'+i} data-selected={chosen===i}>
        <h2>{name}</h2>
        <ul className="eb-paper">
          {routes.map(route => {
            const item = MORE.find(m => m.to === route);
            if (!item) return null;
            return <li key={item.to}><button className="map-action" onClick={()=>go(item.to)}>
              <i><Icon name={item.mark} size={22}/></i>
              <span><b>{item.label}</b><small>{item.note}</small></span>
              <Icon name="next" size={16}/>
            </button></li>;
          })}
        </ul>
      </section>)}
    </div>
    <div className="map-looks" data-selected={chosen===groups.length-1} role="group" aria-label="หน้าตาแอป">
      <span>หน้าตาแอป</span>
      {LOOKS.map(l=><button className="eb-tool" key={l.id} aria-pressed={look===l.id}
        onClick={()=>setSettings({look:l.id})}>{look===l.id && <Icon name="check" size={15}/>}{l.label}</button>)}
    </div>
  </div>;
}
