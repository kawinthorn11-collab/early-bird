import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LibraryJacket } from './LibraryJacket';
import { asset } from './audio';
import { Icon } from './Icon';
import { bookUrl, GENRES } from './reading';
import { remaining } from './loans';
import { useLoans } from './LoanDesk';
import { useStore } from './store';
import { listState, openFromList } from './ui';
import {
  TITLE_COUNT, borrowedSpines, homeShelf, resumeBook, shelfTopics,
  type BookSpine, type HomeTopic,
} from './homeShelf';

function SpineCover({book}:{book:BookSpine}) {
  const [failed, fail]=useState(false);
  if (book.design) return <LibraryJacket book={book} design={book.design}/>;
  const src=book.kind==='cover' ? 'books/covers/'+book.id+'.webp'
    : import.meta.env.PROD ? 'thumbs/'+book.id+'.webp' : 'books/'+book.id+'/0.jpg';
  if (book.kind==='type' || failed) return <span className="spine-title" data-shelf={book.category} lang="en">
    <Icon name={book.category==='money'?'coin':book.category==='psychology'?'heart':'book'} size={25}/>
    <span>{book.title}</span>
    <small>{book.level} · {book.pages} pp</small>
  </span>;
  return <img className="spine-img" alt="" loading="lazy" width={300} height={425} src={asset(src)} onError={()=>fail(true)}/>;
}

export function TodayShelf({day}:{day:string}) {
  const {p}=useStore();
  const {loans,now}=useLoans();
  const [entry]=useState(()=>listState('/',{topic:'stories' as HomeTopic, page:0, campus:false}));
  const [topic, choose]=useState(entry.filters.topic);
  const [page, cycle]=useState(entry.filters.page);
  const [count, setCount]=useState(4);
  const shelf=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const panel=shelf.current;
    if (!panel) return;
    const fit=(width:number)=>setCount(width < 290 ? 2 : width < 434 ? 3 : 4);
    fit(panel.querySelector('.camp-picks')!.clientWidth);
    const observer = new ResizeObserver(([entry])=>fit(entry.contentRect.width));
    observer.observe(panel);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if (entry.y===undefined || entry.filters.campus) return;
    const frame = requestAnimationFrame(()=>shelf.current?.scrollIntoView({block:'center',behavior:'instant'}));
    return ()=>cancelAnimationFrame(frame);
  },[entry]);
  const open=(id:string, at?:number)=>openFromList('/',{topic,page},bookUrl(id,at));
  const resume=resumeBook(p,loans);
  const borrowed=borrowedSpines(loans).filter(({book})=>book!==resume?.book);
  const books=homeShelf(p,topic,day,page,count,[...loans.map(l=>l.book),resume?.book.id ?? '']);
  return <section ref={shelf} className="camp-paper camp-shelf" aria-labelledby="camp-shelf-h">
    <div className="camp-row"><h2 id="camp-shelf-h">ชั้นหนังสือ</h2>
      <a className="camp-link" href="#/books">ทั้งหมด {TITLE_COUNT} เล่ม <Icon name="next" size={16}/></a>
    </div>
    {resume && <button className="shelf-continue" onClick={()=>open(resume.book.id,resume.page)}>
      <Icon name="save" size={19}/>
      <span><small>{resume.page ? 'อ่านต่อ · หน้า '+resume.page+' / '+resume.book.pages : 'เริ่มอ่านเล่มที่ยืม'}
        {resume.loan && ' · '+remaining(resume.loan.due,now)}</small>
        <b lang="en">{resume.book.title}</b></span>
      <Icon name="next" size={17}/>
    </button>}
    {borrowed.length>0 && <div className="shelf-loans">{borrowed.map(({book,loan})=>
      <button key={book.id} onClick={()=>open(book.id)}>
        <span lang="en">{book.title}</span><small>{remaining(loan.due,now)}</small>
      </button>)}</div>}
    <div className="shelf-options" role="group" aria-label="ชั้นหนังสือแนะนำ">
      {shelfTopics.map(([key,label])=><button type="button" key={key} aria-pressed={key===topic}
        onClick={()=>{choose(key);cycle(0);}}>{label}</button>)}
      <button type="button" className="shelf-rotate" aria-label="เปลี่ยนหนังสือชุดถัดไป" title="ดูชุดถัดไป" onClick={()=>cycle(n=>n+1)}>
        <Icon name="repeat" size={18}/></button>
    </div>
    <span className="sr-only" role="status">{shelfTopics.find(t=>t[0]===topic)?.[1]} ชุดที่ {page+1} · {books.map(b=>b.title).join(', ')}</span>
    <div key={topic+page} className="camp-picks" style={{gridTemplateColumns:`repeat(${count}, minmax(0,1fr))`}}>
      {books.map(book=><button key={book.id} type="button" onClick={()=>open(book.id)} title={book.title}>
        <span className="camp-book"><SpineCover book={book}/></span>
        <b lang="en">{book.title}</b><small>{book.level} · {GENRES[book.category]}</small>
      </button>)}
    </div>
  </section>;
}
