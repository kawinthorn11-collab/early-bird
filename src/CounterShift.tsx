import {useEffect,useRef,useState} from 'react';
import {Companion} from './Companion';
import {Icon} from './Icon';
import {asset,sfx,speak,stopAll} from './audio';
import {go,scrollStudy} from './ui';
import {addXp,markDone,useStore} from './store';
import {levels,noteEvidence,type Band,type Evidence} from './journey';
import {counterResult,elapsedLabel,type CounterStep,type CounterTake} from './counterStats';
import {clarify,counterHelp,counterSrc,currentStep,details,keyDelay,nextTicket,orderChoices,orderLines,
  recorded,speeds,suggestedLevel,tickets,type Ticket} from './shiftCheck';
import {CounterReport} from './CounterReport';
import {VoiceTry,type SpokenClip} from './VoiceTry';
import {decodeTake,type Signal} from './voiceMeasure';
import {Listen} from './Listen';
import {normalize} from './answerTools';
import {useMemberKey} from './membership';
import './day.css';
import './counter.css';

type Phase=CounterStep|'end';
type Save=(take:CounterTake)=>void;
type Turn={s:Ticket;save:Save;next:()=>void};
const stages={order:'ฟังออร์เดอร์',clarify:'ถามให้ชัด',retell:'เล่าหลังเลิกกะ'};
const soundLabel=(ms?:number)=>ms!==undefined?elapsedLabel(ms):'';
function park(){
  dispatchEvent(new Event('eb-listen'));stopAll();
}
function useTape(){
  const [index,set]=useState(-1),[ready,open]=useState(false),[visible,show]=useState(false);
  const [error,warn]=useState(false),[hint,mark]=useState(false),[plays,count]=useState(0);
  const generation=useRef(0);
  const cancel=()=>{generation.current++;park();set(-1)};
  useEffect(()=>{
    const hide=()=>{if(document.hidden)cancel()};
    document.addEventListener('visibilitychange',hide);
    return ()=>{generation.current++;document.removeEventListener('visibilitychange',hide);park()};
  },[]);
  const read=()=>{
    cancel();mark(true);show(!visible);open(true);
  };
  const play=async(rows:ReturnType<typeof orderLines>,slow=false,end?:()=>void)=>{
    if(index>=0){cancel();return}
    const g=++generation.current;
    warn(false);park();
    for(const [i,row] of rows.entries()){
      set(i);
      let finished=false,unavailable=false,started=false;
      try{
        await speak(row.line,row.voice,{src:row.src,slow,
          onStart:()=>{if(!i&&!started&&g===generation.current){count(n=>n+1);started=true;if(slow)mark(true)}},
          onEnded:()=>{finished=true},onUnavailable:()=>{unavailable=true},
        });
      }catch{unavailable=true}
      if(g!==generation.current)return;
      if(!finished||document.hidden){
        set(-1);
        if(unavailable){warn(true);mark(true);show(true);open(true)}
        return;
      }
    }
    set(-1);open(true);end?.();
  };
  return {index,visible,ready,error,read,play,cancel,plays,help:counterHelp(hint,plays),mark,playing:index!==-1};
}

function Decision({correct,heading,children,next,cta}:{correct:boolean;heading:string;children:React.ReactNode;next:()=>void;cta:string}){
  const panel=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    panel.current?.focus({preventScroll:true});
    panel.current?.scrollIntoView({block:'nearest'});
  },[]);
  return <div className="day-feedback counter-answer" data-mark={correct?'yes':'no'} tabIndex={-1} ref={panel}>
    <strong className="camp-cheer"><Companion pose={correct?'win':'hug'} size={48}/>{heading}</strong>
    {children}
    <div className="day-actions"><button className="camp-action" onClick={next}>{cta}<Icon name="next" size={17}/></button></div>
  </div>;
}
function Order({s,save,next}:Turn){
  const [selected,pick]=useState('');
  const tape=useTape(),lines=orderLines(s),choice=orderChoices(s);
  const correct=selected===s.options[0];
  const answer=(value:string)=>{
    if(selected||!tape.ready||tape.playing)return;
    pick(value);tape.cancel();save({step:'order',ok:value===s.options[0],help:tape.help});
  };
  const current=lines[tape.index];
  return <>
    <h1>จดออร์เดอร์สุดท้ายของโต๊ะ {s.table}</h1>
    <div className="counter-slip">
      <div className="counter-stations" aria-label="โต๊ะที่พูดอยู่" aria-live="polite">
        {[s.table,s.other].filter(Boolean).map(n=><div key={n} data-active={current?.table===n}>
          <Icon name={current?.table===n?'wave':'cutlery'} size={22}/>
          <b>โต๊ะ {n}</b><small>{current?.table===n?'กำลังพูด':n===s.table?'โต๊ะของคุณ':'อีกโต๊ะ'}</small>
        </div>)}
      </div>
      <div className="counter-sequence" aria-hidden="true">{lines.map((row,i)=>
        <span key={i} data-on={tape.index===i} data-done={tape.playing?i<tape.index:tape.ready}>โต๊ะ {row.table}</span>)}</div>
      <div className="day-actions">
        <button data-start-audio className="camp-action" onClick={()=>tape.play(lines)}>
          <Icon name={tape.playing?'wave':'headset'} size={17}/>{tape.playing?'หยุดฟัง':tape.plays?'ฟังอีกรอบ':'ฟังลูกค้า'}</button>
        {!tape.playing&&<button className="camp-link" data-start-audio onClick={()=>tape.play(lines,true)}>ฟังช้า</button>}
        <button className="camp-link" aria-expanded={tape.visible} onClick={tape.read}>{tape.visible?'ปิดบทพูด':'อ่านแทน'}</button>
      </div>
      {tape.error&&<p role="alert">โหลดเสียงไม่สำเร็จ อ่านบทพูดต่อได้เลย</p>}
      {tape.visible&&<ol className="counter-lines">{lines.map(({table,line},i)=>
        <li key={i} data-on={i===tape.index}><b>โต๊ะ {table}</b> <span lang="en">{line}</span></li>)}</ol>}
    </div>
    {!tape.ready?<small>รอฟังให้จบก่อนเลือกคำตอบ ฟังช้า ฟังซ้ำ หรือเปิดบทพูดได้ ผลฝึกจะแยกข้อที่ต้องใช้ตัวช่วยไว้ให้</small>:
      <div className="day-prompt">
        <h2 lang="en">{s.question}</h2>
        {selected?<p lang="en">Your ticket · {selected}</p>:<div className="day-choices">
          {choice.map((x,i)=><button key={x} lang="en" disabled={tape.playing} onClick={()=>answer(x)}><span>{i+1}</span>{x}</button>)}
        </div>}
      </div>}
    {selected&&<Decision correct={correct} heading={correct?'ได้ออร์เดอร์ครบแล้ว':'ลองฟังจุดที่เปลี่ยนอีกที'} next={next} cta="ลูกค้าอยากขอเพิ่ม">
      <p className="day-model" lang="en">{s.options[0]}</p><p>{s.why}</p>
    </Decision>}
  </>;
}

// Audio analysis stays in memory. There is no upload or transcript field in an Evidence record.
function useRecording(story=false){
  const [clip,take]=useState<SpokenClip>(),[signal,levels]=useState<Signal>(),[pending,wait]=useState(false);
  const [bad,warn]=useState(false);
  const generation=useRef(0);
  useEffect(()=>()=>{generation.current++},[]);
  const load=async(c?:SpokenClip)=>{
    const id=++generation.current;take(c);levels(undefined);warn(false);wait(!!c);
    if(!c)return;
    try{
      const sample=await decodeTake(c.blob,story);
      if(generation.current===id){
        if(sample.flat||sample.clipped||sample.quiet||story&&sample.talk<1)warn(true);
        else levels(sample);
      }
    }catch{if(generation.current===id)warn(true)}
    finally{if(generation.current===id)wait(false)}
  };
  return {clip,signal,pending,bad,load};
}
function Ask({s,save,next}:Turn){
  const [voice,mic]=useState(false),[recognize,allow]=useState(false),[takeId,trigger]=useState(0);
  const [text,write]=useState(''),[result,check]=useState<ReturnType<typeof clarify>>(),[busy,lock]=useState(false);
  const [showHint,example]=useState(false),[track,consent]=useState(false);
  const [answerMs,time]=useState<number>();
  const tape=useTape(),rec=useRecording();
  const started=useRef<number>(),first=useRef<number>(),entered=useRef(false),attempts=useRef(0);
  const visible=useRef(true),box=useRef<HTMLTextAreaElement>(null);
  const canRecognize='SpeechRecognition' in window||'webkitSpeechRecognition' in window;
  const played=()=>{started.current=performance.now();if(voice)trigger(v=>v+1)};
  useEffect(()=>{
    const invalidate=()=>{if(document.hidden){visible.current=false;started.current=undefined}};
    document.addEventListener('visibilitychange',invalidate);
    return()=>document.removeEventListener('visibilitychange',invalidate);
  },[]);
  const listen=()=>tape.play([{line:s.follow,src:counterSrc(s,'ask'),table:s.table,voice:s.voice}],false,played);
  const setMode=(v:boolean)=>{
    mic(v);trigger(0);started.current=undefined;if(tape.ready||tape.plays)visible.current=false;
    consent(false);
    void rec.load();allow(false);
  };
  const change=(value:string,single:boolean)=>{
    if(!entered.current&&value.trim()){
      entered.current=true;
      first.current=keyDelay(started.current,performance.now(),single&&/^[a-z]$/i.test(value));
    }
    write(value);
  };
  const record=(c?:SpokenClip)=>{
    void rec.load(c);
    if(!c){attempts.current++;if(rec.clip?.webText===text)write('');return}
    if(c.webText)write(c.webText.slice(0,320));
    else box.current?.focus({preventScroll:true});
  };
  const submit=()=>{
    if(busy||rec.pending||!text.trim()||result||!tape.ready)return;
    tape.cancel();
    const verdict=clarify(text,s);
    const typed=!voice||!recognize||!rec.clip||!rec.clip.webText||normalize(rec.clip.webText)!==normalize(text);
    const help=tape.help;
    // When a transcript was typed or edited, it is writing. Do not attribute
    // a speed or a successful spoken answer to browser transcription mistakes.
    const ms=!track||!visible.current||help!=='first'||verdict==='try'?undefined:
      !voice?first.current:!typed&&attempts.current===1&&takeId===1&&rec.signal?Math.round(rec.signal.onset*1000):undefined;
    check(verdict);time(ms);
    save({step:'clarify',help,ok:verdict!=='try',typed,startMs:ms});
  };
  const locked=busy||tape.playing||rec.pending;
  const exact=result&&normalize(text)===normalize(s.model);
  return <>
    <h1>โต๊ะ {s.table} ขอเพิ่มอีกอย่าง</h1>
    {!result&&<>
      <p>ลูกค้ายังบอกไม่ชัด ลองขอให้พูดซ้ำหรือถามให้รู้ว่าหมายถึงอะไรเป็นภาษาอังกฤษ</p>
      <div className="day-chips" role="group" aria-label="เลือกวิธีตอบ">
        <button disabled={locked} aria-pressed={!voice} onClick={()=>{if(voice)setMode(false)}}>พิมพ์</button>
        <button disabled={locked} aria-pressed={voice} onClick={()=>{if(!voice)setMode(true)}}>พูด</button>
      </div>
      {voice&&<div className="day-block counter-permission">
        <small>เมื่อกดฟัง ไมค์จะเริ่มหลังเสียงลูกค้าจบ อัดได้ 18 วินาที ไฟล์อยู่ในหน้านี้เท่านั้น</small>
        {canRecognize?<label><input type="checkbox" disabled={locked} checked={recognize} onChange={e=>{allow(e.target.checked);if(!e.target.checked)consent(false)}}/>
          <span>ให้เบราว์เซอร์ถอดเสียง อาจส่งเสียงไปประมวลผลภายนอก</span></label>:
          <small>เบราว์เซอร์นี้ถอดเสียงไม่ได้ อัดฟังเองแล้วพิมพ์คำตอบได้</small>}
        {!recognize&&<small>พิมพ์ตามที่พูดเพื่อเช็กคำสำคัญ นับผลเป็นการเขียน</small>}
      </div>}
      <label className="counter-consent"><input type="checkbox" checked={track} disabled={locked||tape.ready||voice&&!recognize}
        onChange={e=>consent(e.target.checked)}/><span>{voice?'เก็บเวลาจากไมค์พร้อมถึงเริ่มมีเสียง เมื่อถอดเสียงได้โดยไม่แก้ข้อความ':'เก็บเวลาจากเสียงจบถึงตัวอักษรอังกฤษตัวแรก'}</span></label>
    </>}
    <div className="day-actions">
      <button className="camp-action" data-start-audio disabled={busy||rec.pending} onClick={result?()=>tape.play([{line:s.follow,src:counterSrc(s,'ask'),table:s.table,voice:s.voice}]):listen}>
        <Icon name="headset" size={18}/>{tape.playing?'หยุดฟัง':result?'ฟังคำขออีกครั้ง':voice?'ฟังแล้วเปิดไมค์':tape.ready?'ฟังอีกครั้ง':'ฟังแล้วพิมพ์ตอบ'}</button>
      {!result&&<button disabled={busy} className="camp-link" aria-expanded={tape.visible} onClick={tape.read}>{tape.visible?'ปิดบทพูด':'อ่านแทน'}</button>}
    </div>
    {tape.error&&<small role="alert">เสียงไม่พร้อม อ่านแล้วลองตอบได้เลย</small>}
    {(tape.visible||result)&&<p className="day-prompt" lang="en">{s.follow}</p>}
    {tape.ready&&!result&&<>
      {voice&&<div ref={el=>{if(el)el.inert=tape.playing}}>
        <VoiceTry showTime autoTake={takeId} limit={18} clip={rec.clip} recognize={recognize} onBusy={lock} onClip={record}/>
        {rec.bad&&<small>ระดับเสียงไม่ชัด เลยเว้นเวลาเริ่มพูดไว้ให้ ลองฟังตัวเองหรืออัดอีกครั้งได้</small>}
      </div>}
      <label className="day-input"><span>{voice?'ตรวจหรือพิมพ์สิ่งที่พูด ถ้าแก้ข้อความจะนับเป็นการเขียน':'ถามกลับเป็นภาษาอังกฤษ'}</span>
        <textarea ref={box} disabled={locked} value={text} rows={2} maxLength={320} autoComplete="off" spellCheck={false}
          onChange={e=>change(e.target.value,(e.nativeEvent as InputEvent).inputType==='insertText')}/></label>
      <div className="day-actions">
        <button type="button" className="camp-action" disabled={!text.trim()||locked} onClick={submit}>ตรวจคำตอบ</button>
        <button className="camp-link" disabled={locked} aria-expanded={showHint} onClick={()=>{example(!showHint);tape.mark(true)}}>{showHint?'ซ่อนคำใบ้':'ขอคำใบ้'}</button>
      </div>
      {showHint&&<p className="day-notes">ลองเริ่มด้วย <span lang="en">“Could you repeat…”</span> หรือ <span lang="en">“Which … do you mean?”</span></p>}
      <small>ตรวจจากคำสำคัญ อาจพลาดสำนวนอื่นได้ ไม่มีการบันทึกคำตอบหรือไฟล์เสียงลงประวัติ</small>
    </>}
    {result&&<Decision correct={result!=='try'} heading={result==='detail'?'ถามตรงจุดแล้ว':result==='again'?'ขอให้พูดซ้ำได้แล้ว':'ยังจับคำขอรายละเอียดไม่ได้'} next={next} cta="เล่าเรื่องหลังเลิกกะ">
      {!exact&&<p lang="en">{text}</p>}
      {answerMs!==undefined&&<small>เริ่ม{voice?'มีเสียง':'พิมพ์'}ใน {soundLabel(answerMs)}</small>}
      <p>{exact?'ประโยคที่คุณใช้ตรงกับตัวอย่าง ลองฟังจังหวะการพูด':result==='again'?'ถ้าลูกค้าพูดซ้ำแล้วยังไม่ชัด ลองเจาะจงอีกนิด':'ลองเทียบกับคำถามนี้'}</p>
      <p lang="en" className="day-model">{s.model}</p>
      <Listen line={s.model} src={counterSrc(s,'model')} title="ฟังแล้วลองพูดตาม"/>
      <p>เมื่อถามให้ชัดแล้ว ลูกค้าบอกว่า</p><p lang="en" className="day-model">{s.reply}</p>
      <Listen line={s.reply} src={counterSrc(s,'reply')} title="ฟังลูกค้าตอบ"/>
    </Decision>}
  </>;
}

function Retell({s,save,next}:Turn){
  const [text,write]=useState(''),[typed,type]=useState(false),[busy,lock]=useState(false),[track,consent]=useState(false);
  const rec=useRecording(true);
  const canFinish=typed?new Set(normalize(text).split(' ').filter(Boolean)).size>=5:!!rec.clip;
  const locked=busy||rec.pending;
  const finish=()=>{
    if(!canFinish||locked)return;
    const signal=!typed&&track&&rec.signal;
    save({step:'retell',help:'self',ok:true,typed,...(signal&&{
      talkMs:Math.min(120000,Math.round(signal.talk*1000)),spanMs:Math.min(120000,Math.round(signal.longest*1000)),
    })});
    next();
  };
  return <>
    <h1>เล่ากะนี้ให้เพื่อนฟัง</h1>
    <p>ลองเล่าเป็นอังกฤษสั้น ๆ สัก 20 วินาที เล่าให้นานขึ้นได้ถ้าอยากลอง</p>
    <ol className="counter-prompts">
      <li>ตอนแรกโต๊ะ {s.table} สั่งอะไร</li><li>เปลี่ยนใจเรื่องไหน</li><li>คุณถามอะไรกลับไป แล้วลูกค้าตอบว่าอะไร</li>
    </ol>
    <details className="counter-cue"><summary>นึกไม่ออก ลองดูคำขึ้นต้น</summary>
      <p lang="en">At first, the guest wanted … Then … I asked … It turned out …</p>
      <p lang="en">{s.options[0]} · {s.reply}</p>
    </details>
    <div className="day-chips" role="group" aria-label="วิธีเล่าเรื่อง">
      <button disabled={locked} aria-pressed={!typed} onClick={()=>type(false)}>อัดเสียง</button>
      <button disabled={locked} aria-pressed={typed} onClick={()=>{park();type(true)}}>เขียนแทน</button>
    </div>
    {typed?<label className="day-input"><span>ลองเขียนด้วยคำของคุณเอง ใช้คำต่างกันอย่างน้อย 5 คำ</span>
      <textarea value={text} rows={4} autoComplete="off" maxLength={1400} onChange={e=>write(e.target.value)}/></label>:
      <>
        <VoiceTry limit={120} showTime clip={rec.clip} onClip={rec.load} onBusy={lock}/>
        {rec.pending&&<small role="status">กำลังวัดช่วงเสียงในเครื่อง</small>}
        {rec.bad&&<small role="status">เสียงไม่ชัดหรือสั้นไป ลองอัดใหม่ใกล้ไมค์ขึ้น หรือจบรอบโดยไม่เก็บเวลา</small>}
        {rec.signal&&<div className="day-notes counter-permission">
          <strong>เล่ายาวที่สุดประมาณ {elapsedLabel(Math.round(rec.signal.longest*1000))}</strong>
          <small>วัดจากระดับเสียง เริ่มช่วงใหม่เมื่อเงียบตั้งแต่ 1.5 วินาที เสียงรอบข้างอาจมีผล</small>
          <label><input type="checkbox" checked={track} onChange={e=>consent(e.target.checked)}/><span>บันทึกเวลาพูดและช่วงยาวที่สุดในผลฝึก โดยไม่เก็บไฟล์เสียง</span></label>
        </div>}
      </>}
    <small>เมื่อกดจบ เว็บจะบันทึกว่าฝึกแล้ว ให้ลองประเมินเนื้อหาด้วยตัวเอง ข้อความและเสียงจะหายเมื่อออกจากหน้านี้</small>
    <div className="day-actions">
      <button className="camp-action" disabled={!canFinish||locked} onClick={finish}>จบกะนี้</button>
      <button className="camp-link" disabled={locked} onClick={next}>ข้ามการเล่าเรื่อง</button>
    </div>
  </>;
}

function Summary({s,again,home}:{s:Ticket;again:()=>void;home:()=>void}){
  const {p}=useStore();
  const order=recorded(p,s,'order'),request=recorded(p,s,'clarify'),story=recorded(p,s,'retell');
  const result=(e?:Evidence)=>!e?'ยังไม่ทำ':e.ok?e.help==='first'?'ทำได้เอง':e.help==='hint'?'ใช้ตัวช่วยแล้วผ่าน':'ฟังซ้ำแล้วผ่าน':'ลองซ้อมอีกครั้ง';
  const next=request?.help!=='first'||!request.ok?'repeat':s.ref;
  return <>
    <section className="camp-paper day-builder">
      <header><div><span className="day-eyebrow">END OF SHIFT · {s.level}</span>
        <h1>จบกะแล้ว พักได้เลย</h1><p>{s.title} · ใช้ผลครั้งแรกของวันนี้</p>
      </div><Companion pose="win" size={105}/></header>
      <dl className="counter-rates">
        <div><dt>ฟังออร์เดอร์ที่เปลี่ยน</dt><dd>{result(order)}</dd></div>
        <div><dt>ขอรายละเอียด{request?.typed?'ด้วยการเขียน':'ด้วยการพูด'}</dt><dd>{result(request)}</dd></div>
        {request?.startMs!==undefined&&<div><dt>{request.typed?'เริ่มพิมพ์หลังเสียงจบ':'เริ่มมีเสียงหลังไมค์พร้อม'}</dt><dd>{soundLabel(request.startMs)}</dd></div>}
        {story&&<div><dt>{story.typed?'เขียนเล่าเรื่อง':'พูดเล่าเรื่อง'}</dt><dd>{story.spanMs?'ช่วงยาวสุด '+elapsedLabel(story.spanMs):'ฝึกแล้ว'}</dd></div>}
      </dl>
      <div className="day-actions">
        <button className="camp-action" onClick={again}>ต่ออีกโต๊ะ <Icon name="next" size={16}/></button>
        <button className="camp-link" onClick={home}>เลือกระดับใหม่</button>
      </div>
      <div className="day-actions">
        <button className="camp-quiet" onClick={()=>go('/shift-loop/'+next)}>ซ้อม{next==='repeat'?'ขอให้พูดซ้ำ':'บทสนทนาในร้าน'}</button>
        <button className="camp-link" onClick={()=>go('/session')}>จัดแผนวันนี้</button>
      </div>
    </section>
    <CounterReport p={p} link={false}/>
  </>;
}

function Shift(){
  const {p,update}=useStore();
  const [band,choose]=useState<Band>(()=>suggestedLevel(p));
  const [scene,open]=useState<Ticket>();
  const [phase,move]=useState<Phase>('order');
  const current=nextTicket(p,band);
  const heading=useRef<HTMLDivElement>(null);
  const run=(ticket:Ticket)=>{
    park();open(ticket);move(currentStep(p,ticket));
  };
  useEffect(()=>{
    scrollStudy();heading.current?.focus({preventScroll:true});
    return stopAll;
  },[scene,phase]);
  const save:Save=take=>{
    if(!scene)return;
    const record=counterResult(scene,take);
    update(d=>{
      if(!noteEvidence(d,record))return;
      markDone(d,record.id);addXp(d,record.help==='self'||!record.ok?2:5);
    });
    if(take.ok)sfx('ok');
  };
  const home=()=>open(undefined);
  return <div className="camp-page day-page counter-page">
    <header className="camp-row" ref={heading} tabIndex={-1}>
      <button className="camp-link" onClick={()=>scene&&phase!=='end'?home():go('/skills')}>
        <Icon name="left" size={18}/>{scene&&phase!=='end'?'พักกะนี้':'ผลฝึกของฉัน'}</button>
      <span className="day-eyebrow">DENALI · {scene?scene.level:'SERVICE'}</span>
    </header>
    {!scene?<section className="camp-paper day-builder counter-hero">
      <div className="counter-pic">
        <img width="1150" height="338" src={asset('journey/scenes/menu.webp')} alt="ร้านอาหารที่เดนาลี"/>
        <Companion pose="server" size={117}/>
      </div>
      <div><span className="day-eyebrow">{tickets.length} สถานการณ์ · ประมาณ 3 นาที</span>
        <h1>กะฝึกงานที่ Denali</h1><p>ฟังลูกค้าเปลี่ยนออร์เดอร์ ถามกลับให้ชัด แล้วลองเล่าให้เพื่อนฟัง</p></div>
      <div className="counter-levels" role="group" aria-label="เลือกระดับของกะ">
        {levels.map(l=><button key={l} aria-pressed={l===band} onClick={()=>choose(l)}><strong>{l}</strong>{speeds[l]}</button>)}
      </div>
      <div className="counter-next">
        <strong>{current.title}</strong><p>{details[band]}</p>
        <button className="camp-action" onClick={()=>run(current)}><Icon name="play" size={16} filled/>
          {currentStep(p,current)==='clarify'?'ถามลูกค้าต่อ':'เริ่มกะนี้'} · โต๊ะ {current.table}</button>
      </div>
      <small>ระดับใช้เลือกความยากของแบบฝึก นับผลครั้งแรกต่อสถานการณ์ต่อวัน ไม่มีเวลาบังคับ จะพิมพ์แทนพูดก็ได้</small>
    </section>:phase==='end'?<Summary s={scene} home={home} again={()=>run(nextTicket(p,band,scene.id))}/>:
      <section className="camp-paper day-round counter-turn" key={scene.id+phase}>
        <div className="day-track"><span>ช่วงที่ {Object.keys(stages).indexOf(phase)+1} จาก 3 · {stages[phase]}</span>
          <progress max={3} value={Object.keys(stages).indexOf(phase)+1} aria-label="ช่วงฝึก"/></div>
        {recorded(p,scene,phase)&&<small>บันทึกผลครั้งแรกของวันนี้แล้ว ลองซ้ำได้โดยไม่เปลี่ยนผลเดิม</small>}
        {phase==='order'?<Order s={scene} save={save} next={()=>move('clarify')}/>:
          phase==='clarify'?<Ask s={scene} save={save} next={()=>move('retell')}/>:
          <Retell s={scene} save={save} next={()=>move('end')}/>}
      </section>}
  </div>;
}

export default function CounterShift(){
  const member=useMemberKey();
  return member?<Shift key={member}/>:<p role="status">กำลังจัดโต๊ะ…</p>;
}
