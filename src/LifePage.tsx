import {useEffect,useState} from 'react';
import {useStore} from './store';
import {Icon} from './Icon';
import {Companion} from './Companion';
import {Listen} from './Listen';
import {VoiceTry,type SpokenClip} from './VoiceTry';
import {go,scrollStudy} from './ui';
import {asset,sfx,stopAll} from './audio';
import {actLife,beginLife,chapterFor,decide,lifeChapters,lifeCount,lifeVoice,listenLife,panorama,sceneAt,type LifeDecision,type Chapter,type LifeMethod} from './denaliLife';
import type {LifeAttempt} from './lifeProgress';
import './day.css';
import './life.css';

const numberOf=(c:Chapter)=>String(1+lifeChapters.indexOf(c)).padStart(2,'0');
function JourneyMap(){
  const {p}=useStore();
  const {done,routes,next,active}=lifeCount(p);
  const groups=[['ก่อนออกเดินทาง',0,3],['เดินทางสู่ Alaska',3,7],['เข้าเวรที่ร้าน',7,14],['ชีวิตหลังเลิกงาน',14,17]] as const;
  const [chapter,select]=useState(()=>groups.findIndex(([,a,b])=>lifeChapters.indexOf(next)>=a&&lifeChapters.indexOf(next)<b));
  const [,start,end]=groups[chapter];
  return <div className="camp-page life-map">
    <header className="camp-row"><button className="camp-link" onClick={()=>go('/shift')}><Icon name="left"/>ฝึกพูด</button>
      <button className="camp-link" onClick={()=>go('/skills')}>ผลฝึกของฉัน <Icon name="next" size={16}/></button></header>
    <section className="life-poster">
      <img src={asset(panorama('rail'))} width="1254" height="304" alt="รถไฟแล่นผ่านทะเลสาบและเทือกเขาอะแลสกา"/>
      <div>
        <span className="day-eyebrow">WORK & TRAVEL · ALASKA</span>
        <h1>เส้นทางสู่ Denali</h1>
        <p>ผ่าน {done} จาก 17 ตอน · พบ {routes} จาก 34 เส้นทาง</p>
        <button className="camp-action" data-start-audio onClick={()=>go('/life/'+next.id)}>
          <Icon name="play" size={16} filled/>{active?'เล่นต่อ':done===17?'ลองอีกเส้นทาง':'เริ่มตอน '+numberOf(next)} · {next.label}</button>
      </div>
    </section>
    <div role="group" aria-label="ช่วงการเดินทาง" className="day-chips life-groups">
      {groups.map(([title,a,b],i)=><button key={title} aria-pressed={chapter===i} onClick={()=>select(i)}>
        <span>{title}</span><small>{lifeChapters.slice(a,b).filter(c=>p.life?.[c.id]?.mask).length}/{b-a}</small>
      </button>)}
    </div>
    <div className="life-list">
      {lifeChapters.slice(start,end).map(c=>{
        const item=p.life?.[c.id],current=item&&item.run.turn<3;
        return <button key={c.id} className="camp-paper life-ticket" data-start-audio onClick={()=>go('/life/'+c.id)}>
          <img loading="lazy" src={asset(panorama(c.scene))} alt=""/>
          <span className="life-caption"><small>{numberOf(c)} · {c.level} · {c.title}</small><b>{c.label}</b>
          <span>{current?'กำลังฝึกช่วง '+(item.run.turn+1)+'/3':item?.mask?'ผ่าน '+(item.mask===3?'2/2':'1/2')+' เส้นทาง':c.location}</span></span>
          <Icon name={current?'play':item?.mask===3?'check':'next'} size={18}/>
        </button>;
      })}
    </div>
    <p className="day-fine">เรื่องแต่งเพื่อฝึกภาษา แต่ละตอนเลือกได้สองเส้นทาง ตารางเดินทาง เงื่อนไขงาน และบทสัมภาษณ์เป็นตัวอย่าง ควรตรวจข้อมูลจริงกับผู้รับผิดชอบก่อนใช้</p>
  </div>;
}

function Recap({c,r}:{c:Chapter;r:LifeAttempt}){
  const {p,update}=useStore();
  const idx=lifeChapters.indexOf(c);
  const after=lifeChapters[idx+1];
  const path=c.paths[r.path!];
  const outcomes=p.journey?.log?.filter(e=>e.id.startsWith(r.uid+'.'))??[];
  const [replaying,review]=useState(false);
  return <div className="camp-page day-page life-recap">
    <header className="camp-row"><button className="camp-link" onClick={()=>go('/life')}><Icon name="left"/>แผนที่ 17 ตอน</button>
      <small>{c.title} · {numberOf(c)}/17</small></header>
    <section className="camp-paper day-block">
      <div className="camp-row"><div><b className="day-eyebrow">DENALI · {numberOf(c)}</b>
        <h1>ผ่านตอน{c.label}แล้ว</h1><p>พบ {p.life?.[c.id].mask===3?2:1} จาก 2 เส้นทาง</p></div><Companion pose="win" size={104}/></div>
      <div className="day-notes">
        <span>ทางเลือกของคุณ</span><p lang="en">{path.reply}</p>
        {outcomes.length>0&&<small>ตอบได้เองครั้งแรก {outcomes.filter(e=>e.help==='first'&&e.ok).length}/{outcomes.length} ช่วง</small>}
      </div>
      <button className="camp-link" aria-expanded={replaying} onClick={()=>{stopAll();review(!replaying)}}><Icon name="headset"/> ฟังบทสนทนาที่เลือก<Icon name="down" size={16}/></button>
      {replaying&&<div className="life-transcript">
        {[[c.line,'welcome'],[path.reply,r.path+'-reply'],...path.steps.flatMap((step,i)=>[[step.line,r.path+'-'+i],[step.answer,r.path+'-'+i+'-reply']])].map(([line,part],i)=>
          <div key={part}><small>{i%2?'ตัวอย่างคำตอบ':c.person}</small><p lang="en">{line}</p>
            {i%2===1&&<small>{i===1?c.intro:path.steps[(i-3)/2].tip}</small>}
            <Listen line={line} src={lifeVoice(c,part)}/></div>)}
      </div>}
      <div className="day-actions">
        <button className="camp-action" data-start-audio onClick={()=>go(after?'/life/'+after.id:'/life')}>
          {after?'ตอนถัดไป · '+after.label:'ดูเส้นทางทั้งหมด'}<Icon name="arrow" size={17}/></button>
        <button className="camp-quiet" onClick={()=>update(d=>beginLife(d,c.id,Date.now(),true))}><Icon name="repeat" size={16}/>ลองอีกทาง</button>
      </div>
      <button className="camp-link" onClick={()=>go('/lab/'+c.drill)}>เทียบเสียงในห้องฝึกพูด <Icon name="wave" size={17}/></button>
      <button className="camp-link" onClick={()=>go('/shift-loop/'+c.drill)}>ฝึกประโยคใกล้เคียง <Icon name="next" size={17}/></button>
    </section>
  </div>;
}
const modes={choose:'เลือกตอบ',text:'พิมพ์เอง',speech:'พูดเอง'};

function LifeTurn({c,r,mode,setMode}:{c:Chapter;r:LifeAttempt;mode:LifeMethod;setMode:(m:LifeMethod)=>void}){
  const {update}=useStore();
  const {src,step,line,part,options}=sceneAt(c,r);
  const [end,ended]=useState(false);
  const [shown,reveal]=useState(false);
  const [choice,set]=useState('');
  const [clip,take]=useState<SpokenClip>();
  const [busy,lock]=useState(false);
  const [failure,fail]=useState<LifeDecision>();
  const [slow,pace]=useState(false);
  const [marked,mark]=useState(false);
  useEffect(()=>{scrollStudy();return stopAll},[]);
  useEffect(()=>{
    const hide=()=>{if(document.hidden)stopAll()};
    document.addEventListener('visibilitychange',hide);
    return()=>document.removeEventListener('visibilitychange',hide);
  },[]);
  const track=(aided:boolean,play=true)=>update(d=>listenLife(d,c,r,aided,play));
  const respond=(v:string)=>{
    if(busy||!v.trim())return;
    stopAll();
    const result=decide(c,r,v);
    update(d=>{actLife(d,c,r,v,mode)});
    if(!result.accepted){fail(result);requestAnimationFrame(()=>document.querySelector('.life-talk [role=status]')?.scrollIntoView({block:'center'}));return}
    sfx(r.turn===2?'win':'ok');
  };
  const aid=()=>{
    stopAll();track(true,false);reveal(true);
  };
  const utterance=mode==='text'?choice:clip?.webText??'';
  const userReplied=mode!=='choose'&&!!utterance.trim();
  const label=r.turn===0?'เลือกวิธีตอบ':r.turn===1?'ฟังสิ่งที่เปลี่ยนไป':'ยืนยันรายละเอียด';
  return <div className="camp-page day-page life-episode">
    <header className="day-track">
      <div className="camp-row"><button className="camp-link" onClick={()=>go('/life')}><Icon name="left" size={17}/>ตอน {numberOf(c)} · {c.label}</button>
        <b>{r.turn+1} / 3</b></div>
      <progress value={r.turn} max={3} aria-label="ความคืบหน้าของตอน"/>
    </header>
    <section className="camp-paper day-round life-talk">
      <div className="life-scene">
        <img className="life-back" src={asset(panorama(c.scene))} alt=""/>
        <span>{c.location}</span>
        <Companion pose={failure?'hug':busy?'mic':r.turn===0?'listen':c.scene==='menu'?'server':'hello'} size={119}/>
      </div>
      <div className="camp-row"><b className="day-eyebrow">{c.person}</b><span className="day-skill">{c.level}</span></div>
      {r.turn===0&&<p className="day-fine">{c.goal}</p>}
      {r.turn>0&&<details className="life-note"><summary>ทางเลือกก่อนหน้า</summary><p lang="en">{c.paths[r.path!].reply}</p></details>}
      <div className="day-prompt">
        {shown?<p className="day-line" lang="en">{line}</p>:<h1>{label}</h1>}
        {!busy&&<div className="day-listen">
          <Listen key={part+slow} line={line} src={src} slow={slow} title={r.heard?'ฟังอีกครั้ง':'ฟังบทพูด'}
            playOnOpen={!r.heard&&!!navigator.userActivation?.isActive} onListen={()=>track(slow)}
            onEnded={()=>ended(true)} onUnavailable={aid}/>
          <button className="camp-link" aria-pressed={slow} onClick={()=>{stopAll();pace(!slow);ended(false)}}>{slow?'ช้า · 0.75×':'ปกติ · 1×'}</button>
          {!shown&&<button className="camp-link" onClick={aid}>เปิดบทพูด</button>}
        </div>}
        {!shown&&!end&&<small>ฟังให้จบก่อนเลือกคำตอบ หรือเปิดบทพูดเพื่ออ่าน</small>}
      </div>
      {(shown||end)&&<>
        {r.turn===0&&<h2>{c.question}</h2>}
        <div role="group" aria-label="วิธีตอบ" className="day-chips life-modes">
          {(Object.keys(modes) as LifeMethod[]).map(m=><button key={m} disabled={busy} aria-pressed={mode===m} onClick={()=>{
            stopAll();setMode(m);take(undefined);set('');fail(undefined);
          }}>{modes[m]}</button>)}
        </div>
        {r.repaired&&<div role="status" className="day-notes">
          <span>ลองตอบอีกครั้ง</span>
          <p>{failure?.warning||(!step?c.intro:step.tip)}</p>
          {failure?.missing.length?<p>ลองใส่ข้อมูลเรื่อง {failure.missing.join(' · ')}</p>:null}
          {!step&&<Listen line={c.miss} src={lifeVoice(c,'clarify')} title="ฟังคำถามใหม่"/>}
        </div>}
        {mode==='choose'?<div className="day-choices">
          {options.map((opt,i)=><button key={opt} onClick={()=>respond(opt)} lang="en"><span>{String.fromCharCode(65+i)}</span>{opt}</button>)}
        </div>:<>
          {mode==='text'?<label className="day-input"><span>ตอบด้วยภาษาอังกฤษ</span><textarea rows={3} value={choice} lang="en" placeholder="I’d like…" maxLength={350} onChange={e=>set(e.target.value)}/></label>:
          <><VoiceTry clip={clip} onClip={take} onBusy={lock} recognize/>
          {clip&&<p>{clip.webText?'ได้ยิน · '+clip.webText:'ถอดเสียงไม่ได้ ลองพิมพ์สิ่งที่พูด หรือกดอัดใหม่'}</p>}</>}
          <small>จับคำสำคัญเพื่อเลือกเส้นทาง คำตอบที่ใช้สำนวนต่างออกไปอาจต้องเลือกตอบช่วย</small>
          <div className="day-actions">
            <button className="camp-action" disabled={!userReplied||busy} onClick={()=>respond(utterance)}>ส่งคำตอบ</button>
            <button className="camp-link" disabled={busy} onClick={()=>{track(true,false);mark(true)}}>ขอตัวอย่าง</button>
          </div>
          {marked&&<div className="day-notes"><p>{step?.answer??c.paths[0].reply}</p></div>}
        </>}
      </>}
    </section>
    <p className="day-fine">สถานการณ์สมมติ · เก็บเส้นทางกับผลฝึกในบัญชี โดยไม่เก็บเสียงหรือข้อความที่คุณตอบ</p>
  </div>;
}
function LifeChapter({c}:{c:Chapter}){
  const {p,update}=useStore();
  const [mode,setMode]=useState<LifeMethod>('choose');
  const run=p.life?.[c.id]?.run;
  useEffect(()=>{if(!run)update(d=>beginLife(d,c.id))},[c.id,!!run]);
  useEffect(()=>()=>stopAll(),[]);
  if(!run)return <div role="status">กำลังเปิดตอน</div>;
  return run.turn===3?<Recap c={c} r={run}/>:<LifeTurn key={run.uid+'-'+run.turn} c={c} r={run} mode={mode} setMode={setMode}/>;
}

export default function LifePage({id}:{id?:string}){
  const c=id?chapterFor(id):undefined;
  return c?<LifeChapter key={c.id} c={c}/>:<JourneyMap/>;
}
