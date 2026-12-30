import {useEffect,useRef,useState} from 'react';
import {go,scrollStudy} from './ui';
import {Icon} from './Icon';
import {Listen} from './Listen';
import {VoiceTry,type SpokenClip} from './VoiceTry';
import {useStore} from './store';
import {savedWords,saveWord,exampleKey,hideRepeatedAnswer} from './reading';
import {cardAudio,cardRange,cardWord,cardDefinition} from './wordAudio';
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
function Play({card:w}:{card:BookWord}){
  return <div className="day-listen">
    <Listen line={w.word} src={cardWord(w)} title="ฟังคำ"/>
    <Listen line={w.sentence} src={cardAudio(w)} range={cardRange(w)} title="ฟังประโยค"/>
    <Listen line={w.meaning} src={cardDefinition(w)} title="ฟังความหมาย"/>
  </div>
}

function Turn({w,warm,index,total,next}:{w:BookWord;warm:boolean;index:number;total:number;next:()=>void}){
  const {p,update}=useStore();
  const [q]=useState(()=>wordQuestion(w,todayISO()+exampleKey(w)+Math.random()));
  const [answer,type]=useState(''),[hint,reveal]=useState(false),[scored,score]=useState<boolean>();
  const [saved,save]=useState(false),[check,show]=useState(false);
  const [clip,record]=useState<SpokenClip>(),[busy,lock]=useState(false);
  const note=useRef<HTMLDivElement>(null);
  const graded=scored!==undefined,use=q.method==='use',meaning=q.method==='meaning',recall=q.method==='recall';
  const issue=use?transferCheck(w,answer):'';
  const changed=p.bookWords?.[exampleKey(w)];
  const current=changed&&'word' in changed&&changed.saved===w.saved?changed:null;
  const stale=!current||current.meaning!==w.meaning||(!warm&&current.due>todayISO());
  useEffect(()=>{if(graded)note.current?.focus()},[graded]);
  const submit=(ok:boolean)=>{
    if(graded||busy)return;
    stopAll();score(ok);sfx(ok?'ok':'no');
    if(!warm&&!stale)update(d=>finishWord(d,w,q.method,ok,hint,saved?answer:undefined));
  };
  return <section className="camp-paper day-round memory-turn">
    <label className="day-track">
      {warm?'ฝึกเพิ่ม':'ทวนตามนัด'} · {index+1} / {total}
      <progress value={index+Number(graded)} max={total}/>
    </label>
    {!graded&&stale?<><p>คำนี้มีการแก้ไขหรือทวนจากที่อื่นแล้ว ลองคำถัดไปได้เลย</p><button className="camp-action" onClick={next}>ถัดไป</button></>:
    graded?<div className="day-feedback" tabIndex={-1} ref={note} data-mark={scored?'yes':'no'}>
      <strong>{scored?use?'ลองใช้ในสถานการณ์ใหม่แล้ว':hint?'ถูกแล้ว รอบหน้าลองนึกเอง':'ถูกต้อง':'ลองฟังอีกครั้ง แล้วพูดตาม'}</strong>
      <h1 lang="en">{w.word}</h1>
      <p lang="en">{w.meaning}</p><blockquote className="day-model" lang="en">{w.sentence}</blockquote>
      {!!answer&&(!scored||use)&&<p><span>คำตอบของคุณ</span> · <span lang="en">{answer}</span></p>}
      <Play card={w}/>
      <small>{warm?'ฝึกเพิ่มได้เสมอ วันทวนและ XP คงเดิม':current?steps[memoryStep(current)][1]+' · ทวนอีกครั้ง '+showDay(current.due):'คำนี้ถูกลบไปแล้ว'}</small>
      <button className="camp-action" onClick={next}>{index+1===total?'ดูผลรอบนี้':'คำถัดไป'}<Icon name="next" size={17}/></button>
    </div>:<>
      <div className="day-prompt">
        <span className="day-eyebrow">{prompts[q.method]}</span>
        <h1 lang="en">{meaning||use?w.word:q.prompt||'Which word fits this meaning?'}</h1>
        {meaning?<Listen line={w.word} src={cardWord(w)} title="ฟังคำ"/>:
          <p lang="en">{use?w.meaning:hideRepeatedAnswer(w.meaning,w.word)}</p>}
        {hint&&<p lang="en">{w.sentence}</p>}
      </div>
      {q.choices.length>1?<div className="day-choices">{q.choices.map((a,i)=><button key={a} onClick={()=>{type(a);submit(a===q.answer)}} lang="en">
        <span>{'ABC'[i]}</span>{a}
      </button>)}</div>:
        <div className="day-input">
          <label htmlFor="memory-answer">{use?'แต่งประโยคใหม่อย่างน้อย 4 คำ':'พิมพ์คำตอบภาษาอังกฤษ'}</label>
          <textarea lang="en" id="memory-answer" rows={use?3:1} autoComplete="off" autoCapitalize="none" spellCheck={false} autoCorrect="off"
            maxLength={280} value={answer} onChange={e=>{type(e.target.value);show(false)}} onKeyDown={e=>{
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
        {hint&&<Listen line={w.sentence} src={cardAudio(w)} range={cardRange(w)} title="ฟังประโยค"/>}
        <button className="camp-link" disabled={busy} onClick={()=>submit(false)}>{use?'ยังไม่แน่ใจ':'นึกไม่ออก'}</button>
      </div>
    </>}
  </section>;
}

export default function MemoryPage(){
  const {p,update}=useStore();
  const [run,change]=useState<{items:BookWord[];warm:boolean;index:number}>();
  const [filter,select]=useState(-1);
  const day=todayISO();
  const all=savedWords(p).sort(wordPriority);
  const due=all.filter(w=>w.due<=day&&w.memory?.last!==day);
  const warm=!due.length;
  const batch=(warm?all:due).slice(0,5);
  const now=run?.items[run.index];
  const prep=(next?:typeof run)=>{stopAll();change(next);scrollStudy()};
  const selected=all.filter(w=>filter<0||memoryStep(w)===filter);
  const rows=run?run.items.map(w=>p.bookWords?.[exampleKey(w)]).filter((w):w is BookWord=>!!w&&'word' in w):selected.slice(0,12);
  return <div className="camp-page day-page memory-page">
    <header className="camp-row">
      <button className="camp-link" onClick={()=>run?prep():go('/words')}><Icon name="left"/>{run?'พักรอบนี้':'สมุดศัพท์'}</button>
      <button className="camp-link" onClick={()=>go('/books')}>หาคำจากหนังสือ<Icon name="next" size={17}/></button>
    </header>
    {run&&now?<Turn key={exampleKey(now)} w={now} warm={run.warm} index={run.index} total={run.items.length} next={()=>prep({...run,index:run.index+1})}/>:<>
      <section className="camp-paper day-builder memory-start">
        <header><div>
          <span className="day-eyebrow">WORD MEMORY · ENGLISH TO ENGLISH</span>
          <h1>{run?'จบรอบแล้ว':!all.length?'เริ่มจาก 3 คำแรก':warm?'ทวนครบแล้ววันนี้':'ถึงคิวทวน '+due.length+' คำ'}</h1>
          <p>{run?run.warm?'รอบฝึกเพิ่มเติมคงวันทวนเดิม':'ดูวันทวนแยกตามคำด้านล่าง':
            !all.length?'ลองเก็บคำจากบทเรียนแรก แล้วฝึกจับคู่ความหมาย':warm?'นัดถัดไป '+showDay(all[0].due)+' · ฝึกเพิ่มได้โดยคงวันทวนและ XP เดิม':
            'ทวนครั้งละไม่เกิน 5 คำ เริ่มจากจำความหมายไปจนถึงแต่งประโยคเอง'}</p>
        </div></header>
        {!all.length?<><div className="day-notes">{starterWords.map(w=><span lang="en" key={w.lesson}>{w.word}</span>)}</div>
          <button className="camp-action" onClick={()=>update(d=>starterWords.forEach(w=>saveWord(d,w)))}>เก็บ 3 คำลงสมุด</button></>:
        <div className="day-actions">
          {(!run||!warm)&&<button className="camp-action" onClick={()=>prep({items:batch,warm,index:0})}>
            {warm?'ฝึกเพิ่ม':run?'ทวนต่อ':'เริ่มทวน'} {batch.length} คำ<Icon name="next" size={17}/>
          </button>}
          {run&&<button className="camp-quiet" onClick={()=>prep()}>ดูภาพรวม</button>}
        </div>}
      </section>
      {!!all.length&&!run&&<section className="camp-paper day-block">
        <header className="camp-row"><h2>ความจำของฉัน</h2><button className="camp-link" onClick={()=>select(-1)}>ทั้งหมด {all.length}</button></header>
        <div className="memory-steps">{steps.map(([name,label],i)=><button key={i} aria-pressed={filter===i} onClick={()=>select(filter===i?-1:i)}>
          <b>{all.filter(w=>memoryStep(w)===i).length}</b><strong lang="en">{name}</strong><small>{label}</small>
        </button>)}</div>
        <details className="day-ai">
          <summary>วันทวนกับขั้นความจำคิดอย่างไร</summary>
          <p>FSRS ใช้ประวัติการทวนและความยากของแต่ละความหมายเพื่อปรับวันนัด คำใหม่จะกลับมาให้ยืนยันก่อน และเมื่อใช้ได้คล่องจะเว้นนานขึ้น</p>
          <p>ขั้นสุดท้ายต้องลองแต่งประโยคและประเมินตัวเอง จากนั้นนึกคำเองได้อีกครั้งหลังเว้นอย่างน้อย 7 วัน ค่าความจำเป็นการประมาณตามประวัติของคุณ</p>
        </details>
      </section>}
      {!!all.length&&<section className="camp-paper day-block memory-rows">
        <h2>{run?'คำในรอบนี้':filter===-1?'นัดทวนเรียงตามวัน':steps[filter][1]}</h2>
        {rows.map(w=>{
          const estimate=estimateRecall(w.memory);
          return <details key={exampleKey(w)}>
            <summary><div><strong lang="en">{w.word}</strong><small>{steps[memoryStep(w)][1]}</small></div><span>{showDay(w.due)}</span></summary>
            <div className="day-block">
              <p lang="en">{w.meaning}</p><blockquote lang="en">{w.sentence}</blockquote>
              <Play card={w}/>
              {estimate!=null&&<small>โอกาสที่ยังจำได้โดยประมาณ {estimate}%</small>}
              {!run&&<button className="camp-quiet" onClick={()=>prep({items:[w],warm:true,index:0})}>ซ้อมคำนี้โดยคงวันทวนเดิม</button>}
            </div>
          </details>
        })}
        {!rows.length&&<small>ยังไม่มีคำในขั้นนี้</small>}
        {!run&&selected.length>12&&<button className="camp-link" onClick={()=>go('/words')}>ค้นคำอื่นในสมุดศัพท์</button>}
      </section>}
    </>}
  </div>;
}
