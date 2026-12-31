import {useState} from 'react';
import {Icon} from './Icon';
import {Listen} from './Listen';
import {decoration} from './NestScene';
import {objects} from './nestProgress';
import {thaiDate} from './dates';
import {avatarSrc} from './avatars';
import {useStore} from './store';
import {cardAudio,cardDefinition,cardWord} from './wordAudio';
import {exampleKey,saveWord} from './reading';
import {roomWord,place} from './roomWords';
import {cinemaWord,originals} from './cinemaLines';
import {other,stickers,parcels,pairWords,optionsFor,wordOption,type WordOption,type PairCard} from './coupleModel';
import type {Connected} from './usePair';

export function toWord(w:WordOption){
  return w.room?roomWord(place(w.scene)!,w.cue):cinemaWord(originals.find(x=>x.id===w.scene)!,w.cue,w.word)!;
}
const noteTypes=[['cheer','กำลังใจ'],['gift','ของขวัญ'],['word','ทายคำ'],['note','ข้อความ']] as const;
type Kind=PairCard['type'];

function MakeMail({link}:{link:Connected}){
  const [kind,select]=useState<Kind>('cheer'),[cheer,choose]=useState(0),[present,gift]=useState<typeof parcels[number]>('tea');
  const [idx,setIdx]=useState(0),[note,write]=useState(''),[consent,check]=useState(false),[message,say]=useState('');
  const {pair:{me,people,data:d},busy,post}=link;
  const word=pairWords[idx],card=toWord(word);
  const pending=d.cards.some(c=>c.type==='word'&&c.day===d.today&&c.from===me&&!c.solved);
  const name=people[other(me)].nickname;
  const disabled=busy||d.sent[me]>=6||(kind==='note'&&(!consent||!note.trim()))||(kind==='word'&&pending)||(kind==='gift'&&d.given[me]);
  const value={cheer,gift:present,word:word.code,note:note.trim()}[kind];
  const send=async()=>{
    if(disabled)return;
    if(await post({action:'card',type:kind,value,...(kind==='note'?{consent:true}:{})})){
      say('ส่งให้ '+name+' แล้ว');write('');check(false);
    }
  };
  return <section className="duet-write">
    <div className="duet-flex"><h2>ส่งถึง {name}</h2><small>{6-d.sent[me]} ใบวันนี้</small></div>
    <div className="duet-choices" role="group" aria-label="ชนิดของบัตร">
      {noteTypes.map(([k,text])=><button key={k} aria-pressed={k===kind} onClick={()=>{select(k);say('');check(false)}}>{text}</button>)}
    </div>
    {kind==='cheer'&&<label>เลือกคำให้กำลังใจ<select value={cheer} onChange={e=>{choose(+e.target.value);say('')}}>
      {stickers.map((s,i)=><option key={s} value={i} lang="en">{s}</option>)}
    </select></label>}
    {kind==='gift'&&<>
      <div className="duet-parcels">
        {parcels.map(id=><button key={id} aria-pressed={present===id} onClick={()=>{gift(id);say('')}}>
          <img src={decoration(id)} alt=""/><span>{objects[id][0]}</span>{d.owned.includes(id)&&<small>มีแล้ว</small>}
        </button>)}
      </div>
      <small>{d.given[me]?'วันนี้ส่งของขวัญแล้ว พรุ่งนี้เลือกชิ้นใหม่ได้เลย':'ให้วันละชิ้น ทั้งคู่ใช้ตกแต่งห้องร่วมกันได้'}</small>
    </>}
    {kind==='word'&&<>
      <label>เลือกคำหรือวลี<select lang="en" value={idx} onChange={e=>{setIdx(+e.target.value);say('')}}>
        {pairWords.map((x,i)=><option key={x.code} value={i}>{x.word} · {x.scene}</option>)}
      </select></label>
      <div className="duet-tip"><p lang="en">{card.meaning}</p><p lang="en">{card.sentence}</p>
        <Listen src={cardAudio(card)} line={card.sentence} title="ฟังตัวอย่าง"/></div>
      {pending&&<small>รออีกคนทายคำก่อนหน้านี้ก่อน</small>}
    </>}
    {kind==='note'&&<>
      <label>ข้อความที่อีกฝ่ายจะเห็น · {note.length} / 180
        <textarea value={note} rows={3} maxLength={180} placeholder="เขียนเองหรือวางบางประโยคจาก Mr.Pete" onChange={e=>{write(e.target.value.replace(/[\r\n\t]/g,' '));check(false);say('')}}/>
      </label>
      <label className="duet-opt"><input type="checkbox" checked={consent} onChange={e=>check(e.target.checked)}/>
        แชร์เฉพาะข้อความด้านบน ระบบจะไม่ดึงแชตอื่นหรือบันทึกส่วนตัว</label>
    </>}
    <div className="duet-actions">
      <button className="camp-action" disabled={disabled} onClick={send}>{({cheer:'ส่งกำลังใจ',word:'ส่งคำให้ทาย',note:'ส่งข้อความ',gift:'ส่งของขวัญ'})[kind]} <Icon name="arrow" size={17}/></button>
      {message&&<small role="status">{message}</small>}
    </div>
  </section>;
}

function WordMail({link,card}:{link:Connected;card:PairCard}){
  const {p,update}=useStore(),item=wordOption(card.value)!;
  const word=toWord(item),saved=p.bookWords?.[exampleKey(word)];
  const [miss,tryAgain]=useState(-1);
  const play=card.from!==link.pair.me&&!card.solved;
  return <div className="duet-word">
    <div className="duet-actions"><strong lang="en">{word.word}</strong>
      <Listen line={word.word} src={cardWord(word)} title="ฟังคำ"/></div>
    {play?<><small>เลือกความหมายในบริบทนี้</small><p lang="en">{word.sentence}</p>
      {optionsFor(item,card.id).map((x,answer)=>
        <button className="duet-answer" lang="en" key={x.code} disabled={link.busy} onClick={async()=>{
          tryAgain(-1);
          if(!await link.post({action:'solve',card:card.id,answer}))tryAgain(answer);
        }}><span>{miss===answer?'↺':'ABC'[answer]}</span><span>{x.meaning}</span></button>)}
    </>:<><small>{card.solved?'ทายถูกแล้ว':'รออีกคนทายคำนี้'}</small>
      <p lang="en">{word.meaning}</p><p lang="en">{word.sentence}</p>
      <div className="duet-actions">
        <Listen src={cardAudio(word)} line={word.sentence} title="ฟังประโยค"/>
        <Listen src={cardDefinition(word)} line={word.meaning} title="ฟังความหมาย"/>
        {saved&&'word'in saved?<span>เก็บแล้ว</span>:<button className="camp-link" onClick={()=>update(p=>saveWord(p,word))}><Icon name="save" size={16}/>เก็บคำ</button>}
      </div>
    </>}
  </div>;
}

function MailItem({link,card}:{link:Connected;card:PairCard}){
  const {pair:{me,people}}=link,author=people[card.from];
  const own=card.from===me;
  const [confirm,ask]=useState(false);
  return <li className="duet-card" data-own={own}>
    <header className="duet-flex">
      <span><img src={avatarSrc(author.avatar,'hug',true)} alt=""/>{own?'คุณ':author.nickname} · {thaiDate(card.day,false)}</span>
      {own&&<button className="camp-link" onClick={()=>ask(!confirm)}>{confirm?'ยกเลิก':'ถอน'}</button>}
    </header>
    {card.type==='word'?<WordMail link={link} card={card}/>:
      card.type==='gift'?<div className="duet-actions"><img className="duet-gift" alt="" src={decoration(card.value)}/><span>{objects[card.value as keyof typeof objects][0]} · ใช้ในห้องคู่ได้แล้ว</span></div>:
      <p lang={card.type==='cheer'?'en':undefined}>{card.type==='cheer'?stickers[+card.value]:card.value}</p>}
    {confirm&&<div className="duet-actions">
      <small>ลบบัตรออกทั้งสองฝั่ง{card.type==='gift'?' ของที่ให้ยังอยู่ในห้อง':''}</small>
      <button className="camp-quiet" disabled={link.busy} onClick={()=>void link.post({action:'revoke',card:card.id})}>ยืนยันถอน</button>
    </div>}
  </li>;
}

export function PairMail({link}:{link:Connected}){
  const {cards}=link.pair.data;
  return <div className="duet-stack">
    <MakeMail link={link}/>
    <div className="duet-flex"><h3>บัตรของเรา</h3><small>เก็บ 20 ใบล่าสุด</small></div>
    {cards.length?<ul className="duet-stack">{cards.map(card=><MailItem key={card.id} card={card} link={link}/>)}</ul>:
      <p className="duet-muted">ลองส่งคำให้กำลังใจสั้น ๆ หลังจบฉากแรก</p>}
  </div>;
}
