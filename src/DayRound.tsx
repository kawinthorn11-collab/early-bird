import {guestVoices,guestLabels,guestClip} from './guestPractice';
import {Companion} from './Companion';
import {useEffect,useRef,useState} from 'react';
import {useStore} from './store';
import {activeRun,skills,evidenceId,type Evidence,type StudyPlan} from './journey';
import {type Activity,submitStep,evaluateAnswer} from './dayActivity';
import {shiftAudio} from './shiftAudio';
import {clozeSentence,exampleKey,saveWord} from './reading';
import {Icon} from './Icon';
import {Listen} from './Listen';
import {VoiceTry,type SpokenClip} from './VoiceTry';
import {sfx,stopAll} from './audio';
import {scrollStudy} from './ui';

const helps={first:'ครั้งแรก',hint:'ใช้ตัวช่วย',replay:'ฟังซ้ำ',self:'ฝึกด้วยตัวเอง',skip:'ผ่านไว้ก่อน'};
export function DayRound({plan,card,result,next,startAudio}:{plan:StudyPlan;card?:Activity;result?:Evidence;next:()=>void;startAudio:boolean}){
  const {p,update}=useStore();
  const [chosen,pick]=useState('');
  const [answer,write]=useState('');
  const [reveal,show]=useState(false);
  const [listened,heard]=useState(plan.played??0);
  const [complete,finish]=useState(false);
  const [error,warn]=useState(false);
  const [hint,tell]=useState(false);
  const [slow,slowed]=useState(false);
  const [clip,record]=useState<SpokenClip>();
  const [busy,lock]=useState(false);
  const [type,switchToType]=useState(false);
  const [missing,miss]=useState<string[]>([]);
  const sent=useRef(false);
  const markAid=(audio:boolean,assisted:boolean)=>{
    if(audio)heard(n=>n+1);
    update(d=>{
      const run=activeRun(d,plan);
      if(!run||run.id!==plan.id||run.cursor!==plan.cursor||sent.current||result)return;
      if(audio)run.played=(run.played??0)+1;
      if(assisted)run.assisted=true;
      run.at=Date.now();
    });
  };
  const feedback=useRef<HTMLDivElement>(null);
  const {skill,guest}=plan.tasks[plan.cursor];
  const assessment=plan.mode==='check';
  const speaking=skill==='speak'&&!type;
  const output=skill==='write'||skill==='speak';
  const listening=skill==='listen'&&!!card?.src;
  const open=!listening||complete||reveal||!!result;
  const saved=card?.example&&p.bookWords?.[exampleKey(card.example)];
  const phrase=guest&&result&&card?.example?clozeSentence(card.passage,card.example.word):null;
  const n=plan.cursor+1;
  useEffect(()=>{scrollStudy();return ()=>stopAll()},[]);
  useEffect(()=>{
    if(!result||!feedback.current)return;
    const el=feedback.current;
    el.focus({preventScroll:true});
    if(el.getBoundingClientRect().bottom>innerHeight-65)el.scrollIntoView({block:'center'});
  },[result?.id]);
  const send=(value:string,skip=false)=>{
    if(busy||result||sent.current||(!card&&!skip))return;
    sent.current=true;stopAll();
    const attempt=card?evaluateAnswer(card,value):{ok:false,missing:[]};
    // Open practice accepts alternate expressions. Only structured tasks have a measurable target.
    const self=output&&(!card?.required||skill==='speak'&&(type||!clip?.webText));
    const help=skip?'skip':self?'self':hint||plan.assisted||slow||reveal||error?'hint':listened>1?'replay':'first';
    const ok=!skip&&(self||attempt.ok);
    if(!skip){miss(self?[]:attempt.missing);pick(value);if(ok)sfx('ok')}
    update(d=>{submitStep(d,plan,ok,help,card?.band,Date.now(),skill==='speak'&&type,complete)});
  };
  const proceed=<button className="camp-action" data-start-audio onClick={next}>{n===plan.tasks.length?'ดูผลรอบนี้':'ต่อไป'} <Icon name="arrow" size={17}/></button>;
  if(!card)return <div className="camp-paper day-block">
    <h2>รายการนี้เปลี่ยนไปแล้ว</h2><p>ข้ามได้เลย ผลข้ออื่นยังอยู่</p>
    {result?proceed:<button className="camp-quiet" onClick={()=>send('',true)}>ข้ามข้อนี้</button>}</div>;
  const feedbackLabel=result?.help==='skip'?'ไว้ลองอีกที':result?.help==='self'?'ลองเทียบกับตัวอย่าง':result?.ok?(card.required?'พบคำสำคัญครบ':'ได้ใจความแล้ว'):'ลองดูจุดนี้';
  return <article className="camp-paper day-round" key={evidenceId(plan)}>
    <div className="camp-row">
      <b className="day-eyebrow camp-cheer"><Companion pose={skill==='speak'?'mic':listening?'listen':'read'} size={39}/>{card.label}</b>
      <span className="day-skill">{skills[skill]}{assessment&&card.band?' · '+card.band:''}</span>
    </div>
    <div className="day-prompt">
      {guest&&<span className="guest-style"><Icon name="wave" size={16}/>เสียง{guestLabels[guest]}</span>}
      {listening&&!reveal&&!result?<h1>ฟังแล้วจับใจความ</h1>:card.passage&&<p className="day-line" lang="en">
        {phrase?<>{phrase.before}<mark>{phrase.match}</mark>{phrase.after}</>:card.passage}</p>}
      {card.src&&!busy&&<div className="day-listen">
        <Listen line={card.passage} src={card.src} recordingOnly={!!guest} title={listened?'ฟังอีกครั้ง':'ฟังประโยค'}
          onListen={()=>markAid(true,false)} onEnded={()=>finish(true)} onUnavailable={()=>warn(true)}
          playOnOpen={startAudio&&listening&&!result}/>
        {!assessment&&<Listen line={card.passage} src={card.src} recordingOnly={!!guest} title="ฟังช้า" slow onListen={()=>{markAid(true,true);slowed(true)}} onEnded={()=>finish(true)} onUnavailable={()=>warn(true)}/>}
        {listening&&!reveal&&!result&&<button className="camp-link" onClick={()=>{markAid(false,true);show(true)}}>{error?'อ่านแทน':'เปิดบทพูด'}</button>}
      </div>}
      {!open&&<p className="day-fine" aria-live="polite">ฟังให้จบ ตัวเลือกจะปรากฏตรงนี้</p>}
    </div>
    {open&&<>
      <h2 lang="en">{card.prompt}</h2>
      {card.choices?<div className="day-choices">
        {card.choices.map((c,i)=><button key={c} disabled={!!result} lang="en" data-mark={result?(c===card.answer?'yes':chosen===c?'no':'other'):undefined} onClick={()=>send(c)}>
          <span>{result&&c===card.answer?<Icon name="check" size={17}/>:result&&chosen===c?<Icon name="close" size={17}/>:String.fromCharCode(i+65)}</span>{c}
        </button>)}
      </div>:!result?<div className="day-block">
        {speaking?<VoiceTry clip={clip} onClip={record} onBusy={lock} recognize={assessment}/>:
          <label className="day-input"><span>{output?'เขียนคำตอบสั้น ๆ ด้วยภาษาของคุณ':'เติมคำหรือวลีที่หายไป'}</span>
            <textarea value={answer} onChange={e=>write(e.target.value)} maxLength={550} autoCapitalize="off" autoComplete="off" spellCheck={false} rows={output?3:2} lang="en" placeholder="In English…"/></label>}
        <div className="day-actions">
          <button className="camp-action" disabled={busy||(speaking?!clip:!answer.trim())}
            onClick={()=>send(speaking?clip?.webText??'':answer)}>{output&&!assessment?'ดูตัวอย่าง':'ตรวจคำตอบ'}</button>
          {skill==='speak'&&!busy&&<button className="camp-link" onClick={()=>{switchToType(!type);record(undefined)}}>{type?'ใช้ไมค์':'พิมพ์แทน'}</button>}
        </div>
        {card.required&&<small>อย่างน้อย {card.minWords} คำ · ตรวจคำสำคัญที่สื่อสารได้</small>}
        {assessment&&skill==='speak'&&<small>{type?'พิมพ์แทนได้ ข้อนี้จะแยกจากผลพูดด้วยตัวเอง':'ใช้คำที่เบราว์เซอร์ได้ยินเพื่อตรวจใจความ หากไม่ได้ข้อความจะให้เทียบเอง'}</small>}
      </div>:null}
    </>}
    {hint&&!result&&<aside className="day-notes"><p>{card.cue}</p></aside>}
    {!result&&!busy&&<div className="camp-row day-extra">
      {open&&!hint&&card.cue&&<button className="camp-link" onClick={()=>{markAid(false,true);tell(true)}}>ขอคำใบ้</button>}
      <button className="camp-link" onClick={()=>send('',true)}>ข้ามข้อนี้</button>
    </div>}
    {result&&<div ref={feedback} tabIndex={-1} className="day-feedback" data-mark={result.ok?'yes':'no'}>
      <div className="camp-row"><strong className="camp-cheer"><Companion pose={result.help==='skip'||!result.ok?'hug':result.help==='self'?'read':'win'} size={49}/>{feedbackLabel}</strong><small>{helps[result.help]}</small></div>
      {!card.choices&&<>
        {chosen&&<p lang="en"><small>{speaking?'ได้ยิน':'คุณตอบ'} · </small>{chosen}</p>}
        <p lang="en" className="day-model">{card.answer}</p>
        {card.model&&<Listen line={card.answer} src={card.model} title="ฟังตัวอย่าง"/>}
      </>}
      {!!missing.length&&<p>ลองเติมใจความเรื่อง {missing.join(' · ')}</p>}
      <p>{card.tip}</p>
      {guest&&result.help!=='skip'&&<div className="guest-again">
        <b>ประโยคเดิม ลองฟังอีกเสียง</b>
        <div className="day-listen">{guestVoices.filter(key=>key!==guest).map(key=><Listen key={key}
          recordingOnly src={guestClip(card.task.ref,key)} title={guestLabels[key]} line={card.passage}/>)}</div>
        <small>ฟังเทียบกี่ครั้งก็ได้ ผลครั้งแรกยังอยู่</small>
        {card.example&&card.reply&&<details className="guest-explain">
          <summary>จำวลี <b lang="en">{card.example.word}</b> แล้วลองตอบ</summary>
          <p lang="en">{card.example.meaning}</p>
          <Listen line={card.example.meaning} src={shiftAudio(card.task.ref,'meaning')} title="ฟังความหมาย" recordingOnly/>
          <details>
            <summary>ลองพูดเองก่อน แล้วเปิดดูตัวอย่าง</summary>
            <p lang="en">{card.reply}</p>
            <Listen line={card.reply} src={shiftAudio(card.task.ref,'answer')} title="ฟังตัวอย่างตอบ" recordingOnly/>
          </details>
        </details>}
      </div>}
      <div className="day-actions">
        {proceed}
        {card.example&&(!guest||result.help!=='skip')&&<button className="camp-link" disabled={!!saved&&'word' in saved} onClick={()=>update(d=>saveWord(d,card.example!))}>
          <Icon name="save" size={17}/>{saved&&'word' in saved?'เก็บแล้ว':guest?'เก็บ '+card.example.word:'เก็บวลี'}</button>}
      </div>
    </div>}
  </article>;
}
