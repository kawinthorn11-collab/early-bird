import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CourseUnit } from './courses';
import { wordRecording, glossRecording } from './campusVoices';
import { termRecording, campusUnit } from './campusAudio';
import { meaningChoices, termsOf, nextUnseen, type CampusTerm } from './campusLexicon';
import { campusDraft, campusLabel, type CampusDraft } from './campusProgress';
import { clozeSentence, exampleKey, saveWord } from './reading';
import { Icon } from './Icon';
import { Listen } from './Listen';
import { Companion } from './Companion';
import { useStore } from './store';
import { sfx, stopAll } from './audio';
import { go, scrollStudy } from './ui';
import './campus-terms.css';

type Session={draft:CampusDraft;save:(next:CampusDraft)=>void;practice:()=>void;loading:ReactNode};
type Props={unit:CourseUnit} & ({session:Session;preview?:never}|{preview:number;session?:never});

export default function CampusTerms({unit,session,preview}:Props) {
  const {p}=useStore();
  const draft=campusDraft(p,unit.id);
  const terms=useMemo(()=>termsOf(unit),[unit]);
  const [local,setLocal]=useState({term:preview??0,learned:[] as number[]});
  const [list,open]=useState(false);
  const state=session?.draft??local;
  const i=Math.min(state.term??0,terms.length-1);
  const learned=state.learned??[];
  const ready=learned.includes(i);
  const remaining=nextUnseen(terms.length,i,learned);
  const source=campusUnit(unit.id)!;
  const setTerm=(term:number,done=learned)=>{
    if (session) session.save({...session.draft,term,learned:done});
    else setLocal({term,learned:done});
  };
  const move=(n:number)=>{
    stopAll();open(false);setTerm(n);scrollStudy();
    if (!session) {
      // A dictionary visit never moves the learner's actual course checkpoint.
      history.replaceState(history.state,'','#'+campusUnit(unit.id,n)!.path);
    }
  };
  const showAll=()=>{
    stopAll();open(!list);scrollStudy();
  };
  const previous=history.state?.ebBack;
  const back=previous==='/words'||previous==='/plan/words'?previous:'/plan/words';
  const reviewDone=remaining===undefined;
  useEffect(()=>()=>stopAll(),[]);
  return <section className="bu-terms">
    {!session && <header className="bt-heading">
      <div className="camp-row"><button className="camp-link" onClick={()=>go(back)}>
        <Icon name="previous" size={16}/>{back==='/words'?'สมุดศัพท์':'คลังศัพท์ BU'}</button>
        <small>{source.code} · หน่วย {unit.id.split('-U')[1]}</small></div>
      <h1>{unit.title_th}</h1>
    </header>}
    <div className="camp-paper bt-paper">
      <div className="camp-row bt-head">
        <h2>{list?'คำในหน่วยนี้':session?'ฟังคำในประโยค':'ลองฟังจากประโยค'}</h2>
        <button className="camp-link" onClick={showAll} aria-expanded={list}>
          <Icon name={list?'close':'layers'} size={17}/>{list?'กลับไปฟัง':'ทุกคำ · '+terms.length}
        </button>
      </div>
      {list?<ol className="bt-list">
        {terms.map(({label,entry},k)=>{
          const saved=p.bookWords?.[exampleKey(entry)];
          return <li key={k}><button aria-current={i===k?'step':undefined} onClick={()=>move(k)}>
            <span>{learned.includes(k)?<Icon name="check" size={16}/>:k+1}</span>
            <b lang="en">{label}</b>
            {saved && 'word'in saved && <span role="img" aria-label="เก็บแล้ว"><Icon name="save" size={16}/></span>}
            <Icon name="next" size={16}/>
          </button></li>;
        })}
      </ol>:<>
        <div className="bt-meter" aria-label={'คำที่ '+(i+1)+' จาก '+terms.length}>
          {terms.map((_,k)=><i key={k} data-state={k===i?'current':learned.includes(k)?'learned':undefined}/>)}
        </div>
        <TermCard terms={terms} key={i} index={i} learned={ready}
          onLearned={()=>{if(!ready)setTerm(i,[...learned,i]);}}/>
        <div className="camp-row bt-foot">
          <button className="camp-quiet" aria-label="คำก่อนหน้า" onClick={()=>move(i-1)} disabled={!i}><Icon name="previous"/></button>
          {reviewDone && session ? <button className="camp-action" disabled={!!session.loading} onClick={session.practice}>
            ไปฝึก<Icon name="next" size={17}/></button> :
            reviewDone && i===terms.length-1 ? <button className="camp-action" onClick={()=>go(back)}>
              {back==='/words'?'กลับสมุดศัพท์':'เลือกคำอื่น'}<Icon name="next" size={17}/></button> :
            <button className={ready?'camp-action':'camp-quiet'} onClick={()=>move(ready && remaining!==undefined ? remaining:(i+1)%terms.length)}>
              {ready?'คำถัดไป':'ข้ามคำนี้'}<Icon name="next" size={17}/>
            </button>}
        </div>
      </>}
    </div>
    <div className="bt-next camp-row">
      <small aria-live="polite">{reviewDone?'จับความหมายครบแล้ว':'จับความหมายได้ '+learned.length+' / '+terms.length+' คำ'}</small>
      {session ? !reviewDone || list ? <button className="camp-link" disabled={!!session.loading} onClick={session.practice}>
        ไปฝึก<Icon name="next" size={17}/></button> : null :
        <button className="camp-link" onClick={()=>go(source.path)}>
          {draft?'เรียนต่อ · '+campusLabel(draft):'เปิดหน่วยนี้'}<Icon name="next" size={16}/>
        </button>}
    </div>
    {session?.loading}
  </section>;
}

function TermCard({terms,index,learned,onLearned}:{
  terms:CampusTerm[];index:number;learned:boolean;onLearned:()=>void;
}) {
  const {p,update}=useStore();
  const {label,entry,thai}=terms[index];
  const {sentence,meaning,word}=entry;
  const saved=p.bookWords?.[exampleKey(entry)];
  const kept=!!saved && 'word' in saved;
  const cloze=clozeSentence(sentence,word);
  const [choices]=useState(()=>meaningChoices(terms,index));
  const [heard,setHeard]=useState(false);
  const [read,setRead]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [misses,setMisses]=useState<string[]>([]);
  const [retry,setRetry]=useState(false);
  const [shown,setShown]=useState(false);
  const result=useRef<HTMLDivElement>(null);
  const solved=learned && !retry;
  const reveal=solved || shown;
  const canPlay=heard || read || !!misses.length;
  const audio={line:sentence,src:termRecording(sentence),
    onListen:()=>setPlaying(true),onEnded:()=>{setPlaying(false);setHeard(true);},
    onUnavailable:()=>{setPlaying(false);setRead(true);}};
  useEffect(()=>{
    const reset=()=>setPlaying(false);
    addEventListener('eb-listen',reset);
    return ()=>{removeEventListener('eb-listen',reset);stopAll();};
  },[]);
  useLayoutEffect(()=>{
    if (!reveal || !result.current) return;
    result.current.focus({preventScroll:true});
    result.current.scrollIntoView({block:'nearest',behavior:'instant'});
  },[reveal]);
  const pick=(choice:string)=>{
    if (!canPlay || reveal || misses.includes(choice)) return;
    dispatchEvent(new Event('eb-listen'));stopAll();
    if (choice===meaning) {sfx('ok');setRetry(false);onLearned();}
    else {sfx('no');setMisses(v=>[...v,choice]);setRead(true);}
  };
  const reset=()=>{
    stopAll();setRetry(true);setShown(false);setRead(false);setMisses([]);setHeard(false);setPlaying(false);scrollStudy();
  };
  return <>
    <div className="bt-focus">
      <div className="bt-word">
        <small>คำที่ {index+1} / {terms.length}</small>
        <h3 lang="en">{label}</h3>
      </div>
      <Companion pose={solved?'win':playing?'listen':misses.length?'read':'hello'} size={105}/>
      <div className="bu-audio">
        <Listen {...audio} title={heard?'ฟังซ้ำ':'ฟังประโยค'}/>
        <Listen {...audio} slow title="ฟังช้า"/>
      </div>
    </div>
    {!reveal && <div className="camp-row bt-help">
      <button className="camp-link" onClick={()=>setRead(v=>!v)} aria-expanded={read}><Icon name="book" size={15}/>{read?'ซ่อนประโยค':'เปิดประโยค'}</button>
      <button className="camp-link" onClick={()=>setShown(true)}>ดูความหมาย</button>
    </div>}
    {(read||reveal) && <p className="bu-transcript" lang="en">{cloze?
      <>{cloze.before}<mark>{cloze.match}</mark>{cloze.after}</>:sentence}</p>}
    {reveal?<div className="bt-result" ref={result} tabIndex={-1}>
      <div className="bt-definition">
        <strong>{solved?<><Icon name="check" size={16}/>เข้าใจคำนี้แล้ว</>:'ความหมาย'}</strong>
        <p lang="en">{meaning}</p>
        <details><summary>ดูคำแปลไทย</summary><p>{thai}</p></details>
      </div>
      <div className="camp-row bt-tools">
        <button className="camp-quiet" onClick={()=>update(pp=>saveWord(pp,entry))} disabled={kept}>
          <Icon name={kept?'check':'save'} size={17}/>{kept?'เก็บแล้ว':'เก็บคำ'}</button>
        <Listen line={word} src={wordRecording(word,sentence)} title="ฟังคำ"/>
        <Listen line={meaning} src={glossRecording(meaning)} title="ฟังความหมาย"/>
        <button className="camp-link" onClick={reset}>{solved?'ลองอีกที':'ลองตอบ'}</button>
      </div>
    </div>: canPlay?<div className="bu-listen-choices">
      <h3 lang="en">What does “{word}” mean here?</h3>
      {!!misses.length && <p className="bt-tip" role="status">ลองฟังซ้ำแล้วดูคำรอบ ๆ <b lang="en">{word}</b></p>}
      {choices.map((choice,i)=><button key={i} disabled={misses.includes(choice)} onClick={()=>pick(choice)} lang="en">
        <span>{misses.includes(choice)?<Icon name="close" size={15}/>:String.fromCharCode(65+i)}</span>{choice}
      </button>)}
    </div>:<p className="bu-note bt-tip">ฟังให้จบหรือเปิดประโยค แล้วลองเดาความหมายเป็นภาษาอังกฤษ</p>}
  </>;
}
