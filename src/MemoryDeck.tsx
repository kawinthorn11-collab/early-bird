import {useStudyDay} from './useStudyDay';
import {useEffect,useRef,useState} from 'react';
import {go,scrollStudy} from './ui';
import {Icon} from './Icon';
import {DinerHeader} from './DinerHeader';
import {Listen} from './Listen';
import {VoiceTry,type SpokenClip} from './VoiceTry';
import {useStore} from './store';
import {savedWords,saveWord,exampleKey,hideRepeatedAnswer} from './reading';
import {guestAudio,guestWords,restaurantPhrases} from './guestWords';
import {useOnline} from './connection';
import {normalize} from './answerTools';
import {wordPriority,steps,memoryStep,transferCheck,estimateRecall} from './wordMemory';
import {wordQuestion,finishWord,starterWords} from './wordRound';
import {thaiDate,todayISO} from './dates';
import {stopAll,sfx} from './audio';
import type {BookWord} from './types';
import './day.css';
import './memory.css';

const prompts={meaning:'ความหมายไหนตรงกับคำนี้',context:'เติมคำจากประโยคที่เคยเจอ',recall:'นึกคำหรือวลีที่หายไป',use:'ลองใช้คำนี้ในเรื่องของคุณ',rate:'ทวนคำนี้'};
function showDay(d:string){return d<=todayISO()?'วันนี้':thaiDate(d,false)}
type AudioSource=Pick<typeof import('./wordAudio'),'cardWord'|'cardRange'|'cardDefinition'|'cardAudio'>;
function Play({card:w,source}:{card:BookWord;source:AudioSource}){
  const restaurant=source===guestAudio;
  const {cardWord,cardRange,cardDefinition,cardAudio}=source;
  return <div className="day-listen">
    {!restaurant&&<Listen line={w.word} src={cardWord(w)} title="ฟังคำ"/>}
    <Listen recordingOnly={restaurant} line={w.sentence} src={cardAudio(w)} range={cardRange(w)} title="ฟังประโยค"/>
    <Listen recordingOnly={restaurant} line={w.meaning} src={cardDefinition(w)} title="ฟังความหมาย"/>
  </div>
}

const outcomes={first:'ตอบเองถูก',hint:'ถูกเมื่อใช้ตัวช่วย',self:'ประเมินเอง',again:'ลองอีกครั้ง',skip:'ข้าม'};
type Outcome=keyof typeof outcomes;
type Round={items:BookWord[];warm:boolean;answers:Outcome[]};

function Turn({w,warm,index,total,next,source}:{w:BookWord;warm:boolean;index:number;total:number;next:(outcome:Outcome)=>void;source:AudioSource}){
  const restaurant=source===guestAudio;
  const {cardWord,cardRange,cardAudio}=source;
  const {p,update}=useStore();
  const [q]=useState(()=>wordQuestion(w,todayISO()+exampleKey(w)+Math.random(),restaurant?restaurantPhrases:undefined));
  const [heard,finish]=useState(false),[text,read]=useState(false);
  const played=useRef(0);
  const [answer,type]=useState(''),[hint,reveal]=useState(false),[scored,score]=useState<boolean>();
  const [saved,save]=useState(false),[check,show]=useState(false);
  const [clip,record]=useState<SpokenClip>(),[busy,lock]=useState(false);
  const note=useRef<HTMLDivElement>(null);
  const graded=scored!==undefined,use=q.method==='use',meaning=q.method==='meaning',recall=q.method==='recall';
  const hearFirst=restaurant&&meaning;
  const open=!hearFirst||heard||text;
  const issue=use?transferCheck(w,answer):'';
  const changed=p.bookWords?.[exampleKey(w)];
  const current=changed&&'word' in changed&&changed.saved===w.saved?changed:null;
  const stale=!current||current.meaning!==w.meaning||current.word!==w.word||current.sentence!==w.sentence||(!warm&&(current.due>todayISO()||current.memory?.last===todayISO()));
  useEffect(()=>{if(graded)note.current?.focus()},[graded]);
  const submit=(ok:boolean)=>{
    if(graded||busy||!open)return;
    stopAll();score(ok);sfx(ok?'ok':'no');
    if(!warm&&!stale)update(d=>finishWord(d,w,q.method,ok,hint,saved?answer:undefined));
  };
  return <section className="camp-paper day-round memory-turn">
    <label className="day-track">
      {warm?'ฝึกเพิ่ม':'ทวนตามนัด'} · {index+1} / {total}
      <progress value={index+Number(graded)} max={total}/>
    </label>
    {!graded&&stale?<><p>คำนี้มีการแก้ไขหรือทวนจากที่อื่นแล้ว ลองคำถัดไปได้เลย</p><button className="camp-action" onClick={()=>next('skip')}>ถัดไป</button></>:
    graded?<div className="day-feedback" tabIndex={-1} ref={note} data-mark={scored?'yes':'no'}>
      <strong>{scored?use?'ลองใช้ในสถานการณ์ใหม่แล้ว':hint?'ถูกแล้ว รอบหน้าลองนึกเอง':'ถูกต้อง':recall&&answer?'วลีในต้นฉบับคือ':'ลองฟังอีกครั้ง แล้วพูดตาม'}</strong>
      <h1 lang="en">{w.word}</h1>
      <p lang="en">{w.meaning}</p><blockquote className="day-model" lang="en">{w.sentence}</blockquote>
      {!!answer&&(!scored||use)&&<p><span>คำตอบของคุณ</span> · <span lang="en">{answer}</span></p>}
      <Play card={w} source={source}/>
      <small>{warm?'ฝึกเพิ่มได้เสมอ วันทวนและ XP คงเดิม':current?steps[memoryStep(current)][1]+' · ทวนอีกครั้ง '+showDay(current.due):'คำนี้ถูกลบไปแล้ว'}</small>
      <button className="camp-action" onClick={()=>next(!scored?'again':use?'self':hint?'hint':'first')}>{index+1===total?'ดูผลรอบนี้':'คำถัดไป'}<Icon name="next" size={17}/></button>
    </div>:<>
      <div className="day-prompt">
        {hearFirst?<div className="phrase-recall">
          <span className="day-eyebrow">ฟังประโยคก่อนเลือกความหมาย</span>
          <h1>{open?<span lang="en">{w.word}</span>:'จำวลีที่ได้ยินได้ไหม'}</h1>
          <div className="day-listen">
            <Listen recordingOnly line={w.sentence} src={cardAudio(w)} title={heard?'ฟังซ้ำ':'ฟังประโยค'}
              playOnOpen={!!navigator.userActivation?.isActive}
              onListen={()=>{played.current++;if(played.current>1)reveal(true)}} onEnded={()=>finish(true)}/>
            {!text&&<button className="camp-link" onClick={()=>{stopAll();read(true);reveal(true)}}>เปิดประโยค</button>}
          </div>
          {text?<blockquote lang="en">{w.sentence}</blockquote>:<small role="status">{hint?'ฟังซ้ำแล้ว ลองจับวลีด้วยตัวเองก่อนเปิดประโยค':'ฟังซ้ำหรือเปิดประโยคได้ ระบบจะนับว่าใช้ตัวช่วย'}</small>}
        </div>:<>
          <span className="day-eyebrow">{prompts[q.method]}</span>
          <h1 lang="en">{meaning||use?w.word:q.prompt||'Which word fits this meaning?'}</h1>
          {meaning?<Listen line={w.word} src={cardWord(w)} title="ฟังคำ"/>:
            <p lang="en">{use?w.meaning:hideRepeatedAnswer(w.meaning,w.word)}</p>}
          {hint&&<p lang="en">{w.sentence}</p>}
        </>}
      </div>
      {open&&<>
      {q.choices.length>1?<div className="day-choices">{q.choices.map((a,i)=><button key={a} onClick={()=>{type(a);submit(a===q.answer)}} lang="en">
        <span>{'ABC'[i]}</span>{a}
      </button>)}</div>:
        <div className="day-input">
          <label htmlFor="memory-answer">{use?'แต่งประโยคใหม่อย่างน้อย 4 คำ':restaurant?'พิมพ์คำหรือวลีเดิมจากต้นฉบับ':'พิมพ์คำตอบภาษาอังกฤษ'}</label>
          <textarea lang="en" id="memory-answer" rows={use?3:1} autoComplete="off" autoCapitalize="none" spellCheck={false} autoCorrect="off"
            maxLength={280} value={answer} onChange={e=>{type(e.target.value);show(false);save(false)}} onKeyDown={e=>{
              if(recall&&e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();if(answer.trim())submit(normalize(answer)===normalize(q.answer))}
            }}/>
          {use&&<>
            {issue&&answer.trim()&&<small>{issue}</small>}
            <VoiceTry clip={clip} onClip={record} onBusy={lock}/>
            {check&&<div className="day-notes">
              <p>ลองเทียบกับต้นฉบับ</p><strong lang="en">{w.sentence}</strong>
              <p>ระบบตรวจคำและความยาวแล้ว คุณใช้คำนี้ในความหมายเดียวกันไหม</p>
              {!warm&&<label><input type="checkbox" checked={saved} onChange={e=>save(e.target.checked)}/> {w.own?'แทนที่ประโยคเก่าในสมุดศัพท์':'เก็บประโยคนี้ลงสมุดศัพท์'}</label>}
            </div>}
          </>}
          <button className="camp-action" disabled={busy||!!issue||!answer.trim()} onClick={()=>{
            if(use&&!check){show(true);return}submit(use||normalize(answer)===normalize(q.answer));
          }}>{use?check?'ใช่ ฉันใช้ความหมายนี้':'เทียบประโยค':'ตรวจคำตอบ'}</button>
        </div>}
      <div className="day-actions">
        {!meaning&&!use&&!hint&&<button className="camp-quiet" onClick={()=>reveal(true)}>ขอคำใบ้</button>}
        {hint&&!hearFirst&&<Listen recordingOnly={restaurant} line={w.sentence} src={cardAudio(w)} range={cardRange(w)} title="ฟังประโยค"/>}
        <button className="camp-link" disabled={busy} onClick={()=>submit(false)}>{use?'ยังไม่แน่ใจ':'นึกไม่ออก'}</button>
      </div>
      </>}
    </>}
  </section>;
}

export default function MemoryDeck({source=guestAudio}:{source?:AudioSource}){
  const restaurant=source===guestAudio;
  const online=useOnline();
  const {p,update}=useStore();
  const [run,change]=useState<Round>();
  const [browse,toggle]=useState(false);
  const [filter,select]=useState(-1);
  const day=useStudyDay();
  const guest=guestWords(p,day);
  const all=restaurant?guest.all:savedWords(p).sort(wordPriority);
  const due=restaurant?guest.due:all.filter(w=>w.due<=day&&w.memory?.last!==day);
  const warm=!due.length;
  const batch=(warm?all:due).slice(0,5);
  const index=run?.answers.length??0;
  const now=run?.items[index];
  const prep=(next?:typeof run)=>{stopAll();change(next);toggle(false);scrollStudy()};
  const selected=all.filter(w=>filter<0||memoryStep(w)===filter);
  const [limit,expand]=useState(12);
  const rows=run?run.items.flatMap(w=>{
    const saved=p.bookWords?.[exampleKey(w)];
    return saved&&'word' in saved&&saved.saved===w.saved&&(!restaurant||guest.all.includes(saved))?[saved]:[];
  }):selected.slice(0,limit);
  return <div className="camp-page day-page memory-page">
    <header className="camp-row">
      <button className="camp-link" onClick={()=>now?prep():go(restaurant?'/session/voices':'/words')}><Icon name="left"/>{now?'พักรอบนี้':restaurant?'ฟังลูกค้า':'สมุดศัพท์'}</button>
      {restaurant?online&&<a className="camp-link" href="#/memory">ทวนทุกหมวด <Icon name="next" size={17}/></a>:
        <button className="camp-link" onClick={()=>go('/books')}>หาคำจากหนังสือ<Icon name="next" size={17}/></button>}
    </header>
    {run&&now?<Turn source={source} key={exampleKey(now)} w={now} warm={run.warm} index={index} total={run.items.length} next={answer=>prep({...run,answers:[...run.answers,answer]})}/>:<>
      <section className="camp-paper day-builder memory-start">
        {restaurant?<DinerHeader pose={run?'win':'read'}>
          <span className="day-eyebrow">DENALI · วลีที่เก็บจากร้าน</span>
          <h1>{run?'จบรอบแล้ว':!all.length?'เก็บวลีแรกจากร้าน':warm?'ทวนครบแล้ววันนี้':'ถึงคิวทวน '+due.length+' คำ'}</h1>
          <p>{run?run.warm?'วันทวนและ XP คงเดิม':warm?'ทวนครบแล้วสำหรับวันนี้':'ยังเหลืออีก '+due.length+' คำ':
            !all.length?'ฟังลูกค้าแล้วกด “เก็บ” ที่วลีหลังตอบคำถาม':warm?'นัดถัดไป '+showDay(all[0].due):
            'ฟังและนึกความหมาย แล้วลองใช้เองทีละคำ'}</p>
          {!run&&!!all.length&&<small>{warm?'ฝึกเพิ่มได้โดยคงวันทวนเดิม':'รอบละไม่เกิน 5 คำ · ไม่ต้องใช้ไมค์'}</small>}
        </DinerHeader>:<header><div>
          <span className="day-eyebrow">WORD MEMORY · ENGLISH TO ENGLISH</span>
          <h1>{run?'จบรอบแล้ว':!all.length?'เริ่มจาก 3 คำแรก':warm?'ทวนครบแล้ววันนี้':'ถึงคิวทวน '+due.length+' คำ'}</h1>
          <p>{run?run.warm?'รอบฝึกเพิ่มเติมคงวันทวนเดิม':'ดูวันทวนแยกตามคำด้านล่าง':
            !all.length?'ลองเก็บคำจากบทเรียนแรก แล้วฝึกจับคู่ความหมาย':warm?'นัดถัดไป '+showDay(all[0].due)+' · ฝึกเพิ่มได้โดยคงวันทวนและ XP เดิม':
            'ทวนครั้งละไม่เกิน 5 คำ เริ่มจากจำความหมายไปจนถึงแต่งประโยคเอง'}</p>
        </div></header>}
        {run&&<ul className="memory-outcomes" aria-label="ผลการทวนรอบนี้">
          {Object.entries(outcomes).map(([key,label])=>{
            const count=run.answers.filter(a=>a===key).length;
            return count?<li key={key}>{label} <b>{count}</b></li>:null;
          })}
        </ul>}
        {restaurant&&!all.length?<a className="camp-action" href="#/session/voices">ไปฟังลูกค้า</a>:!all.length?<><div className="day-notes">{starterWords.map(w=><span lang="en" key={w.lesson}>{w.word}</span>)}</div>
          <button className="camp-action" onClick={()=>update(d=>starterWords.forEach(w=>saveWord(d,w)))}>เก็บ 3 คำลงสมุด</button></>:
        <div className="day-actions">
          {(!run||!warm)&&<button className="camp-action" onClick={()=>prep({items:batch,warm,answers:[]})}>
            {warm?'ฝึกเพิ่ม':run?'ทวนต่อ':'เริ่มทวน'} {batch.length} คำ<Icon name="next" size={17}/>
          </button>}
          {run&&<button className="camp-quiet" onClick={()=>prep()}>ดูภาพรวม</button>}
        </div>}
        {restaurant&&<a className="guest-notebook" href={'#/memory/guests/try'+(run&&rows[0]?.scene?'/'+rows[0].scene:'')}>
          <Icon name="speech" size={18}/><span>วลีเดิม เรื่องใหม่</span><small>ฝึกตอบ</small><Icon name="next" size={16}/>
        </a>}
        {!restaurant&&!run&&!!guest.all.length&&<a className="camp-link" href="#/memory/guests">
          <Icon name="headset" size={17}/>เฉพาะวลีจากร้าน · {guest.all.length} คำ <Icon name="next" size={16}/>
        </a>}
      </section>
      {restaurant&&!!all.length&&!run&&<button className="camp-quiet memory-browse" aria-expanded={browse} onClick={()=>toggle(!browse)}>
        <Icon name="save" size={17}/>{browse?'ซ่อนรายการ':'ดูขั้นความจำและรายการ'} · {all.length} คำ
      </button>}
      {!!all.length&&(!restaurant||browse)&&!run&&<section className="camp-paper day-block">
        <header className="camp-row"><h2>ความจำของฉัน</h2><button className="camp-link" onClick={()=>select(-1)}>ทั้งหมด {all.length}</button></header>
        <div className="memory-steps">{steps.map(([name,label],i)=><button key={i} aria-pressed={filter===i} onClick={()=>select(filter===i?-1:i)}>
          <b>{all.filter(w=>memoryStep(w)===i).length}</b><strong lang="en">{name}</strong><small>{label}</small>
        </button>)}</div>
        <details className="day-ai">
          <summary>วันทวนกับขั้นความจำคิดอย่างไร</summary>
          <p>FSRS ใช้ประวัติการทวนและความยากของแต่ละความหมายเพื่อปรับวันนัด ถ้าใช้ตัวช่วย จะนัดพรุ่งนี้ให้ลองใหม่ก่อนเลื่อนขั้น เมื่อใช้ได้คล่องจะเว้นนานขึ้น</p>
          <p>ขั้นสุดท้ายต้องลองแต่งประโยคและประเมินตัวเอง จากนั้นนึกคำเองได้อีกครั้งหลังเว้นอย่างน้อย 7 วัน ค่าความจำเป็นการประมาณตามประวัติของคุณ</p>
        </details>
      </section>}
      {!!all.length&&(!restaurant||run||browse)&&<section className="camp-paper day-block memory-rows">
        <h2>{run?'คำในรอบนี้':filter===-1?'นัดทวนเรียงตามวัน':steps[filter][1]}</h2>
        {rows.map(w=>{
          const estimate=estimateRecall(w.memory);
          return <details key={exampleKey(w)}>
            <summary><div><strong lang="en">{w.word}</strong><small>{steps[memoryStep(w)][1]}</small></div><span>{showDay(w.due)}</span></summary>
            <div className="day-block">
              <p lang="en">{w.meaning}</p><blockquote lang="en">{w.sentence}</blockquote>
              <Play card={w} source={source}/>
              {estimate!=null&&<small>โอกาสที่ยังจำได้โดยประมาณ {estimate}%</small>}
              {restaurant&&<a className="guest-lab" href={'#/memory/guests/try/'+w.scene}><Icon name="speech" size={17}/>ลองใช้วลีนี้ในเรื่องใหม่<Icon name="next" size={16}/></a>}
              {!run&&<button className="camp-quiet" onClick={()=>prep({items:[w],warm:true,answers:[]})}>ซ้อมคำนี้โดยคงวันทวนเดิม</button>}
            </div>
          </details>
        })}
        {!rows.length&&<small>ยังไม่มีคำในขั้นนี้</small>}
        {!run&&selected.length>limit&&(restaurant?
          <button className="camp-link" onClick={()=>expand(n=>n+12)}>ดูวลีเพิ่ม</button>:<button className="camp-link" onClick={()=>go('/words')}>ค้นคำอื่นในสมุดศัพท์</button>)}
      </section>}
    </>}
  </div>;
}
