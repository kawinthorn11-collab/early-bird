import {useEffect,useRef,useState} from 'react';
import {useMemberKey} from './membership';
import {useStudyDay} from './useStudyDay';
import {todayISO} from './dates';
import {scrollStudy} from './ui';
import {Icon} from './Icon';
import {DinerHeader} from './DinerHeader';
import {Listen} from './Listen';
import {stopAll,sfx} from './audio';
import {useStore} from './store';
import {useGuestDownload} from './GuestDownload';
import {guestWords,matchesPhrase} from './guestWords';
import {exampleKey,saveWord,clozeSentence} from './reading';
import {shiftAudio,transferAudio} from './shiftAudio';
import {
  encounter,transferOrder,transferOptions,transferResult,transferSummary,
  topicKeys,transferTopics,recentScenes,rememberScene,topicQueue,
  type Encounter,type TransferResult,type TransferTopic,
} from './transferRound';
import './day.css';
import './transfer.css';

const labels={first:'ตอบเองถูก',help:'ถูกเมื่อใช้ตัวช่วย',again:'ลองอีกครั้ง'};
type TurnResult={id:string;mark:TransferResult};
type SetOfTurns={ids:string[];answers:TurnResult[];retry:boolean;next:string[]};

function Exchange({pair,step,total,retry,advance,audio,member}:{
  member:string|null;audio:ReturnType<typeof useGuestDownload>;pair:Encounter;step:number;total:number;retry:boolean;advance:(result:TurnResult)=>void;
}){
  const {p,update}=useStore();
  const {line,reply,why,source}=pair;
  const {word,scene,meaning,sentence}=source;
  const playLine=audio.canPlay(transferAudio(scene,'line'));
  const playReply=audio.canPlay(transferAudio(scene,'reply'));
  const [options]=useState(()=>transferOptions(pair,String(Math.random())));
  const [caption,show]=useState(false),[heard,finish]=useState(false),[plays,count]=useState(0);
  const [answer,choose]=useState('');
  const el=useRef<HTMLDivElement>(null);
  const mark=transferResult(pair,answer,plays,caption);
  const item=p.bookWords?.[exampleKey(source)];
  const exists=item&&'word' in item;
  const saved=exists&&matchesPhrase(item);
  const hit=clozeSentence(line,word);
  useEffect(()=>{if(answer){scrollStudy();el.current?.focus({preventScroll:true})}},[answer]);
  const pick=(text:string)=>{
    if(answer||(!heard&&!caption))return;
    stopAll();choose(text);sfx(text===reply?'ok':'no');
    rememberScene(member,todayISO(),scene);
  };
  return <section className="camp-paper day-round transfer-turn">
    <label className="day-track">
      {retry?'ฝึกซ้ำ':'วลีเดิมในสถานการณ์ใหม่'} · {step+1} / {total}
      <progress value={step+Number(!!answer)} max={total}/>
    </label>
    {answer?<div ref={el} className="day-feedback" data-mark={mark==='again'?'no':'yes'} tabIndex={-1}>
      <strong>{mark==='again'?'ลองจับคำที่เน้น แล้วตอบใหม่ในใจ':mark==='help'?'เข้าใจแล้ว ลองพูดตามคนตอบ':'จับใจความได้แล้ว'}</strong>
      <div className="transfer-dialog">
        <div>
          <p lang="en">{hit?<>{hit.before}<mark>{hit.match}</mark>{hit.after}</>:line}</p>
          {playLine&&<Listen recordingOnly line={line} src={transferAudio(scene,'line')} title="ฟังอีกครั้ง"/>}
        </div>
        <div>
          <p lang="en">{reply}</p>
          {playReply&&<Listen recordingOnly line={reply} src={transferAudio(scene,'reply')} title="ฟังตัวอย่างตอบ"/>}
        </div>
      </div>
      {mark==='again'&&<small>ที่คุณเลือก · <span lang="en">{answer}</span></small>}
      <p className="transfer-why" lang="en">{why}</p>
      <div className="day-actions">
        <button data-start-audio className="camp-action" onClick={()=>advance({id:scene,mark})}>
          {step+1===total?'ดูผลรอบนี้':'สถานการณ์ถัดไป'} <Icon name="next" size={16}/>
        </button>
      </div>
      <details className="transfer-source">
        <summary>เทียบกับวลีในร้าน · <b lang="en">{word}</b></summary>
        <p lang="en">{meaning}</p>
        <blockquote lang="en">{sentence}</blockquote>
        <div className="day-listen">
          {audio.canPlay(shiftAudio(scene,'line'))&&<Listen recordingOnly line={sentence} src={shiftAudio(scene,'line')} title="ฟังประโยคเดิม"/>}
          {audio.canPlay(shiftAudio(scene,'meaning'))&&<Listen recordingOnly line={meaning} src={shiftAudio(scene,'meaning')} title="ฟังความหมาย"/>}
        </div>
        <button className="camp-link" disabled={!!exists} onClick={()=>update(d=>saveWord(d,source))}>
          <Icon name="save" size={17}/>{saved?'เก็บแล้ว':exists?'มีบัตรจากฉากนี้แล้ว':'เก็บวลีจากร้าน'}
        </button>
      </details>
    </div>:<>
      <div className="day-prompt">
        <span className="day-eyebrow">LISTEN & RESPOND</span>
        <h1>คุณจะตอบเขาว่าอะไร</h1>
        <div className="day-listen">
          {playLine?<Listen recordingOnly line={line} src={transferAudio(scene,'line')} title={heard?'ฟังซ้ำ':'ฟังประโยค'}
            playOnOpen={!!navigator.userActivation?.isActive} onListen={()=>count(n=>n+1)} onEnded={()=>finish(true)}/>:<small>{audio.checked?'เครื่องนี้ยังไม่มีเสียงข้อนี้ ลองอ่านแทนได้':'กำลังตรวจเสียงในเครื่อง'}</small>}
          {!caption&&<button className="camp-link" onClick={()=>{stopAll();show(true)}}>เปิดประโยค</button>}
        </div>
        {caption&&<blockquote lang="en">{line}</blockquote>}
        <small role="status">{caption||plays>1?'ใช้ตัวช่วยแล้ว เลือกคำตอบที่เข้ากับสถานการณ์ที่สุด':
          heard?'ลองพูดคำตอบของคุณก่อน แล้วค่อยเลือก':playLine?'ฟังให้จบก่อนดูตัวเลือก ฟังซ้ำหรือเปิดประโยคได้':'เปิดประโยคเพื่อดูตัวเลือก'}</small>
      </div>
      {(caption||heard)&&<div className="day-choices">
        {options.map((opt,i)=><button key={opt} lang="en" onClick={()=>pick(opt)}><span>{'AB'[i]}</span>{opt}</button>)}
      </div>}
    </>}
  </section>;
}

function Introduction({begin,audio,member,target}:{
  begin:(ids:string[],size:number)=>void;audio:ReturnType<typeof useGuestDownload>;
  member:string|null;target?:string;
}){
  const {p}=useStore();
  const {online,complete,checked}=audio;
  const day=useStudyDay();
  const [topic,select]=useState<TransferTopic>('all');
  const saved=new Set(guestWords(p,day).all.map(w=>w.scene!));
  const order=transferOrder(p,target,day);
  const recent=recentScenes(member,day);
  const active=topic==='saved'&&!saved.size?'all':topic;
  const {ids,done,total}=topicQueue(order,saved,active,recent,active==='all'?target:undefined);
  const count=Math.min(3,ids.length);
  return <section className="camp-paper day-builder transfer-intro">
    <DinerHeader pose="listen">
      <span className="day-eyebrow">DENALI · PRACTICE</span>
      <h1>วลีเดิม เรื่องใหม่</h1>
      <p>{active==='all'?'ฟังแล้วลองตอบเอง':transferTopics[active]}</p>
      <small>{total} สถานการณ์ · ไม่ต้องใช้ไมค์</small>
    </DinerHeader>
    <div className="day-actions">
      <button data-start-audio className="camp-action" onClick={()=>begin(ids,count)}>
        {done===total?'ฝึกซ้ำ':done?'ฝึกต่อ':'เริ่ม'} {count} ข้อ <Icon name="next" size={16}/>
      </button>
      {count>1&&<button data-start-audio className="camp-quiet" onClick={()=>begin(ids,1)}>ลองข้อเดียว</button>}
    </div>
    <div className="transfer-filter">
      <label htmlFor="transfer-topic">เลือกหมวด</label>
      <select id="transfer-topic" value={active} onChange={e=>select(e.target.value as TransferTopic)}>
        {topicKeys.filter(t=>t!=='saved'||saved.size).map(t=><option key={t} value={t}>
          {transferTopics[t]} ({topicQueue(order,saved,t,recent).total})
        </option>)}
      </select>
    </div>
    {!!done&&<div className="transfer-progress" role="status">
      <progress value={done} max={total} aria-label="สถานการณ์ที่ลองแล้วในหมวดนี้"/>
      <small>วันนี้ลองแล้ว {done}/{total} เรื่องในแท็บนี้{done===total?' · ฝึกซ้ำได้ทุกเมื่อ':''}</small>
    </div>}
    <div className="day-block">
      <h2>{saved.size&&active==='all'?'ฝึกต่อจากสมุดศัพท์':'ฝึกตอบนอกบท'}</h2>
      <p>ลองตอบในใจแล้วเลือกประโยคภาษาอังกฤษ หลังตอบจะมีเสียงตัวอย่างและคำอธิบายให้อ่าน</p>
      <small>ฟังซ้ำหรือเปิดประโยคจะนับว่าใช้ตัวช่วย รอบนี้ไม่เปลี่ยนวันทวนหรือ XP</small>
      {!online&&checked&&!complete&&<small>ถ้ายังไม่ได้เก็บเสียงชุดใหม่ กดเปิดประโยคเพื่ออ่านแทนได้</small>}
    </div>
  </section>;
}

export default function ReplyChallenge({initial}:{initial?:string}){
  const member=useMemberKey();
  return <PracticeSession key={member??'pending'} member={member} initial={initial}/>;
}

function PracticeSession({initial,member}:{initial?:string;member:string|null}){
  const audio=useGuestDownload();
  const [target,focus]=useState(initial);
  const [round,change]=useState<SetOfTurns>();
  const index=round?.answers.length??0;
  const now=encounter(round?.ids[index]);
  const advance=(next?:SetOfTurns)=>{stopAll();change(next);scrollStudy()};
  useEffect(()=>{scrollStudy();return ()=>stopAll()},[]);
  const begin=(order:string[],size:number)=>{
    if(!order.length)return;
    focus(undefined);
    advance({ids:order.slice(0,size),answers:[],retry:false,next:order.slice(size)});
  };
  const missed=round?.answers.filter(t=>t.mark!=='first').map(t=>t.id)??[];
  const counts=transferSummary(round?.answers.map(t=>t.mark)??[]);
  const left=round?.next.length??0;
  return <div className="camp-page day-page transfer-page">
    {!round?<Introduction begin={begin} audio={audio} member={member} target={target}/>:now?
      <Exchange audio={audio} member={member} key={now.source.scene} pair={now} step={index} total={round.ids.length} retry={round.retry}
        advance={result=>advance({...round,answers:[...round.answers,result]})}/>:<>
      <section className="camp-paper day-builder transfer-end">
        <DinerHeader pose={missed.length?'read':'win'}>
          <span className="day-eyebrow">DENALI · PRACTICE</span>
          <h1>{round.retry?'จบรอบฝึกซ้ำ':'จบรอบแล้ว'}</h1>
          <p>ลองตอบแล้ว {index} ข้อ</p>
          <small>วันทวนและ XP คงเดิม</small>
        </DinerHeader>
        <ul aria-label="ผลรอบนี้">
          {(['first','help','again'] as const).map(key=>counts[key]?
            <li key={key}>{labels[key]} <b>{counts[key]}</b></li>:null)}
        </ul>
        <div className="day-actions">
          {!!missed.length&&<button data-start-audio className="camp-action" onClick={()=>advance({...round,ids:missed,answers:[],retry:true})}>
            ซ้อมข้อที่ยังติด {missed.length} ข้อ</button>}
          {!!left&&<button data-start-audio className={missed.length?'camp-quiet':'camp-action'} onClick={()=>begin(round.next,3)}>เรื่องถัดไป {Math.min(left,3)} ข้อ</button>}
        </div>
        <button className="camp-link" onClick={()=>advance()}><Icon name="left" size={16}/>เลือกหมวดอื่น</button>
      </section>
      <section className="camp-paper day-block">
        <h2>วลีในรอบนี้</h2>
        {round.answers.map(({id,mark})=>{
          const {source,line,reply}=encounter(id)!;
          return <details key={id} className="transfer-source">
            <summary><b lang="en">{source.word}</b> · {labels[mark]}</summary>
            <p lang="en">{line}</p>{audio.canPlay(transferAudio(id,'line'))&&<Listen recordingOnly line={line} src={transferAudio(id,'line')} title="ฟังอีกครั้ง"/>}
            <p lang="en">{reply}</p>{audio.canPlay(transferAudio(id,'reply'))&&<Listen recordingOnly line={reply} src={transferAudio(id,'reply')} title="ฟังตัวอย่างตอบ"/>}
          </details>;
        })}
      </section>
    </>}
    {!now&&<div className="day-actions">
      <a className="camp-link" href="#/session/voices"><Icon name="left" size={16}/>ฟังลูกค้า</a>
      <a className="camp-link" href="#/memory/guests">ทวนวลีจากร้าน<Icon name="next" size={16}/></a>
    </div>}
  </div>;
}
