import {useEffect,useLayoutEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import assignments from '../content/chapter-scenes.json';
import pictures from '../content/picture-talk.json';
import {asset,stopAll} from './audio';
import {Listen} from './Listen';
import {Icon} from './Icon';
import {Companion} from './Companion';
import './picture-talk.css';

function pauseVoices(){
  dispatchEvent(new Event('eb-listen'));
  stopAll();
}

function ScenePrompt({scene,picture,onDismiss}:{scene:keyof typeof pictures;picture:string;onDismiss:()=>void}){
  const name=useId();
  const dialog=useRef<HTMLDialogElement>(null);
  const response=useRef<HTMLDivElement>(null);
  const [shown,show]=useState(false),[answered,answer]=useState(false);
  const {alt,question,answer:example}=pictures[scene];
  useLayoutEffect(()=>{
    const box=dialog.current!;
    const quiet=()=>{if(document.hidden)pauseVoices()};
    pauseVoices();
    box.showModal();
    document.addEventListener('visibilitychange',quiet);
    return ()=>{
      document.removeEventListener('visibilitychange',quiet);
      box.close();
      pauseVoices();
    };
  },[]);
  useEffect(()=>{
    if(answered){
      response.current?.focus({preventScroll:true});
      response.current?.scrollIntoView({block:'nearest'});
    }
  },[answered]);
  return createPortal(<dialog ref={dialog} aria-labelledby={name} className="pic-talk"
    onCancel={event=>{event.preventDefault();onDismiss()}} onClick={event=>{if(event.target===dialog.current)onDismiss()}}>
    <article>
      <header><h2 id={name}>ชวนคุยจากภาพ</h2>
        <button className="camp-link" aria-label="ปิดภาพ" onClick={onDismiss}><Icon name="close" size={21}/></button>
      </header>
      <img src={picture} alt={alt} width={766} height={340}/>
      <section>
        <p>ฟังคำถามแล้วลองพูดสั้น ๆ สักประโยค</p>
        <div className="pic-actions">
          <Listen line={question} src={'camp/chapters/'+scene+'-question.webm'} title="ฟังคำถาม"
            onEnded={()=>show(true)} onUnavailable={()=>show(true)}/>
          <button className="camp-link" aria-expanded={shown} onClick={()=>show(!shown)}>{shown?'ซ่อนคำถาม':'อ่านคำถาม'}</button>
        </div>
        {shown&&<p className="pic-line" lang="en">{question}</p>}
        {!answered?<button className="camp-quiet" disabled={!shown} onClick={()=>{pauseVoices();answer(true)}}>
          ดูตัวอย่างคำตอบ <Icon name="next" size={16}/>
        </button>:<div className="pic-example" ref={response} tabIndex={-1}>
          <div><Companion pose="mic" size={70}/><p lang="en" className="pic-line">{example}</p></div>
          <div className="pic-actions">
            <Listen line={example} src={'camp/chapters/'+scene+'-answer.webm'} title="ฟังแล้วพูดตาม"/>
            <Listen line={example} src={'camp/chapters/'+scene+'-answer.webm'} slow title="ฟังช้า"/>
          </div>
          <p>ลองเปลี่ยนสักคำให้เป็นประโยคของคุณเอง</p>
        </div>}
        <button className="camp-link pic-end" type="button" onClick={onDismiss}>กลับไปเรียน <Icon name="arrow" size={18}/></button>
      </section>
    </article>
  </dialog>,document.body);
}

/** A separate oral warm-up, never an answer to the listening check or a source of credit. */
export function PictureTalk({id}:{id:string}){
  const scene=assignments[id as keyof typeof assignments] as keyof typeof pictures;
  const [open,setOpen]=useState(false),[unavailable,fail]=useState(false);
  if(!scene||unavailable)return <div className="pic-fallback"><Companion pose="listen" size={120}/></div>;
  const picture=asset('camp/chapters/'+scene+'.webp');
  return <>
    <button type="button" className="pic-invite" onClick={()=>setOpen(true)} aria-haspopup="dialog">
      <img className="camp-scene-photo" src={picture} width={766} height={340} alt="" onError={()=>fail(true)}/>
      <span><Icon name="expand" size={16}/> ชวนคุยจากภาพ</span>
    </button>
    {open&&<ScenePrompt scene={scene} picture={picture} onDismiss={()=>setOpen(false)}/>}
  </>;
}
