import {useEffect,useRef,useState} from 'react';
import {Icon} from './Icon';
import {useStore,markDone,addXp} from './store';
import {todayISO} from './dates';
import {noteEvidence} from './journey';
import {go} from './ui';
import {stopAll} from './audio';
import {Listen} from './Listen';
import {VoiceTry,type SpokenClip} from './VoiceTry';
import {cardAudio,cardDefinition,cardWord} from './wordAudio';
import {exampleKey,saveWord} from './reading';
import {youtubeWatch,courseVoice} from './lessonMedia';
import {captionWords,cinemaWord,type ShortFilm} from './cinemaLines';
import {useFilmPlayer,filmClock} from './CinemaPlayer';
import {saveViewing,personalSummary,cueAt,rounds,watchedSteps,watchHistory,resumeAt,type MediaSource} from './cinemaProgress';
import {shorts,filmTopics,type FilmTile} from './cinemaShelf';
import type {WordExample} from './types';

const panelDetails=[
  'รอบแรกลองฟังว่าใครทำอะไร แล้วค่อยเปิดคำช่วย',
  'ฟังซ้ำพร้อมซับอังกฤษ ลองจับเสียงที่เชื่อมติดกัน',
  'แตะคำเพื่อดูความหมายภาษาอังกฤษ ฟังคำ แล้วเก็บไว้ทวนได้',
  'เลือกประโยคหรือกด A ตอนเริ่มและ B ตอนจบเพื่อวนเฉพาะช่วงนั้น',
  'ฟังประโยคสั้น ๆ แล้วพูดตามจังหวะตอนเสียงหยุด',
  'เล่าจากสิ่งที่จำได้ ลองสักประโยคก่อนดูตัวอย่าง',
];
const cueRange=(film:ShortFilm,i:number)=>({a:film.cues[i].start/1000,b:film.cues[i].end/1000});
function Tappable({film,line,choose}:{film:ShortFilm;line:number;choose:(word:WordExample)=>void}){
  const text=film.cues[line]?.line;
  if(!text)return null;
  const tokens=[...text.matchAll(captionWords)];
  let at=0;
  return <span lang="en" className="film-token">{tokens.map(m=>{
    const leading=text.slice(at,m.index);
    at=m.index!+m[0].length;
    const w=cinemaWord(film,line,m[0]);
    return <span key={m.index}>{leading}{w?<button type="button" onClick={()=>choose(w)}>{m[0]}</button>:m[0]}</span>;
  })}{text.slice(at)}</span>;
}
function Meaning({word,close,learn}:{word:WordExample;close:()=>void;learn:()=>void}){
  const {p,update}=useStore();
  const existing=p.bookWords?.[exampleKey(word)];
  const saved=!!existing&&'word'in existing;
  return <div className="film-gloss" aria-live="polite">
    <header><strong lang="en">{word.word}</strong><button className="camp-link" onClick={close} aria-label="ปิดความหมาย"><Icon name="close" size={18}/></button></header>
    <p lang="en">{word.meaning}</p>
    <div className="film-actions">
      <Listen line={word.word} src={cardWord(word)} title="ฟังคำ"/>
      <Listen line={word.meaning} src={cardDefinition(word)} title="ความหมาย"/>
      <Listen line={word.sentence} src={cardAudio(word)} title="ทั้งประโยค"/>
    </div>
    {saved?<button className="camp-link" onClick={()=>go(word.lesson?'/words':'/words/cinema')}><Icon name="check" size={17}/>อยู่ในสมุดศัพท์แล้ว</button>:
      <button type="button" className="camp-quiet" onClick={()=>{update(d=>saveWord(d,word));learn()}}><Icon name="save" size={16}/>เก็บคำนี้</button>}
  </div>;
}
type MovieProps={tile:FilmTile;anchor?:string};
export default function CinemaWatch({tile,anchor}:MovieProps){
  const {p}=useStore();
  const saved=p.cinema?.[tile.id];
  const [source,change]=useState<MediaSource>(()=>tile.story?'story':!tile.note?.video.file||saved?.source==='youtube'?'youtube':'publisher');
  const [attempt,retry]=useState(0);
  return <Practice key={source+attempt} tile={tile} anchor={anchor} source={source} change={change} reload={()=>retry(n=>n+1)}/>;
}
function Practice({tile,anchor,source,change,reload}:MovieProps&{source:MediaSource;change:(s:MediaSource)=>void;reload:()=>void}){
  const {p,update}=useStore();
  const film=tile.story,note=tile.note;
  const [initial]=useState(()=>watchHistory(p).find(([id])=>id===tile.id)?.[1]);
  const requested=film&&anchor&&/^[1-8]$/.test(anchor)?Number(anchor)-1:undefined;
  const start=requested!==undefined?film!.cues[requested].start/1000:initial?.source===source?resumeAt(initial.seconds,tile.length):0;
  const startLine=film?Math.max(0,film.cues.filter(c=>c.start<=start*1000+22).length-1):0;
  const [step,setStep]=useState(requested!==undefined?2:initial?.step??0);
  const [selected,select]=useState(requested??startLine);
  const [captions,caption]=useState([1,2,3].includes(step));
  const [word,show]=useState<WordExample>();
  const [turn,repeat]=useState(false);
  const [busy,recording]=useState(false);
  const [clip,take]=useState<SpokenClip>();
  const [answer,write]=useState('');
  const [showRecap,reveal]=useState(false);
  const [complete,finish]=useState(false);
  const [notice,report]=useState('');
  const [understood,recognize]=useState(false);
  const [spoke,said]=useState(false);
  const [earliest,baseline]=useState(0);
  const [openScript,script]=useState(step===2);
  const [peek,hint]=useState(false);
  const head=useRef<HTMLDivElement>(null);
  const latest=p.cinema?.[tile.id];
  const mask=latest?.done??0;
  const player=useFilmPlayer({tile,source,start,
    initial:requested!==undefined?cueRange(film!,requested):initial?.source===source?initial.loop:undefined,
    onSave:(seconds,loop)=>update(d=>saveViewing(d,tile.id,{step,seconds,loop,source})),
    onTurn:()=>repeat(true),
  });
  const stop=()=>{player.pause();player.reset();stopAll()};
  useEffect(()=>()=>stopAll(),[]);
  useEffect(()=>{
    if(!busy)return;
    player.pause();
  },[busy]);
  const content=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!word)return;
    const box=content.current?.querySelector<HTMLElement>('.film-gloss');
    if(!box)return;
    const {top,bottom}=box.getBoundingClientRect();
    if(top<60||bottom>window.innerHeight-80)box.scrollIntoView({block:'center'});
  },[word]);
  const at=film?cueAt(film.cues,player.time):-1;
  const lastSpoken=film?Math.max(0,film.cues.filter(c=>c.start<=player.time*1000+.1).length-1):0;
  const move=(i:number,completed=false)=>{
    if(busy)return;
    const was=step;
    if(was===i&&!complete)return;
    if(was===5)write('');
    const media=player.state();
    const prevLoop=media.loop;
    const active=film&&prevLoop?cueAt(film.cues,prevLoop.a):-1;
    const selectedLine=(was===3||was===4)&&active>=0?active:
      [2,3,4].includes(was)&&!player.playing?selected:lastSpoken;
    stop();hint(false);player.resetRound();caption([1,2,3].includes(i));script(i===2);
    show(undefined);repeat(false);said(false);take(undefined);recognize(false);finish(false);
    baseline(player.heard);select(selectedLine);reveal(false);report('');setStep(i);
    if(i<2&&i!==was)player.seek(0);
    if(i===3&&was===2&&!player.playing&&film)player.forgetSpan();
    update(d=>saveViewing(d,tile.id,{step:i,seconds:i<2&&i!==was?0:media.seconds,loop:player.state().loop,source},completed?was:undefined));
    head.current?.scrollIntoView({block:'start',behavior:'instant'});
  };
  const pick=(w:WordExample)=>{if(busy)return;stop();show(w);recognize(true)};
  const listen=(index:number,once=false)=>{
    if(!film||!player.ready||busy)return;
    show(undefined);select(index);repeat(false);player.loop(cueRange(film,index),once);
  };
  const practice=()=>{
    if(player.mode==='shadow'&&player.playing){stop();return}
    const end=Math.min(player.duration,Math.max(5,player.time));
    const span=player.span??(film?cueRange(film,selected):{a:Math.max(0,end-5),b:end});
    repeat(false);player.loop(span,true);
  };
  const focus=note?{lesson:tile.id,word:note.focus,sentence:note.line,meaning:note.meaning}:undefined;
  const lines=film?.cues.map(c=>c.line)??[note!.line];
  const question=film?.prompt??'What do you remember from this clip?';
  const reflection=personalSummary(answer,lines);
  const heard=player.heard-earliest;
  // A short first listen, separate from assessed comprehension. Any round can still be opened directly.
  const target=Math.max(1,Math.min(10,Math.floor(player.duration*.6)));
  const gotAudio=heard>=target;
  const practiced=[gotAudio,gotAudio,understood,player.passes>0,spoke||!!clip,reflection.ready||!!clip][step];
  const credit=()=>{
    if(!practiced||busy)return;
    if(step<5){
      const prior=step;
      const day=todayISO(),now=Date.now();
      update(d=>{
        const id='film-'+tile.id+'-'+day+'-'+prior;
        if(!noteEvidence(d,{id,day,at:now,topic:'film:'+tile.id,skill:prior===4?'speak':prior===2?'words':'listen',kind:'film',ok:true,help:'self'}))return;
        markDone(d,id);
      });
      move(step+1,true);
      return;
    }
    stop();
    const day=todayISO(),at=Date.now(),key='film-retell-'+tile.id;
    const media=player.state();
    const earned=!p.days[day]?.done.includes(key);
    update(d=>{
      saveViewing(d,tile.id,{source,step,...media},step);
      const id=key+'-'+day;
      if(!noteEvidence(d,{id,day,at,topic:'film:'+tile.id,kind:'film',skill:clip?'speak':'write',ok:true,typed:!clip,help:'self'}))return;
      if(!d.days[day]?.done.includes(key)){markDone(d,key);addXp(d,5)}
    });
    report(earned?'เก็บรอบเล่าเองแล้ว · +5 XP':'เก็บรอบเล่าเองแล้ว');
    finish(true);reveal(true);
  };
  const togglePlay=()=>{
    show(undefined);repeat(false);
    if(player.playing){player.pause();return}
    player.start();
  };
  const record=(isBusy:boolean)=>{if(isBusy)stop();recording(isBusy)};
  const next=shorts[(shorts.indexOf(tile)+1)%shorts.length];
  const recap=film?.recap??note!.line;
  const showScript=!busy&&film&&((step>=2&&step<=4&&openScript)||step===1&&openScript);
  const video=note?.video;
  const full=watchedSteps(mask);
  const savedStep=(mask&(1<<step))!==0;
  const offerNext=step<5&&savedStep&&!practiced;
  const showCaption=film&&step<5&&(captions||peek);
  return <div className="camp-page film-room" ref={head}>
    <header className="film-room-head">
      <button className="camp-link" onClick={()=>go('/cinema')}><Icon name="left" size={16}/>Cinema</button>
      <small>{tile.level} · {filmClock(Math.round(tile.length))} · ฝึกแล้ว {full}/6</small>
    </header>
    <div className="film-now">
      <span>{film?filmTopics[tile.topics[0]][1]:video!.channel}</span>
      <h1 lang="en">{tile.title}</h1>
    </div>
    <section className="film-panel">
      <div className="film-surface" ref={el=>{if(el)el.inert=busy}}>
        {player.content}
        {showCaption&&<div className="film-caption">
          {at>=0?<Tappable film={film} line={at} choose={pick}/>:peek||!player.playing?
            <Tappable film={film} line={lastSpoken} choose={pick}/>:<span aria-hidden="true">···</span>}
        </div>}
      </div>
      <div className="film-player-actions">
        <button className="film-toggle" aria-label={player.playing?'หยุดวิดีโอ':'เล่นวิดีโอ'} onClick={togglePlay} disabled={busy||!player.ready}>
          <Icon name={player.playing?'pause':'play'} size={18} filled={!player.playing}/></button>
        <button className="camp-link" onClick={()=>player.seek(Math.max(0,player.time-5),player.playing)} disabled={busy||!player.ready}><Icon name="repeat" size={15}/>5 วิ</button>
        <small>{filmClock(player.time)} / {filmClock(Math.round(player.duration))}</small>
        {film&&<button className="camp-link film-rate" aria-label={'ปรับความเร็ว ขณะนี้ '+player.speed+' เท่า'} onClick={player.rate} disabled={busy||!player.ready}>{player.speed}×</button>}
        {film&&step<5&&<button type="button" className="camp-link" aria-pressed={captions} disabled={busy} onClick={()=>{
          caption(!captions);hint(false);
        }}><Icon name="caption" size={16}/>{captions?'ซ่อนซับ':'เปิดซับ'}</button>}
        {!film&&<button disabled={busy} className="camp-link" onClick={reload}>โหลดใหม่</button>}
      </div>
      {film&&!player.ready&&<button disabled={busy} className="camp-link" onClick={reload}>โหลดวิดีโอใหม่</button>}
      {video&&<div className="film-alt">
        {video.file&&(['publisher','youtube'] as const).map(k=><button type="button" className="camp-link" key={k} aria-pressed={k===source}
          disabled={busy} onClick={()=>{stop();change(k)}}>{k==='youtube'?'YouTube':player.local?'ไฟล์ในเครื่อง':'VOA'}</button>)}
        <a href={source==='publisher'?video.file!.page:youtubeWatch(video)} target="_blank" rel="noreferrer">เปิดต้นฉบับ ↗</a>
      </div>}
    </section>
    <nav className="film-stages" aria-label="เลือกรอบฝึก">
      {rounds.map((name,i)=><button key={name} aria-current={i===step?'step':undefined} disabled={busy} onClick={()=>move(i)}>
        <span>{mask&(1<<i)?'✓':i+1}</span>{name}</button>)}
    </nav>
    <section className="camp-paper film-round" ref={content}>
      <header><h2>{step+1} · {rounds[step]}</h2>{savedStep&&<small>ฝึกรอบนี้แล้ว</small>}</header>
      <p>{step===1&&!film?(source==='youtube'?'เลือก CC แล้วตั้งเป็น English ในตัวเล่น ถ้าช่องเปิดให้ใช้':'ดูข้อความภาษาอังกฤษที่ผู้จัดทำใส่ไว้ในคลิป หรือเลือก YouTube แล้วดูตัวเลือก CC'):panelDetails[step]}</p>
      {step<2&&<><p className="film-tip">{film?.cue??note?.cue}</p>
        {!savedStep&&!gotAudio&&<small>{heard?'กำลังฝึก · ':'กดเล่นเพื่อเริ่ม · '}ฟังอีก {Math.ceil(target-heard)} วินาทีเพื่อไปต่อ</small>}</>}
      {!film&&step===0&&<small>บางคลิปมีข้อความในภาพอยู่แล้ว หากมีซับแยก ให้กด CC ในตัวเล่นเพื่อปิด</small>}
      {film&&step<2&&!captions&&<button className="camp-link" disabled={busy}
        onClick={()=>{player.pause();hint(!peek)}}>{peek?'ซ่อนคำใบ้':'ขอดูประโยคนี้'}</button>}
      {film&&step>=1&&step<5&&<button disabled={busy} className="camp-link" aria-expanded={openScript} onClick={()=>script(!openScript)}>
        <Icon name="book" size={17}/>{openScript?'เก็บบทพูด':'เลือกจาก 8 ประโยค'}</button>}
      {film&&step===2&&<div className="film-actions">
        {Object.keys(film.terms).map(term=>{
          const index=film.cues.findIndex(c=>[...c.line.matchAll(captionWords)].some(m=>m[0].toLowerCase()===term));
          return <button className="camp-quiet" type="button" key={term} lang="en" onClick={()=>{select(index);pick(cinemaWord(film,index,term)!)}}>{term}</button>
        })}
        <button className="camp-quiet" lang="en" onClick={()=>{select(film.phrase.cue);pick(cinemaWord(film,film.phrase.cue,film.phrase.text)!)}}>{film.phrase.text}</button>
      </div>}
      {step===2&&focus&&<><small>ประโยคฝึกของ Early Bird · ด่านที่ {tile.index}</small>
        <p className="film-example" lang="en">{focus.sentence}</p>
        <button className="camp-quiet" onClick={()=>pick(focus)}>{focus.word}</button>
        <Listen line={focus.sentence} src={courseVoice(tile.id)} title="ฟังตัวอย่าง"/></>}
      {!busy&&word&&<Meaning word={word} close={()=>{stopAll();show(undefined)}} learn={()=>recognize(true)}/>}
      {(step===3||step===4)&&<>
        {film&&<div className="film-pick">
          <button disabled={busy||!selected} className="camp-link" onClick={()=>{stop();player.clear();take(undefined);said(false);select(selected-1);player.seek(film.cues[selected-1].start/1000);repeat(false)}} aria-label="ประโยคก่อน"><Icon name="previous"/></button>
          <strong>ประโยค {selected+1} / {film.cues.length}</strong>
          <button disabled={busy||selected>=film.cues.length-1} className="camp-link" onClick={()=>{stop();player.clear();take(undefined);said(false);select(selected+1);player.seek(film.cues[selected+1].start/1000);repeat(false)}} aria-label="ประโยคถัดไป"><Icon name="next"/></button>
        </div>}
        <button type="button" className="camp-action" disabled={!player.ready||busy} onClick={()=>{
          if(player.mode&&player.playing){stop();return}
          if(step===4&&player.span){practice();return}
          if(film)listen(selected,step===4);
          else if(step===4)practice();
          else{const b=Math.min(player.duration,Math.max(5,player.time));player.loop({a:Math.max(0,b-5),b})}
        }}><Icon name={player.mode&&player.playing?'pause':'headset'} size={18}/>{player.mode&&player.playing?'หยุด':step===4?'ฟังแล้วหยุดรอ':film?'วนประโยคนี้':'วน 5 วินาทีล่าสุด'}</button>
        <fieldset className="film-range" disabled={busy}>{player.controls}</fieldset>
      </>}
      {step===4&&<>
        {turn&&<strong role="status">ตาคุณแล้ว ลองพูดตามจังหวะที่ได้ยิน</strong>}
        {(turn||gotAudio||spoke)&&<button className="camp-quiet" aria-pressed={spoke} disabled={busy} onClick={()=>said(true)}>{spoke?'✓ พูดตามแล้ว':'พูดตามแล้วโดยไม่อัดเสียง'}</button>}
      </>}
      {step===5&&<>
        <strong lang="en">{question}</strong>
        {!complete&&<textarea aria-label="ลองเล่าเป็นภาษาอังกฤษ" lang="en" placeholder={film?.starter??'In this clip, I learned…'} maxLength={450} value={answer} onChange={e=>write(e.target.value)}/>}
        {!complete&&<small>{reflection.copied?'ลองเปลี่ยนคำหรือเล่าจากอีกมุมหนึ่ง':reflection.count+' คำ · ลองเขียนอย่างน้อย 4 คำ หรือเล่าด้วยเสียง'}</small>}
      </>}
      {(step===4||step===5)&&!complete&&<><VoiceTry key={step} clip={clip} onClip={take} onBusy={record} limit={step===4?20:40}/>
        <small>ไมค์เปิดเมื่อกดอัดเท่านั้น เสียงกับร่างคำตอบใช้ในรอบนี้ บันทึกเฉพาะผลฝึก</small></>}
      {step===5&&showRecap&&<div className="film-gloss">
        {answer.trim()&&<><small>เรื่องที่คุณเล่า</small><p lang="en">{answer}</p></>}
        <small>{film?'ลองเทียบใจความกับตัวอย่าง':'ประโยคฝึกเพิ่มเติมจากบทเรียน'}</small>
        <p lang="en">{recap}</p>
        <Listen line={recap} src={note?courseVoice(tile.id):'cinema/lines/'+tile.id+'-recap.webm'} title="ฟังตัวอย่าง"/>
        <small>ลองเช็กด้วยตัวเองว่ามีใคร เกิดอะไรขึ้น และตอนจบเป็นอย่างไร</small>
      </div>}
      {!complete&&<div className="film-next-row">
        <button className="camp-action" disabled={busy||!practiced&&!offerNext} onClick={()=>offerNext?move(step+1):credit()}>
          {step===5?'จบรอบและดูตัวอย่าง':'ถัดไป · '+rounds[step+1]}<Icon name="next" size={16}/></button>
      </div>}
      {complete&&<div className="film-actions">
        <strong role="status">{notice}</strong>
        {full<6&&<button className="camp-quiet" onClick={()=>{finish(false);move(rounds.findIndex((_,i)=>!(mask&(1<<i))))}}>ฝึกรอบที่ยังขาด</button>}
        <button className="camp-action" onClick={()=>go('/cinema/'+next.id)}>ตอนถัดไป <Icon name="next" size={15}/></button>
      </div>}
      {showScript&&<ol className="film-script">
        {film.cues.map((c,i)=><li key={i} data-current={selected===i}>
          <button className="film-line" type="button" disabled={busy||!player.ready} onClick={()=>listen(i,step!==3)} aria-label={'ฟังประโยค '+(i+1)}>
            <Icon name="play" filled size={11}/>{filmClock(Math.round(c.start/1000))}
          </button>
          <Tappable line={i} film={film} choose={w=>{select(i);pick(w)}}/>
        </li>)}
      </ol>}
    </section>
    <footer className="film-foot">
      {tile.lesson&&<button className="camp-link" onClick={()=>go(tile.lesson!)}>เรียนด่านที่ {tile.index}</button>}
      <button className="camp-link" onClick={()=>go(note?'/words':'/words/cinema')}>ดูคำที่เก็บไว้</button>
      <button className="camp-link" onClick={()=>go('/cinema')}>เปลี่ยนเรื่อง</button>
    </footer>
  </div>;
}
