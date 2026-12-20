import { useEffect, useRef, useState } from 'react';
import { useStore, markDone } from './store';
import { todayISO, thaiDate } from './dates';
import { stopAll } from './audio';
import { go, scrollStudy } from './ui';
import { Icon } from './Icon';
import { PracticeTip } from './StudyMethods';
import { ResponseBox, Listen } from './Response';
import { FocusSound } from './FocusSound';
import { checkpoint, completeToday, finishMicro, nextMicro, optionsFor, rounds, sessionId, type Round, units, unitPath, unlocked, earned, checkPath, stagePath, nextInUnit } from './microPractice';

const steps = ['ฟังให้เข้าใจ', 'เติมประโยค', 'ลองตอบเอง'];
function Challenge({ scene, stage, advance }: { scene: Round; stage: number; advance: () => void }) {
  const { p, update } = useStore();
  const { id, line, answer, quiz } = scene;
  const first = stage === 0;
  const [heard, listen] = useState(false);
  const [sub, subtitles] = useState(false);
  const [picked, pick] = useState('');
  const [eliminated, remove] = useState<string[]>([]);
  const right = first ? quiz.intent : quiz.answer;
  const [choices] = useState(() => optionsFor(id + stage, [right, ...(first ? quiz.others : quiz.distractors)]));
  const good = picked === right;
  const [before,after] = answer.split(quiz.answer);
  const file = 'denali/shift/' + id + '-';
  const choose = (word:string) => {
    if (good || eliminated.includes(word)) return;
    pick(word);
    if (word !== right) {
      remove(a=>[...a,word]);
      update(pp=>markDone(pp,'miss-' + id));
    }
  };
  useEffect(()=>()=>stopAll(),[]);
  return <div className="micro-task">
    {first ? <>
      <h2>ฟังแล้วเลือกใจความ</h2>
      <div className="micro-player">
        <div className="eb-actions">
          <Listen line={line} src={file+'line.webm'} title={heard?'ฟังอีกครั้ง':'ฟังเสียง'} onListen={()=>listen(true)}/>
          <Listen line={line} src={file+'line.webm'} slow onListen={()=>listen(true)}/>
          <button className="eb-link" aria-pressed={sub} onClick={()=>{ listen(true); subtitles(!sub); }}>{sub?'ซ่อนประโยค':'อ่านแทนเสียง'}</button>
        </div>
        {sub || picked ? <blockquote lang="en">{line}</blockquote> :
          <div className="voice-bars" aria-hidden="true">{[2,3,6,5,4,7,11,8,6,2,5,9,11,6,2,3,5,7,5,4,7,11,10,8,6,1,5,3,2].map((n,i)=><i style={{height:n*3}} key={i}/>)}</div>}
      </div>
    </> : <>
      <h2>เติมคำตอบให้เป็นธรรมชาติ</h2>
      <p className="cue-line" lang="en">“{line}”</p>
      <p lang="en" className="micro-gap">{before}<span className={good?'right':''}>{good ? right : '___'}</span>{after}</p>
    </>}
    <div className="micro-options" role="group" aria-label="เลือกคำตอบ">
      {choices.map((option,i) => {
        const tried = eliminated.includes(option);
        return <button key={option} disabled={(first && !heard) || tried || good} className={tried?'wrong':good&&option===right?'right':''} onClick={()=>choose(option)}>
          <span>{tried ? <Icon name="close" size={16}/> : good && right === option ? <Icon name="check" size={16}/> : 'ABC'[i]}</span>
          <b lang="en">{option}</b>
        </button>;
      })}
    </div>
    {first && !heard && <p className="micro-note">กดฟังหรือเปิดประโยค แล้วเลือกข้อที่ตรงที่สุด</p>}
    <div aria-live="polite">
      {picked && <section className={'micro-feedback'+ (good?' correct':'')}>
        <b>{good ? 'ถูกแล้ว' : 'ลองอีกครั้งได้เลย'}</b>
        <p>{first ? quiz.listenHint : quiz.explain}</p>
        {!first && good && <Listen line={answer} src={file+'answer.webm'} title="ฟังแล้วพูดตาม"/>}
        {!good && !completeToday(p,id) && <small>เมื่อจบด่าน จะนัดทวนพรุ่งนี้</small>}
      </section>}
    </div>
    {good && <button className="eb-primary micro-next" onClick={advance}>{first ? 'ลองเติมคำ' : 'ลองตอบเอง'} <Icon name="arrow"/></button>}
  </div>;
}

function RecallCue({ scene, prefix }: { scene:Round; prefix:string }) {
  const [hidden, hide] = useState(false);
  const [seconds, set] = useState<number|null>(null);
  useEffect(()=>{
    if(!seconds) return;
    const timer=setTimeout(()=>set(seconds-1),1000);
    return ()=>clearTimeout(timer);
  },[seconds]);
  return <div className="micro-player">
    {!hidden && <blockquote lang="en">{scene.line}</blockquote>}
    <div className="eb-actions">
      <Listen line={scene.line} src={prefix+'-line.webm'} title="ฟังอีกครั้ง"/>
      <button className="eb-link" aria-pressed={hidden} onClick={()=>hide(!hidden)}>{hidden?'ดูประโยค':'ซ่อนประโยค'}</button>
      <button className="eb-link" onClick={()=>{hide(true);set(seconds?null:3);}}>{seconds?'ยกเลิก':'นับ 3 แล้วตอบ'}</button>
    </div>
    {seconds!=null && <p className="count-in" role="status">{seconds||'เริ่มเลย · ใช้คำง่าย ๆ ให้เข้าใจก่อน'}</p>}
  </div>;
}

function Pause() {
  const [left, set] = useState(0);
  useEffect(()=>{
    if(!left) return;
    const timer=setTimeout(()=>set(left-1),1000);
    return ()=>clearTimeout(timer);
  },[left]);
  return left ? <div className="shift-rest">
    <span>มองออกไปไกล ๆ แล้วกลับมาเมื่อพร้อม</span>
    <strong role="timer">{left}</strong>
    <button className="eb-tool" onClick={()=>set(0)}>กลับมาฝึกต่อ</button>
  </div> : <button className="eb-link" onClick={()=>{stopAll();set(20);}}>พักสายตา 20 วินาที</button>;
}

export function Micro({ id }: { id?:string }) {
  const { p, s, update } = useStore();
  const today = todayISO();
  const [scene] = useState(() => rounds.find(r=>r.id === id) ?? nextMicro(p));
  const unit = units[scene.unit-1];
  const number=unit.lessons.indexOf(scene.id)+1;
  const [stage, setStage] = useState(() => checkpoint(p,scene.id)%3);
  const [finished,setFinished] = useState(false);
  const [reward,setReward] = useState({ xp:false, snack:false });
  const [review] = useState(()=>!!p.recall?.[scene.id]);
  const top = useRef<HTMLHeadingElement>(null);
  const all = unlocked(p,unit);
  const final = all && !earned(p,unit);
  const next = all ? nextMicro(p,today,scene.id).id : nextInUnit(p,unit,today);
  const coworker = scene.category === 'ทำงานเป็นทีม';
  const prefix = 'denali/shift/' + scene.id;
  const advance = () => {
    update(pp=>markDone(pp,(stage===0?'form-':'say-')+scene.id));
    setStage(n=>n+1);
    scrollStudy();
    top.current?.focus({preventScroll:true});
  };
  return <div className="micro">
    <header className="eb-between">
      <button className="eb-link" onClick={()=>go(unitPath(scene.unit))}><Icon name="left" size={16}/> หน่วย {scene.unit} · ด่าน {number}/5</button>
      <FocusSound/>
    </header>
    <section className="eb-paper micro-main">
      <div className="micro-top">
        <span className="eyeline"><Icon name="coffee" size={20}/> DENALI · {scene.level}</span>
        <span>{review?'รอบทวน':'ฝึก 3 นาที'} · {scene.category}</span>
      </div>
      <h1 tabIndex={-1} ref={top}>{finished ? 'จบรอบแล้ว' : stage ? scene.goal : coworker ? 'ฟังเพื่อนร่วมงาน' : 'ฟังลูกค้าที่ร้าน'}</h1>
      <ol aria-label="ขั้นตอนการฝึก" className="micro-stages">
        {steps.map((s,i)=><li key={i} className={finished || i<stage?'done':i===stage?'now':''} aria-current={!finished && i===stage?'step':undefined}>
          <i>{finished || i<stage?<Icon size={14} name="check"/>:i+1}</i>{s}
        </li>)}
      </ol>
      {stage<2 ? <Challenge key={stage} scene={scene} stage={stage} advance={advance}/> :
        <div className="micro-speak">
          {!finished && <>
            <h2>คราวนี้ตอบด้วยคำของคุณ</h2>
            <RecallCue scene={scene} prefix={prefix}/>
          </>}
          <ResponseBox id={sessionId(scene.id)} task={scene.line} label={scene.goal} example={scene.answer}
            hint={scene.hint} sound={prefix+'-answer.webm'} partner={coworker?'coworker':'guest'} minimumWords={2}
            reviewId={scene.id} onDone={again=>{
              setReward({xp:!completeToday(p,scene.id), snack:!p.days[today]?.done.includes('mini-snack')});
              update(pp=>finishMicro(pp,scene.id,todayISO(),again));
              setFinished(true);
            }} onRetry={()=>setFinished(false)}/>
          {finished && <div className="micro-after">
            <div><Icon name="reward" size={23} /><b>{reward.xp?'+10 XP':'ทวนเรื่องนี้แล้ว'}{reward.snack && ' · ได้มัฟฟินให้น้อง 1 ชิ้น'}</b></div>
            {p.recall?.[scene.id] && <p>ทวนอีกครั้ง {thaiDate(p.recall[scene.id].due,false)} {s.focusRoutine && '· '+s.focusRoutine}</p>}
            <div className="eb-actions">
              <button className="eb-primary" onClick={()=>go(final?checkPath(unit.id):stagePath(next))}>{final?'พิชิตหน่วยนี้':'ฝึกด่านถัดไป'} <Icon name="arrow" size={17}/></button>
              <button className="eb-tool" onClick={()=>go(unitPath(unit.id))}><Icon name="trail"/> ดูเส้นทาง</button>
              <button className="eb-link" onClick={()=>go('/pet')}>ไปหาน้อง</button>
            </div>
            {s.focusReward && <p>รางวัลที่ตั้งไว้ · {s.focusReward}</p>}
            <Pause/>
          </div>}
        </div>}
    </section>
    {finished && <PracticeTip unit={unit.id} missed={!!p.recall?.[scene.id]?.difficult} review={review}/>}
    <button className="eb-link micro-skip" onClick={()=>go('/shift/'+scene.id)}>เลือกสถานการณ์อื่นในร้าน <Icon name="next" size={16}/></button>
  </div>;
}
