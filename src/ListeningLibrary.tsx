import { useEffect, useMemo, useState } from 'react';
import { NARRATED_BOOKS, bookCoverUrl } from './bookCatalog';
import { type StoryMatch, listeningIndex, listeningMatches } from './listeningSearch';
import { printDesign } from './libraryPrint';
import { picturePage } from './pictureReadings';
import { excerptText } from './storyTiming';
import { Icon } from './Icon';
import { Companion } from './Companion';
import { Listen } from './Listen';
import { asset, stopAll } from './audio';
import { bookUrl } from './reading';
import { go, listState, openFromList, scrollStudy } from './ui';
import { StoryCredit } from './StoryCredit';
import { PhraseTrail } from './PhraseTrail';
import './listening-library.css';

const levels=[...new Set(NARRATED_BOOKS.map(b=>b.level))].sort();
const examples=['please','chop','Can I','thank you','water','How much','Would you like','work','Where is','sorry'];
const batch=12;
type Index=ReturnType<typeof listeningIndex>;
let cache:Index|undefined;

function Hit({item,open,listenFirst}:{item:StoryMatch;open:()=>void;listenFirst:boolean}) {
  const [shown,reveal]=useState(false);
  useEffect(()=>reveal(false),[listenFirst,item]);
  const {book,edition:ed,page,line,from,to,range}=item;
  const text=excerptText(line);
  const offset=text===line || line.startsWith(text)?0:1;
  const clip={line,src:picturePage(book.id,page)?.src??'books/'+book.id+'/'+page+'.webm',range};
  return <article className="listen-hit">
    <button className="listen-source" type="button" onClick={open}>
      {book.pdf ? <i aria-hidden="true" className="listen-picture" style={{backgroundPosition:printDesign(book).position}}/>
        : <img src={bookCoverUrl(book)} alt="" loading="lazy" width={40} height={52}/>}
      <span><strong lang="en">{book.title}</strong><small>{book.level} · หน้า {page}</small></span>
      <Icon name="next" size={19}/>
    </button>
    {(!listenFirst || shown) && <p lang="en">{text.slice(0,from-offset)}<mark>{line.slice(from,to)}</mark>{text.slice(to-offset)}</p>}
    {listenFirst && <button type="button" className="camp-link listen-hint" onClick={()=>reveal(!shown)} aria-expanded={shown}>
      <Icon name="book" size={16}/>{shown?'ซ่อนอีกครั้ง':'ดูประโยค'}
    </button>}
    <div className="listen-actions">
      <Listen title="ฟังประโยค" {...clip}/>
      <Listen slow {...clip}/>
      <button type="button" className="camp-link" onClick={open}>เปิดหน้า {page}<Icon name="next" size={16}/></button>
    </div>
    <StoryCredit edition={ed} original={book.original}/>
  </article>;
}

export default function ListeningLibrary({practice=false,start}:{practice?:boolean;start?:string}) {
  const [entry]=useState(()=>{
    const seed=history.state?.ebSeed?.phrase;
    const q=typeof seed==='string' && /[a-z]/i.test(seed) && !/[\u0E00-\u0E7F]/.test(seed) ? seed.slice(0,80) : 'please';
    return listState('/books/listen',{q,level:'',limit:batch,listenFirst:false});
  });
  const [view,setView]=useState(entry.filters);
  const [index,ready]=useState(cache);
  const [error,fail]=useState(false);
  const [attempt,retry]=useState(0);
  const {q,level,limit,listenFirst}=view;
  const back=history.state?.ebBack==='/words'?'/words':'/books';
  useEffect(()=>{
    if (cache) return;
    const controller=new AbortController();
    fetch(asset('books/listening.json'),{signal:controller.signal})
      .then(r=>{if(!r.ok)throw Error('Unavailable');return r.json();})
      .then(data=>{
        if (controller.signal.aborted) return;
        cache=listeningIndex(data,NARRATED_BOOKS);
        ready(cache);
      }).catch(()=>{if(!controller.signal.aborted)fail(true);});
    return ()=>controller.abort();
  },[attempt]);

  useEffect(()=>{
    if (!index || entry.y===undefined) return;
    const frame=requestAnimationFrame(()=>scrollStudy(entry.y));
    return ()=>cancelAnimationFrame(frame);
  },[index,entry]);
  useEffect(()=>()=>stopAll(),[]);
  const matches=useMemo(()=>index && !practice ? listeningMatches(index,q,level) : [],[index,q,level,practice]);
  const count=new Set(matches.map(m=>m.book.id)).size;
  const change=(patch:Partial<typeof view>)=>{
    stopAll();
    setView({...view,limit:batch,...patch});
  };
  const open=(item:StoryMatch)=>{
    stopAll();
    openFromList('/books/listen',view,bookUrl(item.book.id,item.page),{sentence:item.number});
  };
  const fromGames=history.state?.ebBack==='/games';
  if (practice) return <div className="camp-page folio listen-library phrase-trail">
    <button type="button" className="camp-link listen-back" onClick={()=>go(fromGames?'/games':'/books/listen')}>
      <Icon name="left" size={17}/>{fromGames?'เกมฝึกภาษา':'ฟังจากหนังสือ'}
    </button>
    {error ? <div className="camp-paper folio-empty"><h2>เปิดด่านฟังวลีไม่ได้</h2>
      <button type="button" className="camp-action" onClick={()=>{fail(false);retry(a=>a+1);}}>ลองใหม่</button></div>
    : index ? <PhraseTrail index={index} start={start}/> : <p role="status">กำลังเตรียมด่าน…</p>}
  </div>;
  return <div className="camp-page folio listen-library">
    <nav className="listen-doors" aria-label="ฝึกกับหนังสือ">
      <button type="button" className="camp-link listen-back" onClick={()=>go(back)}>
        <Icon name="left" size={17}/>{back==='/words'?'สมุดศัพท์':'ห้องสมุด'}
      </button>
      <button type="button" className="camp-quiet play-phrases" onClick={()=>openFromList('/books/listen',view,'/books/phrases')}>
        <Icon name="trail" size={18}/>เล่นด่านฟังวลี<Icon name="next" size={16}/>
      </button>
    </nav>
    <header className="folio-heading">
      <Companion pose="listen" size={112}/>
      <div><h1>ฟังจากหนังสือ</h1>
        <p>{index ? index.length.toLocaleString('en-US')+' ประโยค · ' : ''}หนังสือภาพ {NARRATED_BOOKS.length} เล่ม</p>
      </div>
    </header>
    <section className="folio-tools" aria-label="ค้นประโยค">
      <div className="listen-fields" role="search" aria-label="ค้นหาในเรื่อง">
        <label className="folio-search">
          <Icon name="search" size={20}/>
          <input type="search" lang="en" maxLength={80} value={q} aria-label="ค้นคำหรือวลีภาษาอังกฤษ" autoCapitalize="none"
            placeholder="คำหรือวลีภาษาอังกฤษ" onChange={e=>change({q:e.target.value})}/>
        </label>
        <select aria-label="ระดับภาษา" value={level} onChange={e=>change({level:e.target.value})}>
          <option value="">ทุกระดับ</option>
          {levels.map(l=><option key={l}>{l}</option>)}
        </select>
      </div>
      <nav className="folio-tabs" aria-label="ลองฟังคำเหล่านี้">
        {examples.map(t=><button key={t} lang="en" aria-pressed={t.toLowerCase()===q.trim().toLowerCase()}
          onClick={()=>change({q:t})}>{t}</button>)}
      </nav>
    </section>
    <section className="folio-results">
      {error ? <div className="camp-paper folio-empty"><h2>เปิดคลังประโยคไม่ได้</h2>
        <button type="button" className="camp-action" onClick={()=>{fail(false);retry(a=>a+1);}}>ลองใหม่</button>
      </div> : !index ? <p role="status">กำลังเปิดคลังประโยค…</p> : !matches.length ?
        <div className="camp-paper folio-empty" role="status">
          <h2>{!q.trim()?'อยากฟังคำไหน':!/[a-z0-9]/i.test(q)?'ลองค้นด้วยคำภาษาอังกฤษ':'ยังไม่เจอประโยคที่ตรงกัน'}</h2>
          <p>{level?'ลองเปลี่ยนระดับภาษา หรือใช้วลีที่สั้นลง':'พิมพ์คำเต็มหรือวลีสั้น ๆ เช่น Can I'}</p>
          <button type="button" className="camp-quiet" onClick={()=>change({level:'',q:level && q.trim()?q:'Can I'})}>
            {level && q.trim()?'ดูทุกระดับ':'ลองฟัง Can I'}
          </button>
        </div> :
        <>
          <div className="camp-row">
            <h2 role="status" aria-atomic="true">{matches.length.toLocaleString('en-US')} ประโยค <small>จาก {count} เล่ม</small></h2>
            <button type="button" className="camp-link listen-first" title="ซ่อนประโยคแล้วเปิดดูทีละตัวอย่าง" aria-pressed={listenFirst}
              onClick={()=>setView({...view,listenFirst:!listenFirst})}>
              <Icon name={listenFirst?'check':'headset'} size={16}/>ฟังก่อนอ่าน
            </button>
          </div>
          <div className="listen-grid">
            {matches.slice(0,limit).map(m=><Hit key={m.book.id+'-'+m.page+'-'+m.number} item={m} listenFirst={listenFirst} open={()=>open(m)}/>)}
          </div>
          {matches.length>limit && <button type="button" className="camp-quiet folio-load" onClick={()=>setView({...view,limit:limit+batch})}>
            ดูเพิ่มอีก {Math.min(batch,matches.length-limit)} ประโยค<Icon name="down" size={17}/>
          </button>}
        </>}
    </section>
  </div>;
}
