import {useEffect,useRef,useState} from 'react';
import {useMemberKey} from './membership';
import {useStudyDay} from './useStudyDay';
import {todayISO} from './dates';
import {scrollStudy} from './ui';
import {Icon} from './Icon';
import {DinerHeader} from './DinerHeader';
import {OwnReply,OwnPlayback,type Attempt} from './OwnReply';
import {Listen} from './Listen';
import {asset,stopAll,sfx} from './audio';
import {sheetFile,sheetLocation,sheetPages} from './transferWorkbook';
import {useStore} from './store';
import {useGuestDownload} from './GuestDownload';
import {guestWords,matchesPhrase} from './guestWords';
import {exampleKey,saveWord,clozeSentence} from './reading';
import {shiftAudio,transferAudio} from './shiftAudio';
import {
  encounter,transferOrder,transferOptions,transferResult,transferSummary,
  topicKeys,transferTopics,recentScenes,rememberScene,topicQueue,
  selfCheck,retryReply,replyLabels,type ReplyMode,type OwnMode,
  type Encounter,type TransferResult,type TransferTopic,
} from './transferRound';
import './day.css';
import './transfer.css';

const marks=Object.keys(replyLabels) as TransferResult[];
type TurnResult={id:string;mark:TransferResult};
type SetOfTurns={ids:string[];answers:TurnResult[];retry:boolean;next:string[]};

function Exchange({pair,step,total,retry,advance,audio,member,mode,setMode}:{
  member:string|null;audio:ReturnType<typeof useGuestDownload>;pair:Encounter;step:number;total:number;retry:boolean;
  advance:(result:TurnResult)=>void;mode:ReplyMode;setMode:(mode:OwnMode)=>void;
}){
  const {p,update}=useStore();
  const {line,reply,why,source,coach}=pair;
  const {word,scene,meaning,sentence}=source;
  const playLine=audio.canPlay(transferAudio(scene,'line'));
  const playReply=audio.canPlay(transferAudio(scene,'reply'));
  const [options]=useState(()=>transferOptions(pair,String(Math.random())));
  const [caption,show]=useState(false),[heard,finish]=useState(false),[plays,count]=useState(0);
  const [answer,choose]=useState('');
  const [attempt,compare]=useState<Attempt>();
  const [busy,lock]=useState(false),[hint,prompt]=useState(false),[fallback,offer]=useState(false);
  const el=useRef<HTMLDivElement>(null);
  const picks=mode==='pick'||fallback;
  const open=caption||heard;
  const feedback=!!answer||!!attempt;
  const helped=caption||hint||fallback;
  const mark=transferResult(pair,answer,plays,helped);
  const item=p.bookWords?.[exampleKey(source)];
  const exists=item&&'word' in item;
  const saved=exists&&matchesPhrase(item);
  const hit=clozeSentence(line,word);
  useEffect(()=>{if(feedback){scrollStudy();el.current?.focus({preventScroll:true})}},[feedback]);
  const pick=(text:string)=>{
    if(feedback||!open||busy)return;
    stopAll();choose(text);sfx(text===reply?'ok':'no');
    rememberScene(member,todayISO(),scene);
  };
  const reflect=(complete:boolean)=>{
    if(!attempt)return;
    rememberScene(member,todayISO(),scene);
    advance({id:scene,mark:selfCheck(complete,plays,helped)});
  };
  return <section className="camp-paper day-round transfer-turn">
    <label className="day-track">
      {retry?'ฝึกซ้ำ':mode==='pick'?'วลีเดิมในสถานการณ์ใหม่':'ลองตอบเอง'} · {step+1} / {total}
      <progress value={step+Number(feedback)} max={total}/>
    </label>
    {feedback?<div ref={el} className="day-feedback" data-mark={attempt?'self':mark==='again'?'no':'yes'} tabIndex={-1}>
      <strong>{attempt?'เทียบใจความกับตัวอย่าง':mark==='again'?'ลองจับคำที่เน้น แล้วตอบใหม่ในใจ':mark==='help'?'เข้าใจแล้ว ลองพูดตามคนตอบ':'จับใจความได้แล้ว'}</strong>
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
      {attempt?<OwnPlayback attempt={attempt}/>:mark==='again'&&<small>ที่คุณเลือก · <span lang="en">{answer}</span></small>}
      {attempt?<div className="own-reflect">
        <p lang="en">{coach.check}</p>
        <small>{helped||plays>1?'ใช้ตัวช่วยแล้ว · ':''}เช็กเองได้เลย ใช้คำต่างจากตัวอย่างได้</small>
        <div className="day-actions">
          <button data-start-audio className="camp-action" onClick={()=>reflect(true)}>ใจความครบ <Icon name="next" size={16}/></button>
          <button data-start-audio className="camp-quiet" onClick={()=>reflect(false)}>ไว้ซ้อมอีก</button>
        </div>
      </div>:<>
        <p className="transfer-why" lang="en">{why}</p>
        <div className="day-actions">
          <button data-start-audio className="camp-action" onClick={()=>advance({id:scene,mark})}>
            {step+1===total?'ดูผลรอบนี้':'สถานการณ์ถัดไป'} <Icon name="next" size={16}/>
          </button>
        </div>
      </>}
      <details className="transfer-source">
        <summary>อีกวิธีที่พูดได้</summary>
        <blockquote lang="en">{coach.another}</blockquote>
        {audio.canPlay(transferAudio(scene,'another'))&&<Listen recordingOnly line={coach.another} src={transferAudio(scene,'another')} title="ฟังอีกสำนวน"/>}
        {attempt&&<p className="transfer-why" lang="en">{why}</p>}
      </details>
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
        <span className="day-eyebrow">{picks?'LISTEN & RESPOND':'YOUR TURN'}</span>
        <h1>คุณจะตอบเขาว่าอะไร</h1>
        <fieldset className="day-listen" disabled={busy} aria-label="ฟังหรืออ่านคำถาม">
          {playLine?<Listen recordingOnly line={line} src={transferAudio(scene,'line')} title={heard?'ฟังซ้ำ':'ฟังประโยค'}
            playOnOpen={!!navigator.userActivation?.isActive} onListen={()=>count(n=>n+1)} onEnded={()=>finish(true)}/>:<small>{audio.checked?'เครื่องนี้ยังไม่มีเสียงข้อนี้ ลองอ่านแทนได้':'กำลังตรวจเสียงในเครื่อง'}</small>}
          {!caption&&<button className="camp-link" onClick={()=>{stopAll();show(true)}}>เปิดประโยค</button>}
        </fieldset>
        {caption&&<blockquote lang="en">{line}</blockquote>}
        <small role="status">{!open?!playLine?'เปิดประโยคเพื่อเริ่มตอบ':picks?'ฟังให้จบก่อนดูตัวเลือก ฟังซ้ำหรือเปิดประโยคได้':'ฟังให้จบก่อน แล้วตอบด้วยคำของคุณ':
          picks?helped||plays>1?'ใช้ตัวช่วยแล้ว เลือกคำตอบที่เข้ากับสถานการณ์ที่สุด':'ลองพูดคำตอบของคุณก่อน แล้วค่อยเลือก':
          helped||plays>1?'ใช้ตัวช่วยแล้ว ลองตอบด้วยคำของคุณ':'ตอบได้หลายแบบ ลองเองก่อนเปิดตัวอย่าง'}</small>
      </div>
      {open&&(mode==='pick'||fallback?<div className="day-choices">
        {options.map((opt,i)=><button key={opt} lang="en" onClick={()=>pick(opt)}><span>{'AB'[i]}</span>{opt}</button>)}
      </div>:<OwnReply mode={mode} setMode={setMode} starter={hint?coach.start:undefined} onHint={()=>prompt(true)}
        onCompare={compare} onChoices={()=>{stopAll();offer(true)}} busy={busy} lock={lock}/>)}
    </>}
  </section>;
}

function Workbook({topic,scene}:{topic:TransferTopic;scene?:string}){
  const {page,number}=sheetLocation(topic,scene);
  const href=asset(sheetFile);
  return <div className="reply-workbook">
    <a className="workbook-open" href={href+'#page='+page} target="_blank" rel="noopener">
      <Icon name="pdf" size={21}/><span>ใบฝึก A4 · {number?'ข้อ '+number+' หน้า '+page:topic==='all'?'ครบ '+sheetPages+' หน้า':'เริ่มหน้า '+page}
        <small>กรอกใน PDF · สแกน QR เพื่อฟัง</small></span>
    </a>
    <a className="workbook-save" href={href} download="Early-Bird-Denali.pdf" aria-label="ดาวน์โหลดใบฝึก A4 ทั้งเล่ม" title="ดาวน์โหลดทั้งเล่ม">
      <Icon name="download" size={19}/>
    </a>
  </div>;
}

function Introduction({begin,audio,member,target,mode,setMode}:{
  mode:ReplyMode;setMode:(next:ReplyMode)=>void;
  begin:(ids:string[],size:number)=>void;audio:ReturnType<typeof useGuestDownload>;
  member:string|null;target?:string;
}){
  const {p}=useStore();
  const {online,complete,checked,hasDialogs}=audio;
  const day=useStudyDay();
  const [topic,select]=useState<TransferTopic>('all');
  const saved=new Set(guestWords(p,day).all.map(w=>w.scene!));
  const order=transferOrder(p,target,day);
  const recent=recentScenes(member,day);
  const active=topic==='saved'&&!saved.size?'all':topic;
  const {ids,done,total}=topicQueue(order,saved,active,recent,active==='all'?target:undefined);
  const count=Math.min(3,ids.length);
  const own=mode!=='pick';
  return <section className="camp-paper day-builder transfer-intro">
    <DinerHeader pose="listen">
      <span className="day-eyebrow">DENALI · PRACTICE</span>
      <h1>วลีเดิม เรื่องใหม่</h1>
      <p>{active==='all'?(own?'ฟังแล้วตอบด้วยคำของคุณ':'ฟังแล้วเลือกคำตอบ'):transferTopics[active]}</p>
      <small>{total} สถานการณ์ · ไม่ต้องใช้ไมค์</small>
    </DinerHeader>
    <div className="day-chips own-select" role="group" aria-label="รูปแบบการฝึก">
      <button aria-pressed={!own} onClick={()=>setMode('pick')}><Icon name="check" size={17}/>เลือกคำตอบ</button>
      <button aria-pressed={own} onClick={()=>{if(!own)setMode('speak')}}><Icon name="speech" size={17}/>ลองตอบเอง</button>
    </div>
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
      <p>{own?'พูดเองหรือพิมพ์ แล้วเทียบใจความกับตัวอย่าง ถ้าเปิดไมค์จะอัดไว้ฟังเฉพาะข้อนั้น':'ลองตอบในใจแล้วเลือกประโยคภาษาอังกฤษ หลังตอบจะมีเสียงตัวอย่างและคำอธิบายให้อ่าน'}</p>
      <small>{own?'ขอคำขึ้นต้น ดูตัวเลือก ฟังซ้ำ หรือเปิดประโยคได้':'ฟังซ้ำหรือเปิดประโยคได้'} ระบบจะแยกข้อที่ใช้ตัวช่วยให้ซ้อมซ้ำ โดยไม่เปลี่ยนวันทวนหรือ XP</small>
      {!online&&checked&&!complete&&<small>{hasDialogs?'ตอนนี้ฟังคำตอบแบบแรกได้ ส่วนอีกสำนวนเปิดอ่านได้เลย':'ถ้ายังไม่ได้เก็บเสียงชุดใหม่ กดเปิดประโยคเพื่ออ่านแทนได้'}</small>}
    </div>
    {online&&<Workbook topic={active} scene={active==='saved'?ids[0]:active==='all'?target:undefined}/>}
  </section>;
}

export default function ReplyChallenge({initial,own}:{initial?:string;own:boolean}){
  const member=useMemberKey();
  return <PracticeSession key={member??'pending'} member={member} initial={initial} own={own}/>;
}

function PracticeSession({initial,member,own}:{initial?:string;member:string|null;own:boolean}){
  const [mode,setMode]=useState<ReplyMode>(own?'speak':'pick');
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
  const missed=round?.answers.filter(t=>retryReply(t.mark)).map(t=>t.id)??[];
  const counts=transferSummary(round?.answers.map(t=>t.mark)??[]);
  const left=round?.next.length??0;
  return <div className="camp-page day-page transfer-page">
    {!round?<Introduction begin={begin} audio={audio} member={member} target={target} mode={mode} setMode={setMode}/>:now?
      <Exchange audio={audio} member={member} mode={mode} setMode={setMode} key={now.source.scene} pair={now} step={index} total={round.ids.length} retry={round.retry}
        advance={result=>advance({...round,answers:[...round.answers,result]})}/>:<>
      <section className="camp-paper day-builder transfer-end">
        <DinerHeader pose={missed.length?'read':'win'}>
          <span className="day-eyebrow">DENALI · PRACTICE</span>
          <h1>{round.retry?'จบรอบฝึกซ้ำ':'จบรอบแล้ว'}</h1>
          <p>ลองตอบแล้ว {index} ข้อ</p>
          <small>วันทวนและ XP คงเดิม</small>
        </DinerHeader>
        <ul aria-label="ผลรอบนี้">
          {marks.map(key=>counts[key]?
            <li key={key}>{replyLabels[key]} <b>{counts[key]}</b></li>:null)}
        </ul>
        <div className="day-actions">
          {!!missed.length&&<button data-start-audio className="camp-action" onClick={()=>advance({...round,ids:missed,answers:[],retry:true})}>
            ซ้อมข้อที่ยังติด {missed.length} ข้อ</button>}
          {mode==='pick'&&!missed.length&&<button data-start-audio className="camp-quiet" onClick={()=>{
            setMode('speak');advance({...round,answers:[],retry:true});
          }}>ลองตอบเองรอบนี้</button>}
          {!!left&&<button data-start-audio className={missed.length?'camp-quiet':'camp-action'} onClick={()=>begin(round.next,3)}>เรื่องถัดไป {Math.min(left,3)} ข้อ</button>}
        </div>
        <button className="camp-link" onClick={()=>advance()}><Icon name="left" size={16}/>เลือกหมวดอื่น</button>
      </section>
      <section className="camp-paper day-block">
        <h2>วลีในรอบนี้</h2>
        {round.answers.map(({id,mark})=>{
          const {source,line,reply,coach}=encounter(id)!;
          return <details key={id} className="transfer-source">
            <summary><b lang="en">{source.word}</b> · {replyLabels[mark]}</summary>
            <p lang="en">{line}</p>{audio.canPlay(transferAudio(id,'line'))&&<Listen recordingOnly line={line} src={transferAudio(id,'line')} title="ฟังอีกครั้ง"/>}
            <p lang="en">{reply}</p>{audio.canPlay(transferAudio(id,'reply'))&&<Listen recordingOnly line={reply} src={transferAudio(id,'reply')} title="ฟังตัวอย่างตอบ"/>}
            <p lang="en">{coach.another}</p>{audio.canPlay(transferAudio(id,'another'))&&<Listen recordingOnly line={coach.another} src={transferAudio(id,'another')} title="ฟังอีกสำนวน"/>}
            {audio.online&&<Workbook topic="all" scene={id}/>}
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
