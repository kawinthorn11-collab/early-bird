import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { asset, sfx, stopAll } from './audio';
import { Icon } from './Icon';
import { Listen } from './Listen';
import { PictureTalk } from './PictureTalk';
import { Companion } from './Companion';
import { courseVoice, fieldNotes } from './lessonMedia';
import { episodeById } from './studyOutline';
import { lessonHeading, minutePath, stageNumber } from './path';
import { courseDraft } from './courseProgress';
import { useStore } from './store';
import { go } from './ui';
import { SpokenLine, useSpokenWord } from './SpokenLine';
import { CourseMeaning } from './CoursePhrase';
import { useKeepDrill } from './SavedDrills';
import { useOnline } from './connection';
import { EchoLine } from './EchoLine';
import './lesson-preview.css';

function hush() {
  dispatchEvent(new Event('eb-listen'));
  stopAll();
}

/** The preview is voluntary practice. Only the normal lesson path can award credit. */
export default function LessonPreview({id,close}:{id:string;close:()=>void}) {
  const box=useRef<HTMLDialogElement>(null);
  const result=useRef<HTMLHeadingElement>(null);
  const ep=episodeById(id)!;
  const note=fieldNotes[id], src=courseVoice(id);
  const {p}=useStore();
  const online=useOnline();
  const {trigger,notice,ids}=useKeepDrill(id);
  const [heard,listen]=useState(false);
  const [shown,reveal]=useState(false);
  const [attempt,pick]=useState('');
  const [options]=useState(()=>Math.random()<.5 ? [note.correct,note.other] : [note.other,note.correct]);
  const {word,follow,wave}=useSpokenWord(src);
  const correct=attempt===note.correct;
  const unlocked=shown || heard;
  useLayoutEffect(()=>{
    const element=box.current!;
    element.showModal();
    element.querySelector<HTMLButtonElement>('button.eb-close')?.focus({preventScroll:true});
    const hide=()=>{ if (document.hidden) hush(); };
    document.addEventListener('visibilitychange',hide);
    return ()=>{
      document.removeEventListener('visibilitychange',hide);
      hush();
      element.close();
    };
  },[]);
  useLayoutEffect(()=>{
    if (correct) {
      result.current?.focus({preventScroll:true});
      box.current?.scrollTo({top:0,behavior:'instant'});
    }
  },[correct]);
  const choose=(answer:string)=>{
    hush();
    pick(answer);
    sfx(answer===note.correct ? 'ok' : 'no');
  };
  const audio={src,line:note.line,onProgress:follow,onEnded:()=>listen(true),onUnavailable:()=>reveal(true)};
  const open=(path:string)=>{ close(); go(path); };
  return createPortal(<dialog ref={box} className="listen-preview" aria-labelledby="preview-title"
    onCancel={e=>{ e.preventDefault(); close(); }} onClick={e=>{ if (e.target===box.current) close(); }}>
    <section>
      <header className="sample-scene">
        <img className="sample-scene-bg" src={asset('camp/scenes/'+ep.track+'.webp')} alt=""/>
        <div className="sample-mark">
          <div className="sample-meta"><b>ด่าน {stageNumber(id)} · {ep.level}</b>{trigger}</div>
          <h2 id="preview-title" title={ep.title_th}>{lessonHeading(id, ep.title_th)}</h2>
        </div>
        <Companion pose={correct?'win':attempt?'read':'listen'} size={116}/>
        <button type="button" aria-label="ปิดตัวอย่าง" className="eb-close" onClick={close}><Icon name="close" size={20}/></button>
      </header>
      {notice}
      <div className="sample-body">
        {correct ? <>
          <h3 className="sample-success" tabIndex={-1} ref={result} role="status">
            <Icon name="check" size={19}/><span>ถูกแล้ว · <span lang="en">{note.correct}</span></span>
          </h3>
          <EchoLine id={id}/>
          {(online||ids.includes(id))&&<button type="button" className="camp-link" onClick={()=>open('/lab/'+id+'/ear')}>
            <Icon name="wave" size={17}/>ฟังแยกเสียงจากประโยคนี้
          </button>}
          <CourseMeaning id={id} note={note}/>
          <PictureTalk key={id} id={id}/>
        </> : <>
          <p className="sample-kicker" role="status">
            <Icon name="headset" size={18}/>
            {unlocked?'เลือกคำตอบที่ตรงกับเรื่อง':'ฟังให้จบ แล้วลองตอบ 1 ข้อ'}
          </p>
          <h3 lang="en">{note.question}</h3>
          <div className="sample-audio">
            <Listen {...audio} title={heard?'ฟังอีกครั้ง':'ฟังประโยค'} playOnOpen/>
            <Listen {...audio} slow title="ฟังช้า"/>
            <button type="button" className="camp-link" aria-expanded={shown}
              onClick={()=>{ if (shown) listen(true); reveal(!shown); }}>
              <Icon name="book" size={16}/>{shown?'ซ่อนข้อความ':'อ่านแทนเสียง'}
            </button>
          </div>
          {shown && <p className="sample-text"><SpokenLine line={note.line} word={word} accent={note}/></p>}
          {!unlocked && <div className="sample-wait" aria-hidden="true">{wave}</div>}
          {unlocked && <div className="sample-choices" role="group" aria-label="เลือกคำตอบ">
            {options.map((answer,i)=><button key={answer} type="button" data-missed={answer===attempt}
              onClick={()=>choose(answer)}>
              <b>{i?'B':'A'}</b><span lang="en">{answer}</span>
              {answer===attempt ? <Icon name="repeat" size={17}/> : <Icon name="next" size={17}/>}
            </button>)}
          </div>}
          {attempt && <p className="sample-hint" role="status">ลองอีกครั้ง · {note.cue}</p>}
        </>}
        <footer>
          {online && <button className="camp-action" type="button" data-start-audio onClick={()=>open('/ep/'+id)}>
            {courseDraft(p,id)?'เรียนต่อ':p.b2?.eps[id]?'ทบทวนด่านนี้':'เริ่มบทเรียน'} <Icon name="arrow" size={18}/>
          </button>}
          {(online || ids.includes(id)) && <button type="button" className={online?'camp-link':'camp-action'} onClick={()=>open(minutePath(id))}>
            <Icon name="clock" size={17}/>ฝึก 1 นาที
          </button>}
          {!online && <button type="button" className="camp-link" onClick={close}>ปิดตัวอย่าง</button>}
        </footer>
      </div>
    </section>
  </dialog>,document.body);
}
