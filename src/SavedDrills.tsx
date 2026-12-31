import { useEffect, useState } from 'react';
import { useOnline } from './connection';
import { canStoreDrills, DRILL_CHANGED, listDrillFiles, recordedIds } from './drillCache';
import { LESSON_STOPS, lessonHeading, minutePath, stageNumber } from './path';
import { Icon } from './Icon';
import { useStore } from './store';
import { companionId } from './avatars';
import { go } from './ui';
import { FREE_DAYS } from './membership';
import './saved-drills.css';

export function useDownloads() {
  const [ids,set]=useState<string[]>([]);
  const online=useOnline();
  useEffect(()=>{
    if (!canStoreDrills()) return;
    let live=true, serial=0;
    const check=async()=>{
      const latest=++serial;
      try {
        const files=await listDrillFiles();
        const next=recordedIds(files).length ? (await import('./drillMedia')).readyDrills(files) : [];
        // A focus event should not restart a playing offline queue.
        if (live && latest===serial) set(prev=>prev.length===next.length && prev.every((id,i)=>id===next[i]) ? prev : next);
      } catch { /* No downloads when private mode blocks local storage. */ }
    };
    void check();
    addEventListener(DRILL_CHANGED,check);
    addEventListener('focus',check);
    return ()=>{ live=false; removeEventListener(DRILL_CHANGED,check); removeEventListener('focus',check); };
  },[]);
  useEffect(()=>{
    // Keep the current screens and focus words ready for the next offline launch.
    if (ids.length && online) void import('./drillMedia').then(m=>m.refreshDrills()).catch(()=>{});
  },[ids,online]);
  return ids;
}

export function useKeepDrill(id:string) {
  const ids=useDownloads();
  const {s}=useStore();
  const [state,set]=useState<'ready'|'saving'|'kept'|'error'|'space'|'offline'|'help'>('ready');
  useEffect(()=>{
    if (state!=='kept') return;
    const timer=setTimeout(()=>set('ready'),4500);
    return ()=>clearTimeout(timer);
  },[state]);
  const [unsupported]=useState(()=>!canStoreDrills() || !document.createElement('audio').canPlayType('audio/webm; codecs="opus"'));
  if (unsupported) return {trigger:null,notice:null,ids};
  const saved=ids.includes(id) || state==='kept';
  const start=async()=>{
    if (state==='saving') return;
    if (saved) { set(state==='help'?'ready':'help'); return; }
    if (!navigator.onLine) { set('offline'); return; }
    set('saving');
    try {
      await (await import('./drillMedia')).updateDrill(id,companionId(s.avatar));
      set('kept');
    } catch (e) {
      set(!navigator.onLine ? 'offline' : e instanceof Error && e.name==='QuotaExceededError' ? 'space' : 'error');
    }
  };
  const message={
    ready:'',saving:'กำลังเก็บเสียงและแบบฝึก 1 นาที…',
    kept:'เก็บแล้ว เปิดฝึกออฟไลน์ได้จากหน้า “วันนี้”',
    help:'เปิดฝึกหรือลบเสียงได้ที่ “วันนี้” ในเบราว์เซอร์นี้',
    offline:'ต่ออินเทอร์เน็ตก่อนเก็บเสียงด่านนี้',
    error:'ยังเก็บไม่ครบ ลองโหลดหน้าเว็บใหม่แล้วเก็บอีกครั้ง',
    space:'พื้นที่ไม่พอ ลองลบชุดเสียงที่ไม่ได้ใช้จากหน้า “วันนี้”',
  }[state];
  const trigger=<button type="button" className="keep-trigger" onClick={start} disabled={state==='saving'}
      data-kept={saved} aria-label={saved?'เก็บเสียงแล้ว ดูวิธีเปิดออฟไลน์':'เก็บเสียงและแบบฝึก 1 นาทีไว้ออฟไลน์'}
      title={saved?'เก็บไว้ในเบราว์เซอร์นี้แล้ว':'เก็บเสียงและแบบฝึก 1 นาทีไว้ใช้เมื่อไม่มีเน็ต'}>
      <Icon name={saved?'check':'download'} size={16}/>{saved?'เก็บแล้ว':state==='saving'?'กำลังเก็บ':'เก็บเสียง'}
    </button>;
  const notice=message && <div className="keep-status">
    <span role="status">{message}</span>
    {state!=='saving' && <button type="button" aria-label="ปิดข้อความ" onClick={()=>set('ready')}><Icon name="close" size={16}/></button>}
  </div>;
  return {trigger,notice,ids};
}

export function SavedDrills({signed,ids}:{signed:boolean|null; ids:string[]}) {
  const [selected,select]=useState('');
  const [confirm,ask]=useState('');
  const [error,warn]=useState(false);
  const online=useOnline();
  if (!ids.length) return null;
  const stored=LESSON_STOPS.filter(s=>ids.includes(s.id));
  const current=stored.find(s=>s.id===selected)??stored[0];
  if (!current) return null;
  const id=current.id, locked=current.day>FREE_DAYS && signed!==true;
  const remove=async()=>{
    if (confirm!==id) { ask(id); return; }
    try {
      await (await import('./drillMedia')).updateDrill(id);
      ask(''); select(''); warn(false);
    } catch { warn(true); }
  };
  return <section className="camp-paper local-drills" aria-label="แบบฝึกออฟไลน์" data-offline={!online}>
    <div className="local-heading">
      <span><Icon name="headset" size={22}/></span>
      <div><h2>ฝึกออฟไลน์</h2><small>{online?'เก็บในเบราว์เซอร์นี้':'ไม่มีอินเทอร์เน็ต'} · {stored.length} ด่าน</small></div>
    </div>
    <select aria-label="ด่านที่เก็บไว้" value={id} onChange={e=>{select(e.target.value);ask('');warn(false);}}>
      {stored.map(s=><option key={s.id} value={s.id}>{stageNumber(s.id)} · {lessonHeading(s.id,s.title)}</option>)}
    </select>
    <div className="local-actions">
      {confirm!==id && !locked && <button type="button" className="camp-quiet" onClick={()=>go('/radio/drills/'+id)}>
        <Icon name="wave" size={17}/>ฟังต่อเนื่อง
      </button>}
      {confirm!==id&&!locked&&<button type="button" className="camp-quiet" onClick={()=>go('/lab/'+id+'/ear')}>
        <Icon name="headset" size={17}/>แยกเสียง
      </button>}
      {confirm===id ? <button type="button" className="eb-link" onClick={()=>ask('')}>ยกเลิก</button> :
      <button type="button" className="camp-action" disabled={locked && !online} onClick={()=>go(minutePath(id))}>
        <Icon name={locked?'lock':'play'} filled size={16}/>{locked?'เข้าสู่ระบบ':'ฝึก 1 นาที'}
      </button>}
      <button type="button" className="camp-link local-remove" aria-label={confirm===id?'ยืนยันลบเสียง':'ลบเสียง'} title="ลบเสียง" onClick={()=>void remove()}>
        {confirm===id?'ยืนยันลบเสียง':<><Icon name="trash" size={18}/><span>ลบเสียง</span></>}</button>
    </div>
    {(error || confirm===id || (locked && !online)) && <p role="status">{error?'ยังลบไม่ได้ ลองอีกครั้ง':
      confirm===id?'ลบเสียงด่านนี้จากเครื่องเท่านั้น คะแนนกับคำศัพท์ยังอยู่':'ต้องเข้าสู่ระบบก่อนปิดอินเทอร์เน็ตสำหรับด่านนี้'}</p>}
  </section>;
}
