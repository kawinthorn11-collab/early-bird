import {useEffect,useState} from 'react';
import talks from '../content/couple-talk.json';
import {Listen} from './Listen';
import {VoiceTry,type SpokenClip} from './VoiceTry';
import {Icon} from './Icon';
import {go} from './ui';
import {stopAll} from './audio';
import {thaiDate} from './dates';
import {audioLine,dialogueSeat,other,mission,quizScore,VOICE_SECONDS} from './coupleModel';
import {encodeTake} from './coupleAudio';
import {avatarSrc} from './avatars';
import type {Connected} from './usePair';

type Talk=typeof talks[number];
type Exercise={talk:Talk;link?:Connected};
function Phrase({talk}:{talk:Talk}){
  return <div className="duet-tip">
    <b lang="en">{talk.focus}</b><p>{talk.tip}</p>
  </div>;
}
function Script({talk}:{talk:Talk}){
  return <details className="duet-lines">
    <summary>เปิดบทพร้อมฟังทีละประโยค</summary>
    <ol>{talk.lines.map((line,i)=><li key={i}>
      <div><small>{talk.roles[i%2]}</small><p lang="en">{line}</p></div>
      <Listen line={line} src={audioLine(talk.id,i)} title={'ฟัง '+(i+1)}/>
    </li>)}</ol>
    <Phrase talk={talk}/>
  </details>;
}

function OneLine({talk,turn,next,link}:Exercise&{turn:number;next:()=>void}){
  const [heard,listen]=useState(false),[show,reveal]=useState(false),[quiet,read]=useState(false);
  const [clip,record]=useState<SpokenClip>(),[busy,lock]=useState(false),[consent,allow]=useState(false);
  const [error,warn]=useState(''),[saving,convert]=useState(false);
  const person=dialogueSeat(turn),myTurn=!link||link.pair.me===person;
  const who=link?.pair.people[person],i=turn%6,line=talk.lines[i],role=talk.roles[i%2];
  const src=audioLine(talk.id,i);
  const ready=quiet||heard;
  const previous=link?.pair.data.voices.find(v=>v.day===link.pair.data.today&&v.turn===turn-1);
  const speak=async()=>{
    if(!ready||!myTurn||saving||busy||link?.busy)return;
    stopAll();
    if(!link){next();return}
    warn('');convert(true);
    try{
      const media=clip&&consent?{pcm:await encodeTake(clip.blob),consent:true}:{};
      await link.post({action:'speak',turn,...media});
    }catch{warn('แปลงเสียงนี้ไม่ได้ ลองอัดใหม่ หรือยกเลิกการแชร์แล้วไปต่อ')}
    finally{convert(false)}
  };
  const end=()=>{listen(true);reveal(true)};
  return <div className="duet-line">
    <div className="duet-flex">
      <span className="duet-kicker">{turn<6?'รอบแรก':'สลับบทแล้ว'} · {i+1} / 6</span>
      <span className="duet-label">{myTurn?'ตาคุณ':'ตาของ '+who?.nickname}</span>
    </div>
    {previous&&link&&<button data-start-audio className="camp-link" onClick={()=>void link.play(previous.id)}>
      <Icon name="headset" size={17}/>{link.playing===previous.id?'หยุดเสียง':'ฟังประโยคก่อนหน้าจาก '+link.pair.people[previous.from].nickname}</button>}
    <div className="duet-bubble">
      <img src={avatarSrc(who?.avatar??(person===0?'pig':'shiba'),myTurn?'mic':'listen',true)} alt=""/>
      <div><small>{role}{who?' · '+who.nickname:''}</small>
        {show?<p lang="en">{line}</p>:<p className="duet-hush">ฟังแล้วลองจับใจความ</p>}
      </div>
    </div>
    <div className="duet-actions">
      <Listen src={src} line={line} onEnded={end} onUnavailable={()=>{read(true);reveal(true)}} title={heard?'ฟังอีกครั้ง':'ฟังตัวอย่าง'}/>
      <Listen src={src} line={line} onEnded={end} slow title="ฟังช้า ๆ"/>
      <button className="camp-link" onClick={()=>reveal(!show)}>{show?'ซ่อนบท':'ดูบท'}</button>
    </div>
    {!ready&&myTurn&&<button className="camp-link duet-muted" onClick={()=>{read(true);reveal(true)}}>ตอนนี้เปิดเสียงไม่ได้ · ฝึกจากข้อความ</button>}
    {myTurn&&ready&&<>
      <p>ลองพูดตามจังหวะ แล้วพูดอีกครั้งโดยซ่อนบท</p>
      <VoiceTry clip={clip} canType={false} limit={VOICE_SECONDS} onBusy={lock} onClip={take=>{record(take);allow(false);warn('')}}/>
      {link&&clip&&<label className="duet-opt"><input type="checkbox" checked={consent} disabled={saving||busy} onChange={e=>allow(e.target.checked)}/>
        ให้อีกคนฟังเสียงครั้งนี้ได้นาน 24 ชั่วโมง ถอนได้ในรายการเสียงที่แชร์</label>}
      <button className="camp-action duet-wide" disabled={saving||busy||link?.busy} onClick={speak}>
        {saving?'กำลังบันทึก…':clip&&consent?'ส่งเสียงแล้วไปต่อ':link?'พูดแล้ว · ไม่ส่งเสียง':turn===11?'ไปตอบคำถาม':turn===5?'พูดแล้ว · สลับบท':'พูดแล้ว · ไปต่อ'}
        <Icon name="arrow" size={18}/></button>
      {error&&<p role="alert">{error}</p>}
    </>}
    {!myTurn&&<p className="duet-muted">รออีกฝ่ายพูด ระหว่างนี้ลองฟังว่าคุณจะตอบอย่างไร ห้องจะอัปเดตเอง</p>}
  </div>;
}

function Quiz({talk,link,picks,pick}:Exercise&{picks:number[];pick:(choice:number)=>void}){
  const i=picks.length,question=talk.questions[i],myScore=picks.filter((v,n)=>talk.questions[n].key===v).length;
  const peer=link?.pair.data.answers[other(link.pair.me)];
  const done=peer?.length===2;
  if(question)return <div className="duet-quiz">
    <p className="duet-kicker">จับใจความ · ข้อ {i+1} จาก 2</p>
    <h3 lang="en">{question.ask}</h3>
    {question.options.map((o,n)=><button type="button" className="duet-answer" key={i+'-'+n} disabled={link?.busy} onClick={()=>pick(n)}>
      <span>{'ABC'[n]}</span><span lang="en">{o}</span></button>)}
    {peer&&<small>อีกคนตอบแล้ว {peer.length} จาก 2 ข้อ</small>}
  </div>;
  return <div className="duet-feedback">
    <h3>{done?'เก็บตราวันนี้แล้ว':link?'รออีกคนตอบให้ครบ':'จบการซ้อม'}</h3>
    <p>คุณตอบถูก {myScore} / 2 {link&&done&&<>· รวมสองคน {quizScore(link.pair.data.today,picks)+peer.reduce((sum,r)=>sum+r,0)} / 4</>}</p>
    {talk.questions.map((q,n)=><div className="duet-evidence" key={n}>
      <small>{picks[n]===q.key?'ตอบถูก':'ลองฟังท่อนนี้อีกครั้ง'}</small>
      <p lang="en">{q.ask}</p>
      <strong lang="en">{q.options[q.key]}</strong>
      <p lang="en">“{talk.lines[q.cue]}”</p>
      <Listen src={audioLine(talk.id,q.cue)} line={talk.lines[q.cue]} title="ฟังคำใบ้"/>
    </div>)}
    <Phrase talk={talk}/>
  </div>;
}

function ExerciseBody({talk,link,again}:Exercise&{again?:()=>void}){
  const [practice,advance]=useState(0),[choices,choose]=useState<number[]>([]);
  const d=link?.pair.data,turn=d?.turn??practice;
  const picks=link?link.pair.data.answers[link.pair.me]:choices;
  const [showQuiz,quiz]=useState(false);
  useEffect(()=>()=>stopAll(),[turn]);
  const pick=(answer:number)=>{
    if(link)void link.post({action:'quiz',number:picks.length,answer});
    else choose([...choices,answer]);
  };
  const test=turn===12||showQuiz;
  return <div className="duet-study">
    <div className="duet-flex">
      <div><span className="duet-kicker">{talk.level} · {talk.th}</span><h2 lang="en">{talk.title}</h2></div>
      {link&&<button className="camp-link" onClick={link.refresh} disabled={link.busy} aria-label="อัปเดตภารกิจ"><Icon name="repeat"/></button>}
    </div>
    <p>{talk.goal}</p>
    <div className="duet-steps" aria-label={'พูดแล้ว '+turn+' จาก 12 ประโยค'}>{Array.from({length:12},(_,i)=><i key={i} data-earned={i<turn} data-next={turn===i}/>)}</div>
    {test?<Quiz talk={talk} link={link} picks={picks} pick={pick}/>:
      <OneLine talk={talk} key={turn} link={link} turn={turn} next={()=>advance(n=>n+1)}/>}
    {link&&turn<12&&<button className="camp-link" onClick={()=>{stopAll();quiz(!showQuiz)}}>
      <Icon name={showQuiz?'speech':'game'} size={17}/>{showQuiz?'กลับไปพูดต่อ':'ตอบคำถามระหว่างรอ · '+picks.length+' / 2'}</button>}
    <Script talk={talk}/>
    {again&&turn===12&&picks.length===2&&<button className="camp-action" onClick={again}>ซ้อมฉากถัดไป <Icon name="arrow" size={18}/></button>}
    {link&&<Recordings link={link}/>}
  </div>;
}

function Recordings({link}:{link:Connected}){
  const {voices}=link.pair.data;
  if(!voices.length)return null;
  return <details className="duet-lines">
    <summary>เสียงที่แชร์ · {voices.length} ครั้ง</summary>
    <p className="duet-muted">ฟังได้ 24 ชั่วโมงนับจากส่ง</p>
    <ul>{voices.map(v=><li key={v.id}>
      <div><small>{thaiDate(v.day,false)} · {link.pair.people[v.from].nickname}</small>
        <p>{mission(v.day).th} · {v.turn+1} / 12</p></div>
      <div className="duet-actions">
        <button type="button" data-start-audio className="camp-quiet" onClick={()=>void link.play(v.id)}>{link.playing===v.id?'หยุด':'ฟัง'}</button>
        {v.from===link.pair.me&&<button className="camp-link" disabled={link.busy} onClick={()=>void link.post({action:'withdraw',clip:v.id})}>ถอนเสียง</button>}
      </div>
    </li>)}</ul>
  </details>;
}

export function DailyDuet({link}:{link:Connected}){
  const {today}=link.pair.data;
  return <ExerciseBody key={today} talk={mission(today)} link={link}/>;
}

export function SoloDuet(){
  const [idx,select]=useState(0);
  return <div className="duet-demo">
    <section className="camp-paper duet-route">
      <p className="duet-kicker">ซ้อมส่วนตัว · 21 ฉาก</p>
      <h2>วันนี้อยากลองบทไหน</h2>
      <label>เลือกสถานการณ์
        <select value={idx} onChange={e=>select(+e.target.value)}>
          {talks.map(({th,level},i)=><option value={i} key={i}>{String(i+1).padStart(2,'0')} · {level} · {th}</option>)}
        </select>
      </label>
      <p className="duet-muted">เล่นทั้งสองบท ฟัง 6 ประโยคแล้วสลับบทกัน ไมค์ใช้ซ้อมในเครื่อง จะข้ามก็ได้</p>
      <button className="camp-link" onClick={()=>go('/couple')}><Icon name="left" size={17}/>กลับห้องคู่</button>
    </section>
    <section className="camp-paper"><ExerciseBody key={idx} talk={talks[idx]} again={()=>select((idx+1)%talks.length)}/></section>
  </div>;
}
