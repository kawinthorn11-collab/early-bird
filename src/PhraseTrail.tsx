import { completedSets, nextSet, dailyPhraseKey, phraseXP, roundKey } from './phraseSets';
import { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from './audio';
import { bookFile } from './bookCatalog';
import { Companion } from './Companion';
import { todayISO } from './dates';
import { Echo, hush } from './Echo';
import { Icon } from './Icon';
import { Listen } from './Listen';
import type { listeningIndex } from './listeningSearch';
import {
  buildPhraseRounds, finishPhraseRound, phraseOptions,
  type Answer, type PhraseRound, type Prompt,
} from './phraseRounds';
import { bookMeanings, bookUrl, hideRepeatedAnswer, saveWord } from './reading';
import { StoryCredit } from './StoryCredit';
import { excerptText } from './storyTiming';
import { useStore } from './store';
import { celebrate, listState, openFromList, scrollStudy } from './ui';
import { cardDefinition, cardWord } from './wordAudio';
import './phrase-trail.css';

type Run={id:string; answers:Answer[]; revealed:boolean; bonus:boolean};
const fresh=(id:string):Run=>({id,answers:[],revealed:false,bonus:false});
const audioFor=({source:s}:Prompt)=>({line:s.line,src:'books/'+s.book.id+'/'+s.page+'.webm',range:s.range});

function Excerpt({item}:{item:Prompt}) {
  const {entry,start,end}=item;
  const text=excerptText(entry.sentence);
  const offset=entry.sentence.startsWith(text)?0:1;
  return <p lang="en" className="trail-line">{text.slice(0,start-offset)}<mark>{entry.word}</mark>{text.slice(end-offset)}</p>;
}

function PromptCard({item,rounds,round,solve}:{
  item:Prompt;rounds:PhraseRound[];round:PhraseRound;solve:(answer:Answer)=>void;
}) {
  const [options]=useState(()=>phraseOptions(rounds,round,item));
  const [heard,unlock]=useState(false);
  const [clue,showClue]=useState(false);
  const [missed,miss]=useState<string[]>([]);
  const [failed,fail]=useState(false);
  const [broken,hideImage]=useState(false);
  const {book,page,edition}=item.source;
  const audio={...audioFor(item),onEnded:()=>{unlock(true);fail(false);},onUnavailable:()=>fail(true)};
  const open=heard || clue;
  const masked=hideRepeatedAnswer(excerptText(item.entry.sentence),item.entry.word);
  const hasContext=/[a-zé0-9]/i.test(masked);
  const answers=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (open) answers.current?.scrollIntoView({block:'nearest',behavior:'instant'});
  },[open,clue]);
  const pick=(phrase:string)=>{
    if (!open || missed.includes(phrase)) return;
    hush();
    if (phrase!==item.label) {
      sfx('no');
      miss(v=>[...v,phrase]);
      return;
    }
    sfx('ok');
    solve({phrase,method:!heard?'read':clue||missed.length?'help':'heard'});
  };
  return <section className="trail-question camp-paper">
    <div className="trail-scene">
      {broken?<Companion pose="listen" size={136}/>:
        <img key={book.id+page} src={bookFile(book.id,page+'.jpg')} alt="" onError={()=>hideImage(true)}/>}
      <span>{book.level}</span>
    </div>
    <div className="trail-prompt">
      <h2>{!clue?'ได้ยินวลีไหน':hasContext?'เติมวลีในช่องว่าง':'เลือกวลีที่ตรงกับความหมาย'}</h2>
      <div className="trail-audio">
        <Listen title={heard?'ฟังอีกครั้ง':'ฟังประโยค'} {...audio}/>
        <Listen slow title="ฟังช้า" {...audio}/>
      </div>
      <div role="status" className="trail-status">
        {!open ? (failed?'เสียงไม่พร้อม ลองอ่านแทนได้':'ฟังให้จบ แล้วเลือกวลีจาก 3 ตัวเลือก')
          : missed.length ? (clue?'ยังไม่ตรง ลองดูความหมายอีกครั้ง':'ลองฟังอีกครั้ง มองหาวลีที่ตรงกับเสียง') :
          !clue && 'เลือกวลีที่ได้ยินในประโยค'}
        {clue && hasContext && <p className="trail-clue" lang="en">{masked}</p>}
        {clue && <p className="trail-hint" lang="en">{item.entry.meaning}</p>}
      </div>
      {open && <div className="trail-answers" ref={answers}>
        {options.map((text,i)=><button type="button" key={text} disabled={missed.includes(text)}
          onClick={()=>pick(text)}>
          <span aria-hidden="true">{missed.includes(text)?'×':'ABC'[i]}</span><b lang="en">{text}</b>
          {missed.includes(text) && <span className="sr-only">ยังไม่ถูก</span>}
        </button>)}
      </div>}
      {!clue && <button type="button" className="camp-link trail-read" onClick={()=>{hush();showClue(true);}}>
        <Icon name="book" size={16}/>{heard?'ดูประโยคเว้นคำ':'อ่านแทนเสียง'}
      </button>}
    </div>
    <StoryCredit edition={edition} original={book.original} illustrated/>
  </section>;
}

function Explanation({item,last,next,open,recording,setRecording}:{
  item:Prompt;last:boolean;next:()=>void;open:()=>void;recording:boolean;setRecording:(v:boolean)=>void;
}) {
  const {p,update}=useStore();
  const {entry,source}=item;
  const saved=bookMeanings(p,entry.word,entry.book,entry.page,entry.meaning).current;
  const title=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    title.current?.focus({preventScroll:true});
    const pane=title.current?.closest('section');
    const viewport=pane?.closest('.study-viewport')?.clientHeight??innerHeight;
    if (pane && pane.offsetHeight<=viewport) pane.scrollIntoView({block:'nearest',behavior:'instant'});
    else pane?.scrollIntoView({block:'start',behavior:'instant'});
  },[]);
  return <section className="trail-recap camp-paper">
    <header><Companion pose="win" size={84}/>
      <div><small>ถูกแล้ว ลองพูดตาม</small>
        <h2 ref={title} tabIndex={-1} lang="en">{entry.word}</h2>
      </div>
    </header>
    <div className="trail-sentence">
      <Excerpt item={item}/>
      <fieldset className="trail-audio" disabled={recording}>
        <Listen title="ฟังประโยค" {...audioFor(item)}/>
        <Listen title="ฟังช้า" slow {...audioFor(item)}/>
      </fieldset>
      <Echo busy={recording} change={setRecording} limit={20}/>
    </div>
    <p className="trail-meaning" lang="en">{entry.meaning}</p>
    <fieldset className="trail-audio trail-gloss" disabled={recording}>
      <Listen line={entry.word} src={cardWord(entry)} title="ฟังวลี"/>
      <Listen line={entry.meaning} src={cardDefinition(entry)} title="ฟังความหมาย"/>
      <button type="button" className="camp-link" disabled={!!saved} onClick={()=>update(pp=>saveWord(pp,entry))}>
        <Icon name={saved?'check':'save'} size={16}/>{saved?'เก็บแล้ว':'เก็บวลี'}
      </button>
    </fieldset>
    <button type="button" className="camp-action" disabled={recording} onClick={next}>
      {last?'ดูผลรอบนี้':'ข้อต่อไป'}<Icon name="arrow" size={18}/>
    </button>
    <button type="button" className="camp-link trail-source" disabled={recording} onClick={open}>
      <Icon name="book" size={16}/><span><span lang="en">{source.book.title}</span> · หน้า {source.page}</span>
      <Icon name="next" size={16}/>
    </button>
    <StoryCredit edition={source.edition} original={source.book.original}/>
  </section>;
}

function Summary({run,round,retry,advance}:{run:Run;round:PhraseRound;retry:()=>void;advance:()=>void}) {
  const ref=useRef<HTMLHeadingElement>(null);
  const first=run.answers.filter(x=>x.method==='heard').length;
  useEffect(()=>{ref.current?.focus({preventScroll:true});},[]);
  return <section className="camp-paper trail-result">
    <Companion pose="win" size={130}/>
    <h2 ref={ref} tabIndex={-1}>ผ่านชุดนี้แล้ว</h2>
    <p>ฟังถูกครั้งแรก {first} จาก {round.prompts.length} ข้อ</p>
    {run.bonus && <strong><Icon name="trophy" size={18}/>+{phraseXP} XP · ชุดแรกของวันนี้</strong>}
    <ol>
      {run.answers.map((a,i)=><li key={a.phrase}>
        <div>
          <b lang="en">{a.phrase}</b>
          <small>{a.method==='heard'?'ฟังถูกครั้งแรก':a.method==='read'?'อ่านแทนเสียง':'ใช้ตัวช่วยหรือลองใหม่'}</small>
        </div>
        <Listen title="ฟังซ้ำ" {...audioFor(round.prompts[i])}/>
      </li>)}
    </ol>
    <div>
      <button type="button" className="camp-quiet" onClick={retry}>เล่นอีกครั้ง</button>
      <button type="button" className="camp-action" onClick={advance}>ชุดต่อไป<Icon name="next" size={17}/></button>
    </div>
  </section>;
}

export function PhraseTrail({index,start}:{index:ReturnType<typeof listeningIndex>;start?:string}) {
  const {p,update}=useStore();
  const rounds=useMemo(()=>buildPhraseRounds(index),[index]);
  const done=useMemo(()=>completedSets(p),[p]);
  const [run,setRun]=useState(()=>{
    const base=fresh(rounds.find(r=>r.id===start)?.id??rounds[nextSet(rounds,done)].id);
    const prev=listState('/books/phrases',base).filters;
    const round=rounds.find(r=>r.id===prev.id);
    return round && prev.revealed && Array.isArray(prev.answers) && prev.answers.length>0 &&
      prev.answers.every((a,i)=>a.phrase===round.prompts[i]?.label) ? prev : base;
  });
  const [recording,setRecording]=useState(false);
  const title=useRef<HTMLHeadingElement>(null);
  const pos=rounds.findIndex(r=>r.id===run.id);
  const round=rounds[pos];
  const active=run.answers.length-Number(run.revealed);
  const item=round.prompts[active];
  const reward=!p.days[todayISO()]?.done.includes(dailyPhraseKey);
  const complete=rounds.filter(r=>done.has(roundKey(r.id))).length;
  const move=(state:Run)=>{
    hush();
    if (state.id!==run.id || history.state?.ebList?.shelf==='/books/phrases') {
      // Preserve a return to a selected set without leaving a stale solved card in history.
      history.replaceState({...history.state,ebList:undefined},'', '#/books/phrases/'+state.id);
    }
    setRun(state);
    scrollStudy();
    if (!state.revealed) title.current?.focus({preventScroll:true});
  };
  const correct=(answer:Answer)=>{
    const answers=[...run.answers,answer];
    const end=answers.length===round.prompts.length;
    if (end) update(pp=>finishPhraseRound(pp,round,answers));
    move({...run,answers,revealed:true,bonus:end && reward});
  };
  const advance=()=>{
    if (active===round.prompts.length-1) { sfx('win'); celebrate(); }
    move({...run,revealed:false});
  };
  const read=()=>{
    hush();
    openFromList('/books/phrases',run,bookUrl(item.source.book.id,item.source.page),{sentence:item.source.number});
  };
  return <>
    <header className="trail-top">
      <h1 ref={title} tabIndex={-1}>ด่านฟังวลี</h1>
      <span><Icon name="trail" size={18}/>ผ่าน {complete}/{rounds.length} ชุด</span>
      <select disabled={recording} aria-label="เลือกชุดฝึก" value={round.id} onChange={e=>move(fresh(e.target.value))}>
        {[true,false].map(cafe=><optgroup key={String(cafe)} label={cafe?'ชีวิตที่เดนาลี':'วลีในนิทาน'}>
          {rounds.map((r,i)=>r.cafe===cafe && <option key={r.id} value={r.id}>
            {done.has(roundKey(r.id))?'✓ ':''}{i+1}. {r.title}
          </option>)}
        </optgroup>)}
      </select>
    </header>
    {item ? <>
      <div className="trail-track" role="status">
        <span>ข้อ {active+1} / {round.prompts.length}</span>
        {round.prompts.map((q,i)=><i key={q.label} data-state={i<run.answers.length?'done':i===active?'current':'next'}/>)}
      </div>
      {run.revealed?<Explanation item={item} last={active===round.prompts.length-1} next={advance}
        open={read} recording={recording} setRecording={setRecording}/>:
        <PromptCard item={item} rounds={rounds} round={round} key={round.id+active} solve={correct}/>}
      {reward && <p className="trail-reward"><Icon name="trophy" size={16}/>จบชุดแรกของวัน รับ {phraseXP} XP</p>}
    </> : <Summary round={round} run={run} retry={()=>move(fresh(round.id))}
      advance={()=>move(fresh(rounds[nextSet(rounds,done,pos)].id))}/>}
  </>;
}
