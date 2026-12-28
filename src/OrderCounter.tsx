import { useEffect, useRef, useState } from 'react';
import { asset, playBlob, sfx, speak, stopAll } from './audio';
import { avatarSrc, companionName } from './avatars';
import { todayISO } from './dates';
import {
  checkTray, dinerKey, dinerXp, dishes, findOrder, finishService, groupSize,
  levels, menu, nextTable, phraseFor, table, type Dish, type Service, type Ticket,
} from './diner';
import { Icon } from './Icon';
import { Listen } from './Listen';
import { exampleKey, saveWord } from './reading';
import { shiftAudio } from './shiftAudio';
import { hasVoice, useRecorder } from './speech';
import { useStore } from './store';
import { celebrate, go, scrollStudy } from './ui';
import './diner.css';

type Result = {order:Ticket; errors:number; read:boolean};
type Round = {level:Service; offset:number; queue:Ticket[]; review:boolean};

function hush() {
  dispatchEvent(new Event('eb-listen'));
  stopAll();
}

function Food({item}:{item:Dish}) {
  return <i className="diner-food" data-dish={item} aria-hidden="true"
    style={{backgroundImage:'url('+asset('camp/diner-menu.webp')+')'}}/>;
}

function Said({order}:{order:Ticket}) {
  const [start,end] = order.line.split(order.focus);
  return <span lang="en">{start}<mark>{order.focus}</mark>{end}</span>;
}

// This is a private listen-back, with browser speech recognition turned off.
// The recording only lives for this guest. It never enters the learning log.
function Echo({busy, change}:{busy:boolean; change:(b:boolean)=>void}) {
  const recorder=useRecorder(false);
  const [audio,keep]=useState<Blob>();
  const [warning,warn]=useState('');
  const lock=useRef(false);
  const [waiting,setWaiting]=useState(false);
  const toggle=async()=>{
    if(lock.current) return;
    lock.current=true;
    setWaiting(true);
    warn('');
    try {
      if (!recorder.rec) {
        hush();
        change(true);
        const started=await recorder.start();
        if (!started) change(false);
        return;
      }
      const clip=await recorder.stop();
      if (hasVoice(clip)) keep(clip.blob);
      else { keep(undefined); warn('ยังไม่ได้ยินเสียง ลองพูดใกล้ไมค์อีกครั้งได้'); }
      change(false);
    } catch { change(false); warn('อัดเสียงไม่ได้ ลองพูดตามเองได้เลย'); }
    finally { lock.current=false; setWaiting(false); }
  };
  useEffect(()=>{
    if (!recorder.rec) return;
    const hide=()=>{ if(document.hidden) void toggle(); };
    const timer=setTimeout(()=>void toggle(),20000);
    document.addEventListener('visibilitychange',hide);
    return ()=>{clearTimeout(timer); document.removeEventListener('visibilitychange',hide);};
  },[recorder.rec]);
  return <>
    <div className="diner-actions">
      <button type="button" className="camp-quiet" disabled={waiting} onClick={()=>void toggle()} aria-pressed={recorder.rec}>
        <Icon name="speak" size={18}/>{recorder.rec?'หยุดอัด':audio?'อัดอีกครั้ง':'ลองอัดเสียง'}
      </button>
      {audio && !busy && <button type="button" className="camp-link" onClick={()=>{hush(); void playBlob(audio);}}>
        <Icon name="play" size={16}/>ฟังเสียงฉัน</button>}
      {recorder.rec && <meter aria-label="ระดับเสียงไมค์" min={-70} max={0} value={Math.max(-70,recorder.db)}/>}
    </div>
    <small>{recorder.rec?'พูดทวนได้เลย · หยุดอัตโนมัติใน 20 วินาที':'อัดหรือพูดตามเองก็ได้ เสียงอยู่ในเครื่องจนออกจากข้อนี้'}</small>
    {(recorder.err || warning) && <small role="status">{warning || 'ยังเปิดไมค์ไม่ได้ ลองพูดตามเองได้เลย'}</small>}
  </>;
}

function Readback({order, busy, change, advance, last}:{
  order:Ticket; busy:boolean; change:(b:boolean)=>void; advance:()=>void; last:boolean;
}) {
  const {p,update}=useStore();
  const entry=phraseFor(order);
  const card=p.bookWords?.[exampleKey(entry)];
  const saved=card && 'word' in card;
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    heading.current?.focus({preventScroll:true});
    if (matchMedia('(max-width: 750px)').matches) {
      heading.current?.closest('section')?.scrollIntoView({block:'start',behavior:'instant'});
    }
  },[]);
  return <section className="diner-ticket camp-paper">
    <header>
      <div className="diner-good"><Icon name="check" size={17}/>จัดถาดถูกแล้ว</div>
      <div className="diner-delivery" aria-hidden="true">
        {order.tray.map((item,i)=><Food key={i} item={item}/>)}
      </div>
    </header>
    <h2 tabIndex={-1} ref={heading}>ลองทวนออเดอร์ให้ลูกค้าฟัง</h2>
    <blockquote lang="en">{order.answer}</blockquote>
    <div className="diner-actions">
      <fieldset disabled={busy}>
        <Listen line={order.answer} src={shiftAudio(order.id,'answer')} title="ฟังตัวอย่าง"/>
        <Listen line={order.answer} src={shiftAudio(order.id,'answer')} slow title="ฟังช้า"/>
      </fieldset>
    </div>
    <Echo busy={busy} change={change}/>
    <div className="diner-note">
      <strong lang="en">{order.focus}</strong>
      <p lang="en">{order.meaning}</p>
      <div className="diner-actions">
        <fieldset disabled={busy}>
          <Listen line={order.meaning} src={shiftAudio(order.id,'meaning')} title="ฟังความหมาย"/>
        </fieldset>
        <button className="camp-link" type="button" disabled={!!saved} onClick={()=>update(pp=>saveWord(pp,entry))}>
          <Icon name={saved?'check':'save'} size={16}/>{saved?'เก็บแล้ว':'เก็บวลี'}
        </button>
      </div>
    </div>
    <button type="button" className="camp-action" disabled={busy} onClick={advance}>
      {last?'สรุปรอบนี้':'ลูกค้าคนถัดไป'}<Icon name="arrow" size={17}/>
    </button>
  </section>;
}

function OrderBoard({order, index, total, advance}:{
  order:Ticket; index:number; total:number; advance:(result:Result)=>void;
}) {
  const [tray,put]=useState<Dish[]>([]);
  const [mistakes,count]=useState(0);
  const [tip,hint]=useState('');
  const [read,usedText]=useState(false);
  const [show,showText]=useState(false);
  const [heard,unlock]=useState(false);
  const [playing,spin]=useState(false);
  const [served,serve]=useState(false);
  const [busy,recording]=useState(false);
  const [failed,fail]=useState(false);
  const full=tray.length===order.tray.length;
  const canChoose=heard || read;
  const retry=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if (tip) { retry.current?.focus({preventScroll:true}); scrollStudy(); }
  },[tip,mistakes]);
  useEffect(()=>()=>{hush();},[]);
  const toggleText=()=>{
    if(!show && !served) usedText(true);
    showText(!show);
  };
  const add=(item:Dish)=>{
    if (!canChoose || full || served) return;
    hint('');
    put([...tray,item]);
    hush();
    void speak(menu[item]+'.','liam',{src:'denali/shift/diner-'+item+'.webm',lang:'en'}).catch(()=>{});
  };
  const submit=()=>{
    if (!canChoose || !full || served) return;
    hush();
    const {keep,missing,correct}=checkTray(order.tray,tray);
    if (!correct) {
      sfx('no');
      count(n=>n+1);
      put(keep);
      hint(keep.length ? 'ถูกแล้ว '+keep.length+' ชิ้น ลองฟังหาอีก '+missing.length+' ชิ้น' : 'ลองฟังอีกครั้ง จับชื่ออาหารกับจำนวน');

      return;
    }
    sfx('ok');
    serve(true);
  };
  const common={line:order.line, src:shiftAudio(order.id,'line'), onListen:()=>{spin(true);fail(false);},
    onEnded:()=>{unlock(true);spin(false);}, onUnavailable:()=>{fail(true);spin(false);}};
  useEffect(()=>{
    const off=()=>spin(false);
    addEventListener('eb-listen',off);
    return ()=>removeEventListener('eb-listen',off);
  },[]);
  return <div className="diner-board" data-served={served}>
    <section className="diner-guest camp-paper">
      <div className="diner-booth" data-playing={playing}>
        <img src={asset('camp/scenes/shift.webp')} alt=""/>
        <div className="diner-number"><span>โต๊ะ {index+1} / {total}</span></div>
        <img className="diner-customer" key={served?'happy':'ready'} width={190} height={190}
          src={avatarSrc(order.guest,served?'win':'menu')} alt={companionName(order.guest)}/>
      </div>
      <div className="diner-speech">
        <h2>{served?'ลูกค้าสั่งว่า':'ฟังลูกค้าแล้วจัดถาด'}</h2>
        <fieldset className="diner-hear" disabled={busy}>
          <Listen {...common} title={heard||served?'ฟังอีกครั้ง':'ฟังออเดอร์'}/>
          <Listen {...common} title="ฟังช้า" slow/>
        </fieldset>
        {!served && <button type="button" className="camp-link" aria-expanded={show} onClick={toggleText}>
          <Icon name="book" size={16}/>{show?'ซ่อนข้อความ':failed?'เสียงไม่พร้อม อ่านแทน':'เปิดข้อความช่วย'}</button>}
        {(show || served) && <p className="diner-quote"><Said order={order}/></p>}
      </div>
    </section>
    {served ? <Readback order={order} last={index===total-1} busy={busy} change={recording}
      advance={()=>{hush();advance({order,errors:mistakes,read});}}/> : <>
      <section className="diner-menu camp-paper" aria-labelledby="dish-menu">
        <div className="camp-row">
          <h2 id="dish-menu">เมนู</h2>
          <small role="status">{!canChoose ? 'ฟังให้จบหรือเปิดข้อความก่อน' : full ? 'แตะของในถาดเพื่อเอาออก' :
            order.level===levels[1]?'แตะซ้ำเพื่อเพิ่มจำนวน':'แตะรูปเพื่อใส่ถาด'}</small>
        </div>
        <div className="diner-dishes" data-ready={canChoose}>
          {dishes.map(item=>{
            const quantity=tray.filter(i=>i===item).length;
            return <button type="button" key={item} disabled={!canChoose||full}
              aria-label={'เพิ่ม '+menu[item]} data-quantity={quantity} onClick={()=>add(item)}>
              <Food item={item}/><span lang="en">{menu[item]}</span>
              {quantity>0 && <b aria-hidden="true">{quantity}</b>}
            </button>;
          })}
        </div>
      </section>
      <section className="camp-paper diner-tray">
        <div className="camp-row">
          <h2>ถาดของคุณ</h2><small>{tray.length} / {order.tray.length} ชิ้น</small>
        </div>
        <div className="diner-tray-row">
          <div className="diner-plates" aria-label="ของในถาด">
            {order.tray.map((_,i)=>{
              const dish=tray[i];
              return dish ? <button type="button" key={i} aria-label={'เอา '+menu[dish]+' ออก ช่อง '+(i+1)}
                onClick={()=>{hush();hint('');put(tray.filter((_,n)=>n!==i));}}>
                <Food item={dish}/><Icon name="close" size={14}/>
              </button> : <i aria-hidden="true" key={i}>＋</i>;
            })}
          </div>
          <button type="button" className="camp-action" disabled={!full} onClick={submit}>
            <Icon name="cutlery" size={17}/>เสิร์ฟ
          </button>
        </div>
        <span className="sr-only" role="status">ในถาด {tray.map(i=>menu[i]).join(', ')||'ยังว่าง'}</span>
      </section>
    </>}
    {!served && tip && <div className="diner-hint" role="status">
      <span>{tip}</span>
      <button type="button" ref={retry} className="camp-link" onClick={()=>{showText(true);usedText(true);}}>ดูประโยค</button>
    </div>}
  </div>;
}

function Receipt({results, awarded, again, another}:{
  results:Result[]; awarded:boolean; again:(missed:Ticket[])=>void; another:()=>void;
}) {
  const missed=results.filter(r=>r.errors).map(r=>r.order);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
  return <section className="diner-receipt camp-paper">
    <div className="diner-friends" aria-hidden="true">
      {results.map(({order})=><img key={order.id} src={avatarSrc(order.guest,'chef',true)} width={116} height={116} alt=""/>)}
    </div>
    <h2 tabIndex={-1} ref={heading}>เสิร์ฟครบ {results.length} โต๊ะแล้ว</h2>
    <p>ถูกตั้งแต่ครั้งแรก {results.length-missed.length} / {results.length} โต๊ะ</p>
    <div className="diner-good">{awarded ? '+'+dinerXp+' XP · ขนมให้เพื่อน 1 ชิ้น' : 'รับรางวัลวันนี้แล้ว เล่นต่อได้เรื่อย ๆ'}</div>
    <ol>{results.map(({order,errors,read})=><li key={order.id}>
      <div><b lang="en">{order.focus}</b><small>{errors?'ลองใหม่ '+errors+' ครั้ง':'ถูกครั้งแรก'}{read?' · อ่านช่วย':''}</small></div>
      <p lang="en">{order.meaning}</p>
    </li>)}</ol>
    {missed.length>0 && <button className="camp-quiet" onClick={()=>again(missed)}><Icon name="repeat" size={17}/>ซ้ำเฉพาะที่พลาด · {missed.length} โต๊ะ</button>}
    <button className="camp-action" onClick={another}>รับลูกค้าชุดใหม่ <Icon size={17} name="arrow"/></button>
    <div className="diner-actions">
      <button className="camp-link" onClick={()=>go('/words')}><Icon name="save" size={17}/>สมุดศัพท์</button>
      <button className="camp-link" onClick={()=>go('/shift-loop')}><Icon name="speak" size={17}/>ฝึกพูดที่ร้าน</button>
    </div>
  </section>;
}

export default function OrderCounter({chosen}:{chosen?:string}) {
  const {p,update}=useStore();
  const [day]=useState(()=>todayISO());
  const initial=(level:Service, requested?:string):Round=>{
    const offset=requested ? 0 : nextTable(level,day,p.days[day]?.done);
    return { level,offset,queue:table(level,day,offset,requested),review:false };
  };
  const [round,open]=useState(()=>{
    const target=findOrder(chosen);
    const advanced=['B1','B2','C1','C2'].includes(p.placement?.at(-1)?.level ?? '');
    return initial(target ? levels.find(l=>l===target.level)! : levels[Number(advanced)],target?.id);
  });
  const [results,record]=useState<Result[]>([]);
  const [awarded,setAwarded]=useState(false);
  const order=round.queue[results.length];
  const start=(next:Round)=>{
    hush();
    scrollStudy();
    record([]);
    setAwarded(false);
    open(next);
  };
  const advance=(result:Result)=>{
    scrollStudy();
    const next=[...results,result];
    record(next);
    if (next.length===round.queue.length) {
      if (!round.review && next.length===groupSize) {
        const first=!p.days[todayISO()]?.done.includes(dinerKey);
        setAwarded(first);
        update(pp=>finishService(pp,round.queue));
      }
      sfx('win');
      celebrate();
    }
  };
  const another=()=>{
    const offset=round.offset+1;
    start({...round, offset, review:false, queue:table(round.level,day,offset,findOrder(chosen)?.level===round.level ? chosen : undefined)});
  };
  return <div className="camp-page diner">
    <header className="camp-row">
      <h1>ฟังแล้วเสิร์ฟ</h1>
      {results.length===0 && !round.review ?
        <div className="diner-levels" role="group" aria-label="ระดับออเดอร์">
          {levels.map((level,i)=><button key={level} aria-pressed={level===round.level} aria-label={(i?'ท้าทาย ':'เริ่มต้น ')+level}
            onClick={()=>{if (round.level!==level) start(initial(level));}}>{level}</button>)}
        </div> : <div className="diner-steps" aria-label={'เสิร์ฟแล้ว '+results.length+' จาก '+round.queue.length+' โต๊ะ'}>
          {round.queue.map((t,i)=><i key={t.id} data-done={i<results.length} data-current={i===results.length}>
            {i<results.length?<Icon size={16} name="check"/>:i+1}
          </i>)}
        </div>}
    </header>
    {order ? <OrderBoard order={order} key={order.id+'-'+results.length}
      index={results.length} total={round.queue.length} advance={advance}/> :
      <Receipt results={results} awarded={awarded}
        again={queue=>start({...round, queue,review:true})} another={another}/>}
    {order && <footer>
      <span>{round.review?'ฝึกซ้ำเฉพาะที่พลาด':round.level===levels[1]?'ฟังคำเปลี่ยนใจและจำนวนชิ้น':'ฟังชื่ออาหารกับเครื่องดื่ม'}</span>
      <span>ร้านจำลอง · Denali</span>
    </footer>}
  </div>;
}
