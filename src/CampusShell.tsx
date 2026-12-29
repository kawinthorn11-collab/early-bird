import { useEffect, useState, type MouseEvent } from 'react';
import { courseByCode, TRACKS } from './curriculum';
import { useStore } from './store';
import { campusClock, hasTimetable } from './timetable';
import { Icon } from './Icon';
import { listState, openFromList, scrollStudy } from './ui';
import './bu.css';

export const courseName = (code:string) => courseByCode(code)?.name_th ?? code;
export function Ready({r}:{r:number|null}) {
  if (r===null) return <span className="bu-pct">ดูวิชา</span>;
  const pct=Math.round(r*100);
  return <span className="bu-pct" aria-label={'เตรียมแล้ว '+pct+'%'}>
    <span><i style={{width:pct+'%'}}/></span>{pct}%
  </span>;
}

export type CampusRoute = '/plan' | '/plan/words' | '/plan/week' | '/calendar' | '/advisor';

export function useCampusList<T extends object>(route:CampusRoute | `/course/${string}`, initial:T) {
  const [entry]=useState(()=>listState(route,initial));
  const [filters,setFilters]=useState(entry.filters);
  useEffect(()=>{
    if (entry.y===undefined) return;
    const frame=requestAnimationFrame(()=>scrollStudy(entry.y));
    return ()=>cancelAnimationFrame(frame);
  },[entry]);
  // Preserve normal links, including open-in-new-tab. Return to this particular search or week on Back.
  function follow(event:MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const path=(event.target as Element).closest('a[href^="#/"]')?.getAttribute('href')?.slice(1);
    if (!path || !/^\/(course\/|settings\/|advisor$)/.test(path)) return;
    event.preventDefault();
    openFromList(route, filters, path);
  }
  return {filters, setFilters, follow};
}
export function useCampusClock() {
  const [now,setNow]=useState(campusClock);
  useEffect(()=>{
    let tick:number;
    function update() {
      clearTimeout(tick);
      if(document.hidden) return;
      setNow(campusClock());
      tick=window.setTimeout(update,60000-Date.now()%60000+25);
    }
    update();
    document.addEventListener('visibilitychange',update);
    return ()=>{clearTimeout(tick);document.removeEventListener('visibilitychange',update);};
  },[]);
  return now;
}

export function CampusHeader({route,title}:{route:CampusRoute;title:string}) {
  const {s:{profile}}=useStore();
  return <header className="bu-head">
    <div className="camp-row">
      <div><h1>{title}</h1>
        <p>รุ่น {profile.cohort} · {TRACKS[profile.track]}</p>
      </div>
      <a className="bu-edit" href="#/settings/bu"><Icon name="filter" size={17}/>ปรับแผน</a>
    </div>
    <nav aria-label="แผนเรียน BU">
      <a href="#/plan" aria-current={route==='/plan'?'page':undefined}><Icon name="path"/>แผน 4 ปี</a>
      {(hasTimetable(profile.cohort) || route==='/plan/week') &&
        <a href="#/plan/week" aria-current={route==='/plan/week'?'page':undefined}><Icon name="clock"/>ตารางเรียน</a>}
      <a href="#/calendar" aria-current={route==='/calendar'?'page':undefined}><Icon name="calendar"/>ปฏิทิน</a>
      <a href="#/advisor" aria-current={route==='/advisor'?'page':undefined}><Icon name="target"/>วิชาเลือก</a>
    </nav>
  </header>;
}
