import {useEffect,useMemo,useRef,useState} from 'react';
import {Icon} from './Icon';
import {Listen} from './Listen';
import {HAS_SERVER,TUTOR_API,sfx,stopAll} from './audio';
import {useStore} from './store';
import {idToken,useSignedIn} from './membership';
import {useOnline} from './connection';
import {VoiceCompare} from './VoiceCompare';
import {type SoundCard,markSound,soundCards,soundLabels,soundTopic,sampleOf,soundPrompt,safePromptLine} from './soundFocus';
import type {VoiceLine} from './voiceLessons';
import './sound-practice.css';

function MorePractice({card}:{card:SoundCard}){
  const signed=useSignedIn();
  const online=useOnline();
  const [line,store]=useState('');
  const [notice,tell]=useState('');
  const [waiting,wait]=useState(false);
  const current=useRef<AbortController>();
  useEffect(()=>()=>{current.current?.abort();current.current=undefined},[]);
  const ask=async()=>{
    if(waiting||!online||(!signed&&!HAS_SERVER)||!TUTOR_API)return;
    const task=new AbortController();
    current.current=task;
    wait(true);tell('');
    const timeout=setTimeout(()=>task.abort(),20000);
    try{
      const token=HAS_SERVER?null:await idToken();
      if(!HAS_SERVER&&!token)throw Error('sign-in');
      const reply=await fetch(TUTOR_API,{
        method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
        body:JSON.stringify({task:'fast',mode:'english',messages:[{role:'user',content:soundPrompt(card)}]}),
        signal:task.signal,
      });
      if(reply.status===429)throw Error('quota');
      if(!reply.ok)throw Error('offline');
      const sentence=safePromptLine(await reply.text(),card);
      if(!sentence)throw Error('format');
      if(current.current===task&&!task.signal.aborted)store(sentence);
    }catch(e){
      if(current.current===task)tell((e as Error).message==='quota'?'โควตาวันนี้เต็มแล้ว ฝึกกับประโยคต้นแบบต่อได้':
        'ยังสร้างตัวอย่างที่ตรงคำไม่ได้ ลองใช้ประโยคต้นแบบต่อได้เลย');
    }finally{
      clearTimeout(timeout);
      if(current.current===task){current.current=undefined;wait(false)}
    }
  };
  if(!TUTOR_API)return null;
  return <div className="ear-more">
    {line?<><small>ตัวอย่างจาก Mr.Pete · ลองพูดตาม</small>
      <p lang="en" role="status">{line}</p>
      <Listen line={line} title="ฟังตัวอย่างใหม่"/></>:
      !online?<small>เปิดอินเทอร์เน็ตเมื่อต้องการตัวอย่างใหม่จาก Mr.Pete</small>:
      !signed&&!HAS_SERVER?<a href="#/account">เข้าสู่ระบบเพื่อขอประโยคใหม่จาก Mr.Pete</a>:
      <><button className="camp-link" disabled={waiting} onClick={ask}>
        <Icon name="speech" size={17}/>{waiting?'กำลังแต่งประโยค…':'ให้ Mr.Pete แต่งประโยคใหม่'}</button>
        <small>ส่งเฉพาะ “{card.target}” และหัวข้อฝึก · ใช้โควตา AI 1 ครั้ง</small>
        {notice&&<p role="status">{notice}</p>}</>}
  </div>;
}

function Beats({count,accent}:{count:number;accent:number}){
  return <span className="ear-beats" aria-hidden="true">
    {Array.from({length:count},(_,i)=><i key={i} data-accent={i+1===accent}/>)}
  </span>;
}

function EarQuiz({line,card,next,hints}:{line:VoiceLine;card:SoundCard;next?:()=>void;hints:boolean}){
  const {update}=useStore();
  const starts=useRef(0),help=useRef(hints);
  const [ready,unlock]=useState(false);
  const [failed,warn]=useState(false);
  const [answer,choose]=useState('');
  const [preview,reveal]=useState(false);
  const done=!!answer||preview;
  const play=(slow:boolean)=>{starts.current++;if(slow)help.current=true;warn(false)};
  const chooseOnce=(value:string)=>{
    if(done||!ready)return;
    const n=starts.current,used=help.current||hints;
    const at=Date.now();
    choose(value);stopAll();
    update(p=>{markSound(p,card,value,n,used,at)});
    sfx(value===card.correct?'ok':'tap');
  };
  const right=answer===card.correct;
  const words=card.feature!=='stress';
  return <>
    <div className="ear-prompt">
      <b lang="en">{card.target}</b>
      <div className="day-listen">
        <Listen line={card.target} src={line.src} range={card.audio} title="ฟังช่วงนี้"
          onListen={()=>play(false)} onEnded={()=>unlock(true)} onUnavailable={()=>warn(true)}/>
        <Listen line={card.target} src={line.src} range={card.audio} slow title="ช้าลง"
          onListen={()=>play(true)} onEnded={()=>unlock(true)} onUnavailable={()=>warn(true)}/>
      </div>
    </div>
    <div className="ear-question">
      <b>{card.prompt}</b>
      {!ready&&!done&&<small>ฟังช่วงนี้ให้จบก่อนเลือกคำตอบ</small>}
      {ready&&!done&&words&&<small>แตะฟังทั้งสองคำ แล้วเลือกคำตอบ</small>}
      <div className={'ear-options'+(words?'':' stress')}>
        {card.choices.map(value=><div key={value}>
          <button type="button" className="camp-quiet" disabled={done||!ready}
            aria-label={words?'เลือก '+value:'พยางค์ที่ '+value}
            data-mark={!done?undefined:value===card.correct?'yes':value===answer?'no':undefined}
            onClick={()=>chooseOnce(value)}>
            {words?<span lang="en">{value}</span>:<><Beats count={card.choices.length} accent={Number(value)}/><span>พยางค์ที่ {value}</span></>}
            {done&&value===card.correct&&<span aria-hidden="true">✓</span>}
            {value===answer&&!right&&<span aria-hidden="true">×</span>}
          </button>
          {words&&<Listen line={value} src={sampleOf(value)} title={'ฟัง '+value}/>}
        </div>)}
      </div>
      {failed&&!ready&&!done&&<button className="camp-link" onClick={()=>reveal(true)}>อ่านคำแนะนำโดยไม่บันทึกผล</button>}
    </div>
    {done&&<>
      <div className="day-feedback" data-mark={right?'yes':preview?undefined:'no'} role="status">
        <strong>{preview?'ลองฝึกตามนี้':right?'ถูกแล้ว':'ลองฟังอีกครั้ง'} · {card.readout}</strong>
        <p>{card.tip}</p>
        {words&&<small>ฟังแบบอเมริกัน เสียงในประโยคอาจเบาหรือกลืนกับคำถัดไป</small>}
      </div>
      <div className="day-actions">
        {next&&<button className="camp-quiet" onClick={next}>ฝึกอีกจุด <Icon name="next" size={16}/></button>}
        <Listen line={line.line} src={line.src} title="ฟังทั้งประโยค"/>
      </div>
      <MorePractice card={card}/>
    </>}
  </>;
}

type Props={line:VoiceLine;missing?:string[];gaps?:boolean;take?:Blob;model?:Blob;retry?:string;seq?:number;hints:boolean};
export function SoundPractice({line,missing=[],gaps=false,take,model,retry,hints,seq}:Props){
  // Re-rank the public cards only. Text and decoded audio stay out of saved results.
  const tokens=missing.join(' ');
  const cards=useMemo(()=>soundCards(line,tokens.split(' '),gaps),[line,tokens,gaps]);
  const [opened,toggle]=useState(false);
  const [pick,select]=useState('');
  const fromHistory=cards.find(c=>soundTopic(c)===retry);
  const active=cards.find(c=>c.id===pick)??fromHistory??cards[0];
  const focus=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(retry!=='ear'&&!fromHistory)return;
    toggle(true);select(fromHistory?.id??'');
    focus.current?.scrollIntoView({block:'start'});
  },[retry,fromHistory?.id,seq]);
  useEffect(()=>()=>stopAll(),[]);
  const change=(id:string)=>{
    stopAll();select(id);
    if(focus.current&&focus.current.getBoundingClientRect().top<0)focus.current.scrollIntoView({block:'start'});
  };
  if(!active)return null;
  const groups=Array.from(new Set(cards.map(c=>c.feature)));
  const others=cards.filter(c=>c.feature===active.feature);
  const next=cards[(cards.indexOf(active)+1)%cards.length];
  return <div className="ear-practice" ref={focus}>
    <button className="ear-open" type="button" aria-expanded={opened}
      onClick={()=>{stopAll();toggle(!opened)}}>
      <Icon name="headset" size={22}/>
      <span><b>ฟังแยกเสียง · 30 วิ</b>
        <small>{take?'เทียบทีละช่วงกับเสียงฉัน':groups.map(f=>soundLabels[f]).join(' · ')}</small></span>
      <Icon name="down" size={18}/>
    </button>
    {opened&&<div className="ear-body">
      {groups.length>1&&<div className="day-chips ear-tabs" role="group" aria-label="จุดที่อยากฝึก">
        {groups.map(f=><button key={f} type="button" aria-pressed={active.feature===f}
          onClick={()=>change(cards.find(c=>c.feature===f)!.id)}>{soundLabels[f]}</button>)}
      </div>}
      {others.length>1&&<label className="ear-pick">เลือกคำ
        <select lang="en" aria-label="เลือกคำที่อยากฟัง" value={active.id} onChange={e=>change(e.target.value)}>
          {others.map(c=><option key={c.id} value={c.id}>{c.target}{others.some(s=>s.id!==c.id&&s.target===c.target)?' · คำที่ '+(c.first+1):''}</option>)}
        </select>
      </label>}
      <EarQuiz key={active.id+'-'+seq} hints={hints} line={line} card={active} next={cards.length>1?()=>change(next.id):undefined}/>
      {take&&<VoiceCompare take={take} model={model} card={active}/>}
      <small>เก็บผลคำตอบแรกของแต่ละจุดวันละครั้ง ฟังซ้ำได้ตลอด</small>
    </div>}
  </div>;
}
