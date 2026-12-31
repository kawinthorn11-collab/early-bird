import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, defaultSettings } from './store';
import { COHORTS, TRACKS, myPlan, defaultTermDates, totalCredits, type Cohort, type Term, type Track } from './curriculum';
import { thaiRange, isISODate } from './dates';
import { PROGRESS_KEY, emptyProgress } from './freshStart';
import { downloadBackup, downloadJson, idbGet, importAll, putTogether } from './db';
import {type Checkpoint, deviceKey, checkpointJson} from './checkpoints';
import { signOutNow, useSignedIn, useMemberKey } from './membership';
import { sfx, setSfx, HAS_SERVER } from './audio';
import {trackFor} from './ambience';
import {ScenePicker,DisplayComfort} from './Daylight';
import { MusicControls, trackName } from './FocusSound';
import { Companion } from './Companion';
import { Icon } from './Icon';
import type { Settings } from './types';
import './settings.css';

function SoundPanel() {
  const { s, setSettings } = useStore();
  const active = s.music && s.musicVol > 0;
  return <section className="camp-paper pref-panel pref-sound">
    <div className="camp-row">
      <h2><Icon name="headset"/>เสียงตอนเรียน</h2>
      <button type="button" className="pref-power" aria-label="เพลงประกอบ" aria-pressed={active}
        onClick={() => setSettings({music:!active, musicVol:s.musicVol || .35})}>
        <span aria-hidden="true"/>{active ? 'เปิด' : 'ปิด'}
      </button>
    </div>
    <div className="pref-record" data-on={active}>
      <Companion size={85} pose="listen" interactive/>
      <div aria-live="polite">
        <small>{active ? 'กำลังเล่น' : s.focusAuto ? 'เล่นเมื่อเริ่มเรียน' : 'เพลงที่เลือกไว้'}</small>
        <strong>{trackName(trackFor(s,location.hash))}</strong>
        {s.focusAuto && !active && <button className="camp-link" onClick={() => setSettings({music:false})}>ปิดเล่นอัตโนมัติ</button>}
      </div>
      <span className="camp-bars" aria-hidden="true"><i/><i/><i/><i/><i/></span>
    </div>
    <MusicControls more/>
    <label className="pref-check">
      <input type="checkbox" checked={s.sfx} onChange={e => {
        const enabled = e.target.checked;
        setSfx(enabled);
        setSettings({sfx:enabled});
        if (enabled) sfx('tap');
      }}/> เสียงเอฟเฟกต์ตอนตอบ
    </label>
    <p>เพลงจะเบาลงตอนฟังภาษาอังกฤษและเงียบตอนอัดเสียง เมื่อเปิดเว็บครั้งถัดไป เพลงที่เปิดไว้จะเริ่มหลังแตะเริ่มเรียน</p>
  </section>;
}

const themes = [['auto','ตามเครื่อง'],['light','สว่าง'],['dark','มืด']] as const;
function DisplayPanel() {
  const { s, setSettings } = useStore();
  return <section className="camp-paper pref-panel">
    <h2><Icon name="sun"/>หน้าจอ</h2>
    <div className="pref-themes" role="group" aria-label="โหมดสี">
      {themes.map(([key, label]) => <button type="button" key={key} aria-pressed={s.theme===key}
        onClick={()=>setSettings({theme:key})}>
        <span data-palette={key} aria-hidden="true"><i/><i/><i/></span>
        <b>{label}</b>
        {s.theme===key && <Icon name="check" size={17}/>}
      </button>)}
    </div>
    <h3>ภาพหน้าแรก</h3>
    <ScenePicker/>
    <DisplayComfort/>
    <div className="pref-fields">
      <label className="pref-field">รูปแบบบทเรียน
        <select value={s.look ?? '3d'} onChange={e => setSettings({look:e.target.value as Settings['look']})}>
          <option value="3d">3D</option><option value="modern">โมเดิร์น</option><option value="scrapbook">สมุดภาพ</option>
        </select>
      </label>
      <label className="pref-field">ธีมคริสต์มาส
        <select value={s.season} onChange={e => setSettings({season:e.target.value as Settings['season']})}>
          <option value="auto">1 ธ.ค. – 6 ม.ค.</option><option value="on">เปิดเสมอ</option><option value="off">ปิด</option>
        </select>
      </label>
    </div>
    <a className="pref-link" href="#/pet"><Icon name="paw" size={18}/>เปลี่ยนสัตว์เลี้ยงและท่าทาง<Icon name="next" size={15}/></a>
  </section>;
}

function PlanPanel({section}:{section?:string}) {
  const panel=useRef<HTMLElement>(null);
  const chosen=section==='bu' || section==='dates';
  useEffect(()=>{
    if (!chosen) return;
    const frame=requestAnimationFrame(()=>panel.current?.scrollIntoView({block:'start',behavior:'instant'}));
    return ()=>cancelAnimationFrame(frame);
  },[chosen,section]);
  const { s, setSettings } = useStore();
  const profile = s.profile;
  const terms = useMemo(()=>myPlan(profile),[profile]);
  const [invalid, setInvalid] = useState('');
  const setProfile = (patch:Partial<typeof profile>) => setSettings({profile:{...profile, ...patch}});
  const change = (term:Term, key:'start'|'end', value:string) => {
    if (!isISODate(value)) return;
    const dates = {start:term.start, end:term.end, [key]:value};
    if (dates.end < dates.start) { setInvalid(term.id); return; }
    setInvalid('');
    setProfile({termDates:{...profile.termDates, [term.id]:dates}});
  };
  const reset = (id:string) => {
    const { [id]: _, ...rest } = profile.termDates;
    setInvalid('');
    setProfile({termDates:rest});
  };
  return <section ref={panel} className="camp-paper pref-panel" style={{scrollMarginTop:16}}>
    <div className="camp-row">
      <h2><Icon name="book"/>แผนเรียน BU</h2>
      <a className="pref-link" href="#/plan">ดูแผน<Icon name="next" size={15}/></a>
    </div>
    <label className="pref-field">ชื่อเล่น
      <input value={s.name} placeholder="อยากให้เราเรียกว่าอะไร" onChange={e=>setSettings({name:e.target.value})}/>
    </label>
    <div className="pref-fields">
      <label className="pref-field">รุ่น
        <select value={profile.cohort} onChange={e=>{setInvalid(''); setProfile({cohort:e.target.value as Cohort});}}>
          {COHORTS.map(c=><option key={c} value={c}>รุ่น {c}</option>)}
        </select>
      </label>
      <label className="pref-field">แผนการเรียน
        <select value={profile.track} onChange={e=>{setInvalid(''); setProfile({track:e.target.value as Track});}}>
          {(Object.keys(TRACKS) as Track[]).map(t=><option key={t} value={t}>{TRACKS[t]}</option>)}
        </select>
      </label>
    </div>
    <p>{totalCredits(terms)} หน่วยกิต · {terms.length} ภาคการศึกษา</p>
    <details className="pref-dates" open={section==='dates'}>
      <summary><Icon name="calendar" size={18}/>ปรับวันเปิดและปิดภาค<Icon name="down" size={16}/></summary>
      <p>ปี 1 อ้างอิงปฏิทิน BU ปีการศึกษา 2570 และตารางเรียนรุ่น 1/1 ส่วนปี 2–4 เป็นค่าประมาณ ปรับได้เมื่อมหาวิทยาลัยประกาศ</p>
      {terms.map(t=>{
        const original = defaultTermDates(t.id);
        return <fieldset key={t.id}>
          <legend>{t.label}{t.estimate && <small>ค่าประมาณ</small>}{t.edited && <small>แก้แล้ว</small>}</legend>
          <div className="pref-fields">
            <label className="pref-field">วันเปิด<span className="sr-only">{t.label}</span>
              <input type="date" max={t.end} value={t.start} onChange={e=>change(t,'start',e.target.value)}/>
            </label>
            <label className="pref-field">วันปิด<span className="sr-only">{t.label}</span>
              <input type="date" min={t.start} value={t.end} onChange={e=>change(t,'end',e.target.value)}/>
            </label>
          </div>
          {invalid===t.id && <p role="alert">ยังไม่ได้เปลี่ยนวันที่ วันปิดภาคต้องไม่มาก่อนวันเปิด</p>}
          {t.edited && <button className="camp-link" onClick={()=>reset(t.id)}>คืนค่าเดิม · {thaiRange(original.start, original.end)}</button>}
        </fieldset>;
      })}
    </details>
  </section>;
}

function LocalModels() {
  const {s,setSettings} = useStore();
  const [status, setStatus] = useState<{mlxWhisper:boolean; elevenlabs:boolean; routerModels:string[]}>();
  useEffect(()=>{
    const controller = new AbortController();
    void fetch('/api/status', {signal:controller.signal}).then(r=>r.json()).then(setStatus).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  const models = status?.routerModels ?? [];
  return <section className="camp-paper pref-panel">
    <h2><Icon name="speak"/>เสียงและ AI ในเครื่อง</h2>
    <label className="pref-field">ระบบถอดเสียงพูด
      <select value={s.stt} onChange={e=>setSettings({stt:e.target.value as Settings['stt']})}>
        <option value="auto">อัตโนมัติ (ในเครื่องก่อน)</option>
        <option value="local">MLX Whisper ในเครื่อง {status?.mlxWhisper ? '(พร้อม)' : '(ไม่พบ)'}</option>
        <option value="eleven">ElevenLabs Speech-to-Text {status?.elevenlabs ? '(พร้อม)' : '(ไม่มี key)'}</option>
        <option value="webspeech">Web Speech ของเบราว์เซอร์</option>
      </select>
    </label>
    <label className="pref-field">โมเดล AI สำหรับคำถามต่อเนื่องและผลตอบกลับ
      <select value={s.aiModel} onChange={e=>setSettings({aiModel:e.target.value})}>
        <option value="">ใช้ชุดคำถามที่เตรียมไว้</option>
        {s.aiModel && !models.includes(s.aiModel) && <option value={s.aiModel}>{s.aiModel} (ที่เลือกไว้)</option>}
        {models.map(m=><option key={m} value={m}>{m}</option>)}
      </select>
    </label>
    {!models.length && <p>ยังไม่พบโมเดลจาก 9Router ใช้ชุดคำถามในบทเรียนได้เลย</p>}
  </section>;
}

function LocalCopies({member}:{member:string|null}) {
  const {syncing}=useStore();
  const [data,set]=useState<{key:string;points:Checkpoint[]}|null>(null);
  const [space,note]=useState('');
  const key=deviceKey(member);
  const [failed,fail]=useState(false);
  const read=()=>{
    if(!key)return;
    void idbGet<Checkpoint[]>(key).then(v=>{set({key,points:v??[]});fail(false)},()=>fail(true));
  };
  useEffect(()=>{
    if(!syncing) read();
    if(navigator.storage?.estimate)void navigator.storage.estimate().then(({usage,quota})=>{
      if(quota)note('เว็บนี้ใช้พื้นที่ '+((usage??0)/1e6).toFixed(1)+' MB จากที่เบราว์เซอร์จัดให้ประมาณ '+Math.round(quota/1e6).toLocaleString()+' MB');
    }).catch(()=>{});
  },[key,syncing]);
  const points=data?.key===key?data.points:[];
  return <details className="pref-dates pref-copies" onToggle={e=>{if(e.currentTarget.open)read()}}>
    <summary>สำเนาความคืบหน้าในเครื่อง<Icon name="down" size={16}/></summary>
    <p>เก็บ 3 วันเรียนล่าสุดและอีก 1 สำเนาก่อนนำเข้าไฟล์ รวมสัตว์เลี้ยงและศัพท์ที่บันทึกไว้ ยกเว้นเสียงอัดและการตั้งค่า</p>
    {space&&<small>{space}</small>}
    {!key?<p>{member==='guest'?'เข้าสู่บัญชีเดิมเพื่อดูสำเนาของบัญชีนั้น':'กำลังรอการซิงก์บัญชี'}</p>:
      failed?<p role="alert">เปิดที่เก็บข้อมูลไม่ได้ ลองส่งออกไฟล์สำรอง</p>:
      !points.length?<p>สำเนาแรกจะปรากฏหลังเริ่มเรียน</p>:
      points.map(point=><div key={String(point.beforeImport)+point.day}>
        <span>{point.beforeImport?'ก่อนนำเข้า · ':''}{new Date(point.at).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'})}
        <small>{point.p.xp.toLocaleString()} XP · เรียน {Object.keys(point.p.days).length} วัน</small></span>
        <button className="camp-quiet" onClick={()=>{
          if(deviceKey(member)===key)downloadJson(checkpointJson(point),'early-bird-'+point.day+(point.beforeImport?'-before':'')+'.json');
        }}>ดาวน์โหลด</button></div>)}
    <p>เลือกดาวน์โหลด แล้วกดนำเข้าไฟล์เมื่อต้องการกู้คืนในเครื่อง หากเปิดซิงก์ ข้อมูลจะรวมกับบัญชีที่ใช้ สำเนาในเครื่องจะหายเมื่อล้างข้อมูลเว็บ</p>
  </details>;
}
function DataPanel() {
  const {p}=useStore();
  const member=useMemberKey();
  const signed = useSignedIn();
  const input = useRef<HTMLInputElement>(null);
  const [msg,setMsg] = useState('');
  const [busy,setBusy] = useState(false);
  const run = async (action:()=>Promise<void>)=>{
    if (busy) return;
    setBusy(true);
    setMsg('');
    try { await action(); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ ลองอีกครั้งได้เลย'); }
    finally { setBusy(false); }
  };
  const restore = (file:File)=>run(async()=>{
    if (!confirm('ใช้ความคืบหน้าและการตั้งค่าจากไฟล์นี้แทนข้อมูลเดิมในเครื่อง? ควรส่งออกสำรองก่อนดำเนินการ')) return;
    await importAll(await file.text(),{p,member});
    location.reload();
  });
  const reset = ()=>run(async()=>{
    if (signed===null || !confirm(signed
      ? 'ออกจากระบบ ล้างสำเนาในเครื่องของบัญชีนี้ แล้วเริ่มความคืบหน้าและการตั้งค่าใหม่บนเครื่องนี้? ข้อมูลบนคลาวด์ยังอยู่'
      : 'ล้างสำเนาแล้วเริ่มความคืบหน้าและการตั้งค่าใหม่บนเครื่องนี้? การทำงานนี้ย้อนกลับไม่ได้')) return;
    const key=deviceKey(member);
    if (signed) await signOutNow();
    const entries:[string,unknown][]=[[PROGRESS_KEY, emptyProgress()], ['settings',defaultSettings()]];
    if(key)entries.push([key,[]]);
    await putTogether(entries);
    localStorage.removeItem('eb-sync-uid');localStorage.removeItem('eb-synced-at');
    location.reload();
  });
  return <section className="camp-paper pref-panel">
    <h2><Icon name="cloud"/>บัญชีและข้อมูล</h2>
    <nav className="pref-jumps" aria-label="จัดการข้อมูล">
      <a className="pref-link" href="#/account"><Icon name="user" size={18}/>{signed ? 'บัญชีและการซิงก์' : 'เข้าสู่ระบบและซิงก์'}<Icon name="next" size={15}/></a>
      <a className="pref-link" href="#/journal"><Icon name="journal" size={18}/>บันทึกและ Notion<Icon name="next" size={15}/></a>
      <a className="pref-link" href="#/privacy"><Icon name="lock" size={18}/>ความเป็นส่วนตัว<Icon name="next" size={15}/></a>
    </nav>
    <p>สำรองก่อนเปลี่ยนเครื่อง ไฟล์มีข้อมูลการเรียนและเสียงที่เคยบันทึกไว้ในเครื่องนี้ ควรเก็บไว้เป็นส่วนตัว</p>
    <div className="pref-backup">
      <button disabled={busy} className="camp-action" onClick={()=>run(downloadBackup)}><Icon name="download" size={17}/>ส่งออกไฟล์</button>
      <button disabled={busy} className="camp-quiet" onClick={()=>input.current?.click()}>นำเข้าไฟล์</button>
      <input type="file" ref={input} hidden accept=".json,application/json" onChange={e=>{
        const file=e.target.files?.[0]; e.target.value='';
        if (file) void restore(file);
      }}/>
    </div>
    <LocalCopies member={member}/>
    <details className="pref-dates">
      <summary>เริ่มใหม่ในเครื่องนี้<Icon name="down" size={16}/></summary>
      <p>ล้างความคืบหน้า สำเนาของบัญชีนี้ สัตว์เลี้ยง และการตั้งค่าในเครื่องนี้ เสียงที่เคยบันทึกอยู่ในเครื่องจะยังอยู่ เปิดจัดการได้ในห้องฝึกพูด{signed && ' ระบบจะออกจากบัญชีก่อน โดยเก็บข้อมูลบนคลาวด์ไว้'}</p>
      <button disabled={busy || signed===null} className="camp-link" onClick={reset}>ล้างความคืบหน้าในเครื่อง</button>
    </details>
    {msg && <p role="alert">{msg}</p>}
  </section>;
}

export default function SettingsPage({section}:{section?:string}) {
  return <div className="camp-page preferences">
    <header className="camp-row">
      <h1>ตั้งค่า</h1>
      <a className="pref-link" href="#/"><Icon name="home" size={17}/>กลับหน้าวันนี้</a>
    </header>
    <div className="pref-grid">
      <div className="camp-stack">
        <SoundPanel/>
        {HAS_SERVER && <LocalModels/>}
      </div>
      <div className="camp-stack">
        <DisplayPanel/>
        <PlanPanel section={section}/>
      </div>
    </div>
    <DataPanel/>
  </div>;
}
