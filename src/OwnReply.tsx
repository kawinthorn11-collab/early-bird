import {useEffect,useRef,useState} from 'react';
import {playBlob,stopAll} from './audio';
import {Icon} from './Icon';
import {VoiceTry,type SpokenClip} from './VoiceTry';
import {canCompare,type OwnMode} from './transferRound';

const styles={speak:'พูดเอง',type:'พิมพ์',record:'อัดเสียง'} as const;
export type Attempt={mode:'speak'}|{mode:'type';text:string}|{mode:'record';clip:SpokenClip};

// Drafts live only in this question. No recognition, persistence or network submission.
export function OwnReply({mode,setMode,starter,onHint,onCompare,onChoices,busy,lock}:{
  mode:OwnMode;setMode:(mode:OwnMode)=>void;starter?:string;onHint:()=>void;
  onCompare:(attempt:Attempt)=>void;onChoices:()=>void;busy:boolean;lock:(busy:boolean)=>void;
}){
  const [draft,write]=useState('');
  const [clip,record]=useState<SpokenClip>();
  const ready=!busy&&canCompare(mode,draft,!!clip);
  const change=(next:OwnMode)=>{
    if(busy||next===mode)return;
    stopAll();record(undefined);setMode(next);
  };
  const submit=()=>{
    if(!ready)return;
    stopAll();
    if(mode==='type')onCompare({mode,text:draft.trim()});
    else if(mode==='speak')onCompare({mode});
    else if(clip)onCompare({mode,clip});
  };
  return <div className="day-input own-reply">
    <div className="day-chips own-tools" role="group" aria-label="วิธีตอบ">
      {(Object.keys(styles) as OwnMode[]).map(key=>
        <button key={key} type="button" disabled={busy} aria-pressed={mode===key} onClick={()=>change(key)}>
          <Icon name={key==='record'?'speak':key==='type'?'edit':'speech'} size={16}/>{styles[key]}
        </button>)}
    </div>
    {starter&&<div className="own-starter" role="status">เริ่มด้วย <b lang="en">{starter} …</b></div>}
    {mode==='speak'?<p>พูดออกเสียงสักประโยค หรือคิดคำตอบในใจได้เลย <strong>ไมค์ปิดอยู่</strong></p>:
      mode==='type'?<>
        <label htmlFor="own-text">ลองตอบเป็นภาษาอังกฤษ</label>
        <textarea lang="en" id="own-text" rows={2} value={draft} dir="auto" maxLength={280} autoComplete="off"
          spellCheck={false} autoCorrect="off" onChange={e=>write(e.target.value)} aria-describedby="own-text-note"/>
        <small id="own-text-note">{draft.trim()&&!ready?'พิมพ์เป็นภาษาอังกฤษเพื่อเทียบกับตัวอย่าง':'ข้อความอยู่แค่ในข้อนี้และหายเมื่อไปต่อ'}</small>
      </>:<>
        <VoiceTry clip={clip} onClip={record} onBusy={lock} limit={20} showTime recognize={false}/>
        <small>เสียงอยู่ในข้อนี้เท่านั้น เปลี่ยนวิธีตอบหรือไปข้อต่อไปเพื่อลบ</small>
      </>}
    <button type="button" className="camp-action" disabled={!ready} onClick={submit}>
      {mode==='speak'?'ตอบแล้ว เทียบตัวอย่าง':'เทียบกับตัวอย่าง'} <Icon name="next" size={16}/>
    </button>
    <div className="day-actions">
      {!starter&&<button type="button" className="camp-link" disabled={busy} onClick={onHint}>ขอคำขึ้นต้น</button>}
      <button type="button" className="camp-link" disabled={busy} onClick={onChoices}>ขอดูตัวเลือก</button>
    </div>
  </div>;
}

export function OwnPlayback({attempt}:{attempt:Attempt}){
  const [playing,toggle]=useState(false);
  const token=useRef(0);
  useEffect(()=>()=>{token.current++},[]);
  if(attempt.mode==='speak')return null;
  if(attempt.mode==='type')return <div className="own-draft"><small>คำตอบของคุณ</small><p lang="en" dir="auto">{attempt.text}</p></div>;
  const play=async()=>{
    const id=++token.current;
    if(playing){stopAll();toggle(false);return}
    dispatchEvent(new Event('eb-listen'));toggle(true);
    try{await playBlob(attempt.clip.blob)}
    finally{if(token.current===id)toggle(false)}
  };
  return <button className="camp-quiet own-clip" type="button" aria-pressed={playing} onClick={play}>
    <Icon name={playing?'pause':'play'} size={16}/>{playing?'หยุดเสียงของฉัน':'ฟังเสียงของฉัน'}
  </button>;
}
