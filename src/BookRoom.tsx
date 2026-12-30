import {useEffect,useMemo,useState} from 'react';
import {asset,stopAll} from './audio';
import {useStore} from './store';
import {go} from './ui';
import {Icon} from './Icon';
import {canStoreDrills} from './drillCache';
import {bookUrl,readMinutes,saveWord,GENRES,type Book,type Edition} from './reading';
import {Cover} from './BookControls';
import {BOOKS,NARRATED_BOOKS} from './bookCatalog';
import {wordProfile,coverage,pickBooks,readingWords,type BookIndex} from './bookMatch';
import {PACK_CHANGED,bytesIn,keepReading,removeReading,readingPacks,packable,readerMedia,type PackState} from './readingCache';
import {Listen} from './Listen';
import {cardWord,cardDefinition} from './wordAudio';
import type {Gloss} from './readerGloss';
import './book-room-plus.css';

let library:BookIndex|undefined;
async function load<T>(file:string){
  const r=await fetch(asset('books/'+file+'.json'));
  if(!r.ok)throw Error('Unavailable');
  return r.json() as Promise<T>;
}
function useBookIndex(){
  const [data,set]=useState(library);
  useEffect(()=>{
    if(data)return;
    let active=true;
    load<BookIndex>('reading-index').then(v=>{library=v;if(active)set(v)}).catch(()=>{if(active)set({})});
    return ()=>{active=false};
  },[data]);
  return data;
}
function usePacks(){
  const [saved,set]=useState(new Map<string,PackState>());
  useEffect(()=>{
    let active=true;
    function refresh(){readingPacks().then(v=>{if(active)set(v)}).catch(()=>{if(active)set(new Map())})}
    refresh();addEventListener(PACK_CHANGED,refresh);addEventListener('focus',refresh);
    return ()=>{active=false;removeEventListener(PACK_CHANGED,refresh);removeEventListener('focus',refresh)};
  },[]);
  return saved;
}
function Size({book}:{book:Book}){
  const [text,set]=useState('');
  useEffect(()=>{
    let active=true;
    if(canStoreDrills())readerMedia().then(m=>{
      if(active&&m.packs[book.id])set((bytesIn(m.packs[book.id])/1e6).toFixed(1)+' MB');
    }).catch(()=>{});
    return ()=>{active=false};
  },[book]);
  return text?<span> · {text}</span>:null;
}
function OfflineControl({book,state}:{book:Book;state?:PackState}){
  const [progress,set]=useState<'add'|'remove'|'error'|'confirm'|''>('');
  if(!packable(book))return null;
  const done=state==='ready',busy=progress==='add'||progress==='remove';
  const run=async(remove=false)=>{
    if(busy)return;
    set(remove?'remove':'add');
    try{
      if(remove)await removeReading(book);
      else {
        await keepReading(book,asset);
        if((await readingPacks()).get(book.id)!=='ready')throw Error('Incomplete');
      }
      set('');
    }catch{set('error')}
  };
  return <div className="br-store">
    <div className="br-buttons">
      {done?<strong>✓ พร้อมออฟไลน์</strong>:<button type="button" className="camp-quiet" onClick={()=>void run()} disabled={busy||!canStoreDrills()}>
        <Icon name="download" size={15}/>{busy?'กำลังตรวจไฟล์…':state?'อัปเดตชุดอ่าน':'เก็บเล่มนี้พร้อมเสียง'}<Size book={book}/>
      </button>}
      {state&&progress!=='confirm'&&<button type="button" className="camp-link" disabled={busy} onClick={()=>set('confirm')}>เอาออกจากเครื่อง</button>}
      {progress==='confirm'&&<>
        <button type="button" className="camp-quiet" onClick={()=>void run(true)}>ลบชุดออฟไลน์</button>
        <button type="button" className="camp-link" onClick={()=>set('')}>ยกเลิก</button>
      </>}
    </div>
    <small role="status">{!canStoreDrills()?'เปิดเว็บที่เผยแพร่ในเบราว์เซอร์ที่เก็บไฟล์ได้เพื่อใช้ออฟไลน์':progress==='error'?'เก็บไฟล์ไม่ครบ ลองตรวจพื้นที่ว่างและอินเทอร์เน็ต แล้วเปิดหน้าใหม่อีกครั้ง':
      state==='refresh'?'มีรุ่นใหม่หรือมีไฟล์หายไป อัปเดตก่อนตัดอินเทอร์เน็ต':
      'เก็บเฉพาะในเบราว์เซอร์นี้ ไม่กระทบประวัติหรือสิทธิ์ยืมหนังสือ'}</small>
  </div>;
}
function Details({book:b,detail}:{book:Book;detail?:Pick<Edition,'pages'|'senses'|'usages'>}){
  const {p,update}=useStore();
  const data=useBookIndex(),packs=usePacks();
  const [definitions,set]=useState<Gloss[]>();
  const [visible,toggle]=useState(false);
  const [guess,choose]=useState('');
  useEffect(()=>{
    let active=true;
    Promise.all(['meanings','english-plus'].map(file=>load<Gloss>(file).catch(()=>({})))).then(v=>{if(active)set(v)});
    return ()=>{active=false};
  },[]);
  const sample=data?.[b.id];
  const report=coverage(wordProfile(p),sample);
  const list=useMemo(()=>readingWords(p,b,sample,definitions??[],detail),[p,b,sample,definitions,detail]);
  const prompt=list.find(x=>x.due)??list[0];
  return <div className="br-details">
    <div className="br-summary">
      <b>{b.level} · {b.pages} หน้า · {b.pages>24?'ช่วงอ่านแรกประมาณ ':'ประมาณ '}{readMinutes(b)} นาที</b>
      {report&&sample?<><p>
        {report.percent==null?'ยังไม่มีผลทวนที่ตรงกัน':<>คุ้นแล้ว {report.known} จาก {report.total} คำ ({report.percent}%) · ถึงคิวทวน {report.revise} คำ</>}
      </p><small>{sample.kind==='story'?'นับคำไม่ซ้ำจากเรื่องเต็ม':'ดูจากคำคัดสรรหน้า '+sample.first+'–'+sample.last} · เทียบกับรูปคำในสมุดศัพท์ {report.unknown} คำยังไม่มีประวัติ</small></>:
        <small>{data?'ใช้คำจากบทฝึกของเล่มนี้ ยังไม่มีตัวอย่างเพียงพอสำหรับประเมินความคุ้นเคย':'กำลังเทียบคำกับสมุดศัพท์…'}</small>}
    </div>
    {list.length>0&&<>
      <button type="button" className="camp-quiet" aria-expanded={visible} onClick={()=>toggle(!visible)}>{visible?'เก็บรายการคำ':'เรียน '+list.length+' คำก่อนอ่าน'}<Icon name="down" size={16}/></button>
      {visible&&<div className="br-cards">
        {list.map(item=>{
          const {seen,due,...w}=item;
          return <article key={w.word}><div><small>หน้า {w.page} {due?' · ถึงคิวทวน':''}</small>
            <h3 lang="en">{w.word}</h3><p lang="en">{w.meaning}</p></div>
            <div className="br-buttons">
              <Listen line={w.word} src={cardWord(w)} title="ฟังคำ"/>
              <Listen line={w.meaning} src={cardDefinition(w)} title="ฟังความหมาย"/>
              {seen?<small>✓ เก็บแล้ว</small>:<button type="button" className="camp-link" onClick={()=>update(d=>saveWord(d,w))}>เก็บลงสมุด</button>}
            </div></article>
        })}
        {list.length>=2&&<div className="br-quiz">
          <h3>คำไหนตรงกับความหมายนี้</h3><p lang="en">{prompt.meaning}</p>
          <div className="br-buttons">{list.slice().sort((a,b)=>a.word.localeCompare(b.word)).map(w=><button className="camp-quiet" key={w.word} lang="en" onClick={()=>choose(w.word)}>{w.word}</button>)}</div>
          <small role="status">{guess&&(guess===prompt.word?'ถูกต้อง ลองมองหาคำนี้ในหน้า '+prompt.page:'ลองดูคำอื่นอีกครั้ง')}</small>
        </div>}
        <button className="camp-link" onClick={()=>go('/memory')}>ไปทวนตามความจำ</button>
      </div>}
    </>}
    <OfflineControl book={b} state={packs.get(b.id)}/>
  </div>
}
export function ReaderPrep({book,detail}:{book:Book;detail?:Pick<Edition,'pages'|'senses'|'usages'>}){
  const [open,toggle]=useState(false);
  return <div className="br-prep">
    <button className="camp-link" aria-expanded={open} onClick={()=>{stopAll();toggle(v=>!v)}}>
      <Icon name="layers" size={16}/>ศัพท์ก่อนอ่าน{packable(book)?' · เก็บออฟไลน์':''}<Icon name={open?'close':'down'} size={16}/>
    </button>
    {open&&<Details book={book} detail={detail}/>}
  </div>;
}

export function BookRoom({offline=false}:{offline?:boolean}){
  const {p}=useStore(),index=useBookIndex(),packs=usePacks();
  const [level,choose]=useState('');
  const list=useMemo(()=>pickBooks(BOOKS,p,index??{},level||undefined),[p,index,level]);
  const local=NARRATED_BOOKS.filter(b=>packs.has(b.id));
  const [limit,more]=useState(8);
  return <div className="camp-page br-page">
    <header className="camp-row">
      <button className="camp-link" onClick={()=>go('/books')}><Icon name="left" size={17}/>ห้องสมุด</button>
      <button className="camp-link" onClick={()=>go(offline?'/books/smart':'/books/offline')}>{offline?'แนะนำสำหรับฉัน':'ออฟไลน์ '+local.length+' เล่ม'}<Icon name="next" size={15}/></button>
    </header>
    <section className="camp-paper br-hero">
      <small>{offline?'OFFLINE LIBRARY':'MY READING LIST'}</small>
      <h1>{offline?'หนังสือในเครื่อง':'อ่านอะไรดีวันนี้'}</h1>
      <p>{offline?'เก็บเป็นรายเล่มได้ทั้งภาพ ตัวอ่าน PDF และเสียงแต่ละหน้า ครั้งแรกจะโหลดโปรแกรมอ่านและพจนานุกรมเพิ่ม ใช้ได้ในเบราว์เซอร์นี้':
        'แนะนำจากระดับการอ่าน คำที่ถึงคิวทวน และหมวดที่คุณชอบ ลองบทสั้นก่อน แล้วค่อยขยับไปอ่านเล่มยาว'}</p>
      {!offline&&<div className="br-buttons">{['','A1','A2','B1','B2','C1'].map(k=><button className="camp-quiet" key={k} aria-pressed={level===k} onClick={()=>choose(k)}>{k||'แนะนำ'}</button>)}</div>}
    </section>
    {offline&&<><h2>เก็บแล้ว {local.length} เล่ม</h2>
      {!local.length&&<p>ยังไม่มีไฟล์ในเครื่อง เลือกเล่มจากรายการด้านล่างได้เลย</p>}
      {local.map(b=><LocalRow key={b.id} book={b} state={packs.get(b.id)}/>)}
      <h2>เลือกจาก {NARRATED_BOOKS.length} เล่มที่มีเสียง</h2>
      {NARRATED_BOOKS.filter(b=>!packs.has(b.id)).sort((a,b)=>Number(!!b.original)-Number(!!a.original)||Number(!!b.pdf)-Number(!!a.pdf)).slice(0,limit).map(b=><LocalRow key={b.id} book={b}/>)}
      {limit+local.length<NARRATED_BOOKS.length&&<button className="camp-quiet" onClick={()=>more(limit+12)}>ดูเพิ่ม</button>}
    </>}
    {!offline&&list.map(({book:b,fit,reason})=><article className="camp-paper br-recommend" key={b.id}>
      <button type="button" className="br-cover" onClick={()=>go(bookUrl(b.id))} aria-label={'อ่าน '+b.title}><Cover book={b}/></button>
      <div><small>{b.level} · {GENRES[b.category]}</small><h2 lang="en">{b.title}</h2>
        <p>{reason}</p><p lang="en">{b.hook}</p>
        {fit&&fit.percent!==null&&<small>คุ้นแล้วจากสมุดศัพท์ {fit.known} จาก {fit.total} คำ{b.pdf&&b.pdf.document!=='picture'?'ในตัวอย่าง':''}</small>}
        <div className="br-buttons"><button className="camp-action" onClick={()=>go(bookUrl(b.id))}>{p.books?.[b.id]?.at?'อ่านต่อ':'เปิดอ่าน'}<Icon name="next" size={16}/></button></div>
      </div>
    </article>)}
  </div>
}
function LocalRow({book:b,state}:{book:Book;state?:PackState}){
  return <article className="camp-paper br-local">
    <button type="button" className="br-cover" onClick={()=>go(bookUrl(b.id))} aria-label={'อ่าน '+b.title}><Cover book={b}/></button>
    <div><small>{b.level} · {b.pages} หน้า</small>
      <h2 lang="en">{b.title}</h2><button className="camp-link" onClick={()=>go(bookUrl(b.id))}>เปิดอ่าน<Icon name="next" size={14}/></button></div>
    <OfflineControl book={b} state={state}/>
  </article>
}
