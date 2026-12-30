import {useEffect,useMemo,useRef,useState} from 'react';
import {speak,stopAll} from './audio';
import {useStore} from './store';
import {go} from './ui';
import {Cover} from './BookControls';
import {Icon} from './Icon';
import {NARRATED_BOOKS,bookFile} from './bookCatalog';
import {bookUrl,type Book,type Edition} from './reading';
import {pictureReading,picturePage} from './pictureReadings';
import {maxQueue,setQueue,heardPage} from './shelfProgress';
import {readingPacks} from './readingCache';
import {pickBooks} from './bookMatch';
import {StoryCredit} from './StoryCredit';
import './book-room-plus.css';

const byId=new Map(NARRATED_BOOKS.map(b=>[b.id,b]));
const start=(b:Book)=>b.pdf?2:1;
const last=(b:Book)=>b.pages-(b.pdf?1:0);
async function sourceOf(b:Book):Promise<Edition>{
  if(b.pdf){
    const {pages}=pictureReading(b.id)!;
    return {id:b.id,pages,author:b.pdf.author??'',illustrator:b.pdf.illustrator??'',rights:b.pdf.rights??'',file:'',other:''};
  }
  const r=await fetch(bookFile(b.id,'pages.json'));
  if(!r.ok)throw Error('No story');
  const ed=await r.json() as Edition;
  if(ed.id!==b.id||ed.pages.length!==b.pages)throw Error('Unexpected story');
  return ed;
}
export default function StoryQueue(){
  const {p,update}=useStore();
  const [suggested]=useState(()=>pickBooks(NARRATED_BOOKS,p,{}).map(x=>x.book.id).slice(0,3));
  const init=p.shelf?.queue;
  const ids=init?.ids.filter(id=>byId.has(id))??suggested;
  const index=Math.min(init?.index??0,ids.length),now=byId.get(ids[index]);
  const page=now?Math.min(last(now),Math.max(start(now),init?.page??1)):1;
  const run=useRef(0);
  const [cache,keep]=useState<Record<string,Edition>>({});
  const [error,fail]=useState(false),[playing,play]=useState(false),[slow,rate]=useState(false),[text,show]=useState(false);
  const [query,filter]=useState(''),[local,limit]=useState(false),[stored,store]=useState(new Set<string>());
  const [retry,refresh]=useState(0);
  const current=now&&cache[now.id],phrase=current?.pages[page-1];
  const stop=()=>{run.current++;play(false);stopAll()};
  useEffect(()=>{
    let live=true;
    readingPacks().then(saved=>{if(live)store(new Set([...saved].filter(r=>r[1]==='ready').map(r=>r[0])))}).catch(()=>{});
    return ()=>{live=false;run.current++;stopAll()};
  },[]);
  useEffect(()=>{
    let active=true;
    if(now&&!current)sourceOf(now).then(ed=>{if(active)keep(c=>({...c,[now.id]:ed}))}).catch(()=>{if(active){fail(true);play(false)}});
    return ()=>{active=false};
  },[now,current,retry]);
  const schedule=(queue:string[],i:number,n:number)=>{
    stop();fail(false);update(d=>setQueue(d,queue,i,n));
  };
  useEffect(()=>{
    if(!playing||!now||!phrase)return;
    const token=++run.current;
    const key=now.id;
    let finished=false,missing=false;
    void speak(phrase,'reader',{slow,src:picturePage(key,page)?.src??'books/'+key+'/'+page+'.webm',
      onEnded:()=>{finished=true},onUnavailable:()=>{missing=true}}).then(()=>{
      if(run.current!==token)return;
      if(!finished){if(missing)fail(true);play(false);return}
      const end=page===last(now),i=index+Number(end);
      update(d=>{
        const prev=d.shelf?.queue;
        if(!prev||prev.index!==index||prev.ids[index]!==key)return;
        heardPage(d,key,page);
        setQueue(d,ids,i,end?1:page+1);
      });
      if(i===ids.length)play(false);
    }).catch(()=>{if(run.current===token){play(false);fail(true)}});
    return ()=>{if(run.current===token){run.current++;stopAll()}};
  },[now,index,phrase,playing,page,slow,ids.join('|')]);
  const choices=useMemo(()=>NARRATED_BOOKS.filter(b=>(!local||stored.has(b.id))&&
    (b.title+' '+b.level).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>Number(!!b.original)-Number(!!a.original)),[query,local,stored]);
  const add=(id:string)=>schedule([...ids,id],index,page);
  return <div className="camp-page br-page">
    <header className="camp-row"><button className="camp-link" onClick={()=>go('/books')}><Icon name="left"/>ห้องสมุด</button>
      <button className="camp-link" onClick={()=>go('/books/offline')}>เก็บออฟไลน์</button></header>
    <section className="camp-paper br-radio">
      <small>STORY RADIO</small><h1>ฟังนิทานต่อเนื่อง</h1>
      {now?<><article className="br-tune">
        <div className="br-cover"><Cover book={now}/></div><div>
          <small>เรื่อง {index+1} / {ids.length} · {now.level}</small>
          <h2 lang="en">{now.title}</h2>
          <p>หน้า {page} / {last(now)}</p>
          <button className="camp-link" onClick={()=>go(bookUrl(now.id,page))}>เปิดอ่านหน้านี้</button>
        </div>
      </article>
      {text&&phrase&&<blockquote lang="en" className="br-quote">{phrase}</blockquote>}
      <div className="br-buttons">
        <button className="camp-action" disabled={!phrase&&!error} onClick={()=>{
          if(playing){stop();return}
          if(!init)update(d=>setQueue(d,ids,index,page));
          if(error){refresh(v=>v+1);fail(false)}
          play(true);
        }}>{playing?'พักเสียง':error?'ลองอีกครั้ง':index||page>start(now)?'ฟังต่อ':'เริ่มฟัง'}</button>
        <button className="camp-quiet" onClick={()=>show(!text)}>{text?'ซ่อนข้อความ':'ดูข้อความ'}</button>
        <button className="camp-link" aria-pressed={slow} onClick={()=>rate(!slow)}>{slow?'ช้า 0.76×':'ปกติ 1×'}</button>
      </div>
      <div className="br-buttons">
        <button className="camp-link" disabled={!index&&page===start(now)} onClick={()=>page>start(now)?schedule(ids,index,page-1):schedule(ids,index-1,last(byId.get(ids[index-1])!))}>ย้อนหน้า</button>
        <button className="camp-link" disabled={index===ids.length-1&&page===last(now)} onClick={()=>page<last(now)?schedule(ids,index,page+1):schedule(ids,index+1,1)}>ข้ามหน้า</button>
      </div>
      {error&&<p role="alert">เปิดเสียงไม่ได้ ลองตรวจอินเทอร์เน็ตหรือเก็บเรื่องนี้ไว้ออฟไลน์</p>}
      {current&&<StoryCredit edition={{...current,pages:[]}} original={now.original}/>}</>:
      ids.length?<><p>จบรายการแล้ว ลองเล่าเรื่องโปรดหนึ่งประโยค</p>
        <button className="camp-quiet" onClick={()=>schedule(ids,0,1)}>ฟังอีกครั้ง</button></>:<p>เพิ่มเรื่องที่อยากฟังได้ด้านล่าง</p>}
    </section>
    <section className="camp-paper br-list">
      <h2>รายการของฉัน · {ids.length}/{maxQueue}</h2>
      <small>เก็บหน้าที่ฟังถึงไว้ให้ ฟังจบแล้วจะเล่นเล่มถัดไปเอง</small>
      {ids.map((id,i)=><div key={id} className="br-row">
        <button className="camp-link" aria-current={i===index} onClick={()=>schedule(ids,i,1)}>{i+1}. {byId.get(id)!.title}</button>
        <button className="camp-link" aria-label={'เอาออก '+byId.get(id)!.title} onClick={()=>schedule(ids.filter(k=>k!==id),index-Number(i<index),i===index?1:page)}><Icon name="close"/></button>
      </div>)}
    </section>
    {ids.length<maxQueue&&<section className="camp-paper br-list"><h2>เพิ่มเรื่อง</h2>
      <input aria-label="หาเรื่องที่จะฟัง" type="search" placeholder="ชื่อเรื่องหรือระดับภาษา" value={query} onChange={e=>filter(e.target.value)}/>
      {stored.size>0&&<label><input type="checkbox" checked={local} onChange={e=>limit(e.target.checked)}/> แสดงเฉพาะเล่มที่เก็บไว้ในเครื่อง</label>}
      {choices.filter(b=>!ids.includes(b.id)).slice(0,10).map(b=><div key={b.id} className="br-row"><span>{b.level} · <span lang="en">{b.title}</span></span>
        <button className="camp-link" onClick={()=>add(b.id)}>เพิ่ม</button></div>)}
      {!choices.length&&<small>ไม่พบเรื่องที่ตรงกัน</small>}
    </section>}
  </div>
}
