import {Companion} from './Companion';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Icon} from './Icon';
import {go} from './ui';
import {Listen} from './Listen';
import {asset,playBlob,sfx,stopAll} from './audio';
import {useStore,markDone,addXp} from './store';
import {VoiceTry,type SpokenClip} from './VoiceTry';
import {type Signal,decodeTake,voiceReadout,voiceWave,type TakeLog,previousMonth,takeShelf} from './voiceMeasure';
import {lines,type VoiceLine} from './voiceLessons';
import {todayISO,thaiDate} from './dates';
import {noteEvidence,newPlanId} from './journey';
import {idbGet,editEntry} from './db';
import {deviceKey} from './checkpoints';
import {useMemberKey,useSignedIn,FREE_DAYS} from './membership';
import {LESSON_STOPS} from './path';
import {useSpokenWord,SpokenLine} from './SpokenLine';
import {SoundPractice} from './SoundPractice';
import {soundHistory} from './soundFocus';
import {localDrillVoice} from './drillCache';
import './day.css';
import './voice-lab.css';

function Wave({data,title}:{data:Signal;title:string}){
  return <div className="lab-wave" aria-label={title+' · '+data.talk.toFixed(1)+' วินาที · หยุด '+data.gaps+' ครั้ง'}>
    <div><b>{title}</b><span>{data.talk.toFixed(1)} วิ · หยุด {data.gaps} ครั้ง</span></div>
    <svg viewBox="0 0 480 40" preserveAspectRatio="none" aria-hidden="true">
      <path d={voiceWave(data)} fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round"/>
      {data.gapsAt.map(n=><path key={n} d={'M'+n/data.length*480+' 2v36'} fill="none" stroke="var(--l-red)" strokeWidth="1.6" strokeDasharray="3 2"/>)}
    </svg>
  </div>;
}
function VoicePractice({line,storage,retry,seq}:{line:VoiceLine;storage:string|null;retry?:string;seq:number}){
  const {update}=useStore();
  const [data,model]=useState<Signal>();
  const [reference,hold]=useState<Blob>();
  const [hints,read]=useState(false);
  const [take,record]=useState<{signal:Signal;blob:Blob;words:string;id:string}>();
  const [clip,setClip]=useState<SpokenClip>();
  const [text,write]=useState('');
  const [stt,allow]=useState(false);
  const [hide,mask]=useState(false);
  const [err,warn]=useState('');
  const [busy,lock]=useState(false);
  const [decoding,wait]=useState(false);
  const [history,load]=useState<TakeLog[]>([]);
  const [saving,store]=useState(false);
  const [saved,keep]=useState('');
  const [historyOpen,expand]=useState(false);
  const file=useRef<HTMLInputElement>(null);
  const token=useRef(0);
  const {word,follow}=useSpokenWord(line.src);
  const today=todayISO();
  const comparison=previousMonth(history,line.id,today);
  const demoWords=take?.words||text.trim();
  const info=take?voiceReadout(line.line,demoWords,take.signal,data,!take.words):null;
  const repeat=history.filter(x=>x.topic===line.id);
  useEffect(()=>{
    let alive=true;
    const ac=new AbortController();
    void (async()=>{
      const local=await localDrillVoice(line.src);
      const blob=local??await fetch(asset(line.src),{signal:ac.signal}).then(r=>r.blob());
      if(!blob)return;
      const signal=await decodeTake(blob);
      if(alive){model(signal);hold(blob)}
    })().catch(()=>{});
    if(storage)void idbGet<TakeLog[]>(storage).then(rows=>{if(alive)load(rows??[])}).catch(()=>{if(alive)warn('อ่านรายการในเครื่องไม่ได้')});
    return()=>{alive=false;token.current++;ac.abort();stopAll()};
  },[storage,line.src]);
  const accept=async(blob:Blob,words='')=>{
    const id=++token.current;
    warn('');wait(true);write('');record(undefined);keep('');
    try{
      const signal=await decodeTake(blob);
      if(id===token.current)record({blob,signal,words,id:newPlanId()});
    }catch(e){
      if(id!==token.current)return;
      const reason=(e as Error).message;
      warn(reason==='silent'?'ยังไม่ได้ยินเสียงชัด ลองอัดใหม่ในที่เงียบ':reason==='size'||reason==='duration'?
        'เลือกเสียงสั้นไม่เกิน 45 วินาทีและ 6 MB':'เบราว์เซอร์เปิดเสียงนี้ไม่ได้ ลองใช้ไฟล์ WAV หรือ MP3');
    }finally{if(token.current===id)wait(false)}
  };
  const takeMic=(v?:SpokenClip)=>{
    setClip(v);record(undefined);warn('');keep('');
    if(v)void accept(v.blob,v.webText);
  };
  const remember=async()=>{
    if(!storage||!take||saving)return;
    store(true);
    const changed={id:take.id,day:today,at:Date.now(),blob:take.blob,signal:take.signal,topic:line.id,wpm:info?.wpm};
    try{
      const updated=await editEntry<TakeLog[]>(storage,x=>takeShelf(x??[],changed));
      load(updated);keep('เก็บเสียงวันนี้ไว้แล้ว');
    }catch{warn('พื้นที่เก็บเสียงไม่พอ ลองดาวน์โหลดเก็บไว้แทน')}
    finally{store(false)}
  };
  const remove=async(entry:TakeLog)=>{
    if(!storage||!confirm('ลบเสียงที่เก็บไว้เมื่อ '+thaiDate(entry.day)+' ออกจากเครื่องนี้หรือเปล่า'))return;
    store(true);
    try{
      const updated=await editEntry<TakeLog[]>(storage,x=>(x??[]).filter(v=>v.id!==entry.id));
      load(updated);keep('ลบจากเครื่องแล้ว');
    }catch{warn('ลบเสียงไม่ได้ ลองเปิดหน้าใหม่อีกครั้ง')}
    finally{store(false)}
  };
  const download=(blob:Blob,label:string)=>{
    const a=document.createElement('a'),url=URL.createObjectURL(blob);
    a.download='early-bird-'+label+'.'+(blob.type.includes('wav')?'wav':blob.type.includes('mpeg')?'mp3':blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm');
    a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),15000);
  };
  const listen=(blob:Blob)=>{stopAll();void playBlob(blob).catch(()=>warn('ฟังเสียงนี้ไม่ได้'))};
  const done=()=>{
    if(!take)return;
    const id='voice-'+take.id;
    update(d=>{
      // Open shadowing is a practice event, never a certified speaking score.
      if(!noteEvidence(d,{id,day:today,at:Date.now(),skill:'speak',kind:'voice',topic:'voice:'+line.id,help:'self',ok:true}))return;
      const key='lab:'+line.id;
      if(!d.days[today]?.done.includes(key)){markDone(d,key);addXp(d,5)}
    });
    sfx('ok');keep('บันทึกรอบฝึกแล้ว · เสียงจะอยู่ในเครื่องต่อเมื่อคุณเลือกเก็บ');
  };
  return <>
    <section className="camp-paper day-block lab-sample" aria-label="เสียงต้นแบบ">
      <div className="camp-row"><b className="day-eyebrow">01 · ฟังจังหวะ</b>
        <button className="camp-link" aria-pressed={hide} onClick={()=>mask(!hide)}>{hide?'เปิดประโยค':'ซ่อนประโยค'}</button></div>
      {!hide?<div className="lab-quote" lang="en"><SpokenLine line={line.line} word={word}/></div>:<p>ลองฟังแล้วนึกทีละกลุ่มคำ</p>}
      {data&&<Wave data={data} title="ต้นแบบ"/>}
      {!busy&&<div className="day-listen">
        <Listen line={line.line} src={line.src} onProgress={follow} title="ฟังต้นแบบ"/>
        <Listen line={line.line} src={line.src} onProgress={follow} slow title="ฟังช้า"/>
      </div>}
      {!hide&&!busy&&!decoding&&!take&&<SoundPractice line={line} retry={retry} seq={seq} hints={hints}/>}
      {!hide&&<details className="lab-clues" onToggle={e=>{if(e.currentTarget.open)read(true)}}>
        <summary>คำใบ้สำหรับพูดตาม</summary>
        <div className="lab-notes">
        {line.groups.length>1&&<p lang="en">{line.groups.map((g,i)=><span key={i}>{g}</span>)}</p>}
        <p><b>เน้น</b> {line.stress}</p><p><b>เชื่อม</b> {line.link}</p><p><b>ท้ายคำ</b> {line.ending}</p>
      </div></details>}
    </section>
    <section className="camp-paper day-block lab-mic" aria-label="บันทึกเสียง">
      <div className="camp-row"><b className="day-eyebrow camp-cheer"><Companion pose={take&&!busy?'win':'mic'} size={53}/>02 · ลองพูดตาม</b>
        <button className="camp-link" disabled={busy||decoding} onClick={()=>file.current?.click()}>เปิดไฟล์เสียง</button>
        <input type="file" ref={file} hidden accept="audio/*,.webm,.m4a,.ogg,.wav,.mp3" onChange={e=>{
          const upload=e.target.files?.[0];e.target.value='';
          if(upload){setClip(undefined);stopAll();void accept(upload)}
        }}/>
      </div>
      <label className="lab-opt"><input type="checkbox" checked={stt} disabled={busy} onChange={e=>allow(e.target.checked)}/>
        <span>ถอดคำพูดตอนอัดครั้งถัดไป<small>เบราว์เซอร์อาจส่งเสียงไปประมวลผลภายนอก ปิดไว้เพื่อวิเคราะห์คลื่นเสียงเฉพาะเครื่อง</small></span>
      </label>
      <VoiceTry clip={clip} onClip={takeMic} onBusy={lock} recognize={stt} limit={45}/>
      <small>ไฟล์เสียงที่เปิดจากเครื่องจะวิเคราะห์ในหน้านี้ · ไม่เกิน 45 วิ และ 6 MB</small>
      {decoding&&<p role="status">กำลังวัดช่วงหยุดและระดับเสียง</p>}
      {err&&<p role="alert">{err}</p>}
    </section>
    {take&&info&&<section className="camp-paper day-block lab-results">
      <h2>เทียบจังหวะทีละรอบ</h2>
      <div className="lab-waves">
        {data&&<Wave data={data} title="ต้นแบบ"/>}
        <Wave data={take.signal} title="รอบนี้"/>
        {comparison&&<Wave data={comparison.signal} title={thaiDate(comparison.day,false)}/>}
      </div>
      <small>คลื่นย่อให้กว้างเท่ากัน ตัวเลขวัดตั้งแต่ต้นเสียงถึงท้ายเสียง เส้นประคือช่วงหยุดตั้งแต่ 0.46 วิ</small>
      <div className="day-actions">
        <button className="camp-quiet" onClick={()=>listen(take.blob)}><Icon name="play" size={16} filled/>ฟังรอบนี้</button>
        {comparison&&<button className="camp-quiet" onClick={()=>listen(comparison.blob)}>ฟังรอบก่อน</button>}
        <Listen line={line.line} src={line.src} title="ฟังต้นแบบ"/>
      </div>
      {info.wpm!==undefined&&<p>ความเร็วจากคำที่ได้ยินประมาณ {info.wpm} คำต่อนาที</p>}
      {info.delta!==undefined&&<p>เวลาที่ใช้{Math.abs(info.delta)<5?'ใกล้ต้นแบบ':(info.delta>0?'ยาว':'สั้น')+'กว่าต้นแบบ '+Math.abs(info.delta)+'%'}</p>}
      {take.words?<p lang="en"><b>ได้ยิน</b> {take.words}</p>:<label className="day-input"><span>พิมพ์สิ่งที่คุณพูดเพื่อเทียบคำได้</span>
        <textarea rows={2} lang="en" value={text} onChange={e=>write(e.target.value)} maxLength={320} autoComplete="off" placeholder="I said…"/></label>}
      <div className="day-notes">
        <span>{info.checked?(info.missing.length?'คำที่อาจตกหล่น':'พบคำครบตามต้นแบบ'):'ลองปรับทีละจุด'}</span>
        {!!info.missing.length&&<p lang="en">{info.missing.join(' · ')}</p>}
        <p>{info.tip}</p>
      </div>
      <small>การถอดคำอาจคลาดเคลื่อน ระบบนี้วัดเวลาและเทียบคำ ไม่มีคะแนนสำเนียงหรือคะแนนสอบ</small>
      {!busy&&!decoding&&<SoundPractice key={take.id} line={line} take={take.blob} model={reference}
        retry={seq?retry:undefined} seq={seq} hints={hints} missing={info.missing} gaps={!!data&&take.signal.gaps>data.gaps}/>}
      <button className="camp-action" onClick={done}>บันทึกรอบฝึก</button>
      <div className="day-actions">
        {storage&&<button className="camp-quiet" disabled={saving||history.some(x=>x.id===take.id)} onClick={remember}>{repeat.some(x=>x.day===today)?'แทนเสียงวันนี้':'เก็บเทียบรายเดือน'}</button>}
        <button className="camp-link" onClick={()=>download(take.blob,line.id+'-'+today)}><Icon name="download" size={16}/>ดาวน์โหลด</button>
      </div>
      <small>{storage?'ถ้าเลือกเก็บ จะเก็บ 1 เสียงต่อประโยคต่อวัน สูงสุด 36 ไฟล์ล่าสุด เฉพาะในเครื่อง แยกจากไฟล์สำรองทั่วไป':'รอซิงก์บัญชีเพื่อเก็บเสียงในเครื่อง หรือดาวน์โหลดไฟล์ได้ทันที'}</small>
      <p role="status">{saved}</p>
    </section>}
    {storage&&history.length>0&&<section className="camp-paper day-block lab-shelf">
      <button className="camp-link" onClick={()=>expand(!historyOpen)} aria-expanded={historyOpen}>เสียงที่เก็บในเครื่อง · {history.length}<Icon name="down" size={17}/></button>
      {historyOpen&&history.map(t=><div key={t.id} className="lab-take"><span>{thaiDate(t.day)} · {t.signal.talk.toFixed(1)} วิ</span>
        <p>{lines.find(l=>l.id===t.topic)?.line}</p><div className="day-actions">
          <button className="camp-quiet" onClick={()=>listen(t.blob)}>ฟัง</button>
          <button className="camp-link" onClick={()=>download(t.blob,t.topic+'-'+t.day)}>ดาวน์โหลด</button>
          <button className="camp-link" disabled={saving} onClick={()=>remove(t)}>ลบ</button></div></div>)}
    </section>}
  </>;
}
export default function VoiceLab({initial,point,fromListening}:{initial?:string;point?:string;fromListening?:boolean}){
  const signed=useSignedIn(),member=useMemberKey();
  const {p,syncing}=useStore();
  const history=soundHistory(p);
  const [review,revisit]=useState({topic:point,seq:0});
  const [query,search]=useState('');
  const [topic,select]=useState(initial??'welcome');
  const available=useMemo(()=>signed?lines:lines.filter(x=>!x.course||LESSON_STOPS.some(s=>s.id===x.course&&s.day<=FREE_DAYS)),[signed]);
  const next=available.find(l=>l.id===history.pending);
  const line=available.find(l=>l.id===topic)??available[0];
  const raw=deviceKey(member);
  const key=raw?'userclip:'+raw:null;
  const choices=available.filter(item=>[item.title,item.line,item.id].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const open=(id:string,retryTopic?:string)=>{
    stopAll();search('');select(id);revisit(old=>({topic:retryTopic,seq:old.seq+1}));
  };
  useEffect(()=>{select(initial??'welcome');revisit({topic:point,seq:0});search('')},[initial,point]);
  return <div className="camp-page day-page lab-page">
    <header className="camp-row"><button className="camp-link" onClick={()=>go(fromListening?'/session/voices':'/shift')}><Icon name="left"/>{fromListening?'ฟังลูกค้า':'ฝึกพูด'}</button><a href="#/voice-progress">เสียงจากบทเรียน</a></header>
    <div><b className="day-eyebrow">SPEAKING LAB</b><h1>ห้องฝึกพูด</h1>
      <p>ฟังต้นแบบ อัดเสียง แล้วเลือกฝึกข้อต่อไป</p></div>
    <section className="camp-paper day-block">
      <label className="day-input"><span>เลือกประโยค · {available.length} รายการ</span>
        <input type="search" value={query} placeholder="ค้นหา water หรือหัวข้อภาษาไทย" onChange={e=>search(e.target.value)}/></label>
      <select aria-label="ประโยคฝึก" value={line.id} onChange={e=>open(e.target.value)}>
        {!choices.includes(line)&&<option value={line.id}>{line.title}</option>}
        {choices.map(x=><option key={x.id} value={x.id}>{x.course?x.id+' · ':''}{x.title}</option>)}
      </select>
      {!!query&&<div className="lab-matches">{choices.length?choices.slice(0,4).map(x=>
        <button className="camp-link" key={x.id} onClick={()=>open(x.id)}>{x.line}</button>):<p>ยังไม่พบในประโยคที่เปิดให้ฝึก</p>}</div>}
      {line.course&&<button className="camp-link" onClick={()=>go('/ep/'+line.course)}>กลับด่าน {line.course} <Icon name="next" size={16}/></button>}
      {history.n>0&&<div className="lab-recent">
        <small>แยกเสียงถูกตั้งแต่ครั้งแรกโดยไม่ใช้ตัวช่วย {history.got} / {history.n} ครั้ง · 14 วัน</small>
        {next&&<button className="camp-link" onClick={()=>open(next.id,history.retry)}>ทวนจุดที่เคยฟังซ้ำหรือพลาด · {next.title}</button>}
      </div>}
      {signed===false&&topic!==line.id&&lines.some(l=>l.id===topic&&l.course)&&
        <small role="status">ด่าน {topic} ต้องเข้าสู่ระบบก่อน ตอนนี้กำลังแสดงประโยคตัวอย่าง</small>}
      {signed===false&&<small><a href="#/account">เข้าสู่ระบบ</a> เพื่อฝึกครบทั้ง 246 ด่านหลักและ 60 สถานการณ์</small>}
    </section>
    <VoicePractice key={line.id+'-'+(key??'')} line={line} retry={line.id===topic?review.topic:undefined} seq={review.seq} storage={key}/>
    {syncing&&<small>กำลังซิงก์ผลฝึก</small>}
  </div>;
}
