import {useEffect,useState} from 'react';
import {useStore,markDone} from './store';
import {Icon} from './Icon';
import {Listen} from './Listen';
import {NestScene} from './NestScene';
import {todayISO} from './dates';
import {sfx,stopAll} from './audio';
import {exampleKey,saveWord} from './reading';
import {clueOrder,roomWord,sample,type Room} from './roomWords';
import type {Photograph} from './nestProgress';
import {go} from './ui';

export function PetQuest({room,photo,word,close,feed}:{room:Room;photo:Photograph;word?:number;close:()=>void;feed:()=>void}){
  const {p,update}=useStore();
  const [day]=useState(()=>todayISO());
  const [order]=useState(()=>clueOrder(room,day));
  const [n,step]=useState(0);
  const [heard,listen]=useState(false);
  const [sub,caption]=useState(false);
  const [pick,choose]=useState<number>();
  const [trouble,warn]=useState(false);
  const [earned,gift]=useState(false);
  const index=word??order[n],item=room.items[index];
  const right=word!==undefined||pick===index;
  const complete=right&&n===2;
  const card=roomWord(room,index);
  const record=p.bookWords?.[exampleKey(card)];
  const ready=right||sub||heard;
  const select=(i:number)=>{
    if(!ready||right)return;
    stopAll();choose(i);
    if(i!==index)return;
    sfx('ok');
    if(n===2&&!p.days[todayISO()]?.done.includes('nest-find')){
      update(d=>markDone(d,'nest-find'));gift(true);
    }
  };
  const next=()=>{
    stopAll();choose(undefined);caption(false);listen(false);warn(false);
    step(n+1);
  };
  useEffect(()=>()=>stopAll(),[]);
  return <section className="camp-paper nest-play">
    <div className="nest-bar">
      <strong>{word!==undefined?'คำจากห้องนี้':room.title+' · '+(n+1)+'/3'}</strong>
      <button type="button" className="camp-link" onClick={close}><Icon name="close" size={16}/>กลับห้อง</button>
    </div>
    <NestScene room={room.id} photo={{...photo,pose:right?'win':pick!==undefined?'hug':'listen'}}>
      {room.items.map((obj,i)=>right&&i!==index?null:
        <button type="button" className="nest-spot" key={i} data-picked={pick===i} data-win={right}
          aria-label={'ตำแหน่ง '+(i+1)+' '+obj.label} disabled={!ready||right} onClick={()=>select(i)}
          style={{left:obj.x+'%',top:obj.y+'%'}}><span>{right?'✓':pick===i?'↻':i+1}</span></button>)}
    </NestScene>
    <div className="nest-panel" key={n}>
      {!right?<><h2>ฟังแล้วแตะของในภาพ</h2>
        <div className="nest-row">
          <Listen src={sample(room,index,'clue')} line={item.clue} playOnOpen title="ฟังอีกครั้ง"
            onListen={()=>listen(true)} onUnavailable={()=>{warn(true);caption(true)}}/>
          <button className="camp-link" aria-pressed={sub} onClick={()=>caption(!sub)}>{sub?'ซ่อนคำใบ้':'ขอคำใบ้'}</button>
        </div>
        {sub&&<p lang="en" className="nest-clue">{item.clue}</p>}
        <p role="status">{pick!==undefined?'ตรงนั้นคือ '+room.items[pick].word+' ลองฟังอีกครั้งนะ':trouble?'อ่านคำใบ้แล้วลองเลือกได้เลย':'ถ้าฟังไม่ทัน เปิดคำใบ้หรือฟังซ้ำได้'}</p>
      </>:<>
        <div className="nest-bar"><h2 lang="en">{item.word}</h2>{complete&&<b role="status">{earned?'ได้สตรอว์เบอร์รี 1 จาน':'ครบสามข้อแล้ว'}</b>}</div>
        <p lang="en" className="nest-clue">{item.meaning}</p>
        <p lang="en">{item.sentence}</p>
        <div className="nest-row">
          <Listen line={item.word} src={sample(room,index,'word')} title="ฟังคำ" playOnOpen={word===undefined}/>
          <Listen line={item.meaning} src={sample(room,index,'meaning')} title="ความหมาย"/>
          <Listen line={item.sentence} src={sample(room,index,'sentence')} title="ทั้งประโยค"/>
        </div>
        <div className="nest-row">
          {record&&'word'in record?<button className="camp-link" onClick={()=>go('/words/pet')}><Icon name="check" size={15}/>อยู่ในสมุดแล้ว</button>:
            <button className="camp-quiet" onClick={()=>update(d=>saveWord(d,card))}><Icon name="save" size={17}/>เก็บคำนี้</button>}
          {word!==undefined?<button className="camp-action" onClick={()=>go('/words/pet')}>กลับสมุดศัพท์</button>:
            complete?<button className="camp-action" onClick={earned?feed:close}>{earned?'ไปป้อนขนม':'กลับห้อง'}</button>:
            <button className="camp-action" onClick={next} data-start-audio>ฟังข้อต่อไป <Icon name="next" size={15}/></button>}
        </div>
      </>}
    </div>
  </section>;
}
