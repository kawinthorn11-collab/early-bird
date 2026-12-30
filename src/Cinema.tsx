import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {Icon} from './Icon';
import {go,listState,openFromList,scrollStudy} from './ui';
import {useStore} from './store';
import {asset} from './audio';
import {clipTime,youtubeThumb} from './lessonMedia';
import {useSignedIn} from './membership';
import {LoginGate} from './Account';
import {rounds,watchHistory,watchedSteps,forgetViewing,type Viewing} from './cinemaProgress';
import {shorts,cinemaItems,filmTopics,filmById,canWatch,defaultFilters,topics,filmTitle,browseFilms,recentFilms,type FilmTile} from './cinemaShelf';
import './cinema.css';

const Watch=lazy(()=>import('./CinemaWatch'));
const clock=(s:number)=>clipTime(Math.round(s));
const source=(film:FilmTile)=>film.story?'Early Bird Original':film.note?.video.channel;
function Poster({film:f,eager=false}:{film:FilmTile;eager?:boolean}){
  const [bad,fail]=useState(false);
  const img=f.story?asset('cinema/'+f.id+'.webp'):bad?asset('journey/scenes/'+['menu','cabin','desk','rail','bangkok','airport'][f.index!%6]+'.webp'):youtubeThumb(f.note!.video);
  return <img width="640" height="360" loading={eager?'eager':'lazy'} referrerPolicy="no-referrer"
    src={img} onError={()=>fail(true)} alt="" decoding="async" />;
}
type CatalogProps={film:FilmTile;view?:Viewing;play:(film:FilmTile)=>void;locked:boolean};
function FilmCard({film,view,play,locked}:CatalogProps){
  const progress=view?Math.min(100,view.seconds/film.length*100):0;
  return <button type="button" className="film-card" onClick={()=>play(film)}>
    <span className="film-art"><Poster film={film}/>
      {locked&&<span className="film-gate"><Icon name="lock" size={13}/> เข้าสู่ระบบ</span>}
      <span className="film-clock">{clock(film.length)}</span>
      {view&&<i style={{width:(view.done===63?100:progress)+'%'}}/>}
    </span>
    <b lang="en">{film.title}</b>
    <small>{film.level} · {view?view.done===63?'ฝึกครบแล้ว':rounds[view.step]+' · '+clock(view.seconds):film.story?film.name:source(film)}</small>
  </button>
}
function Rail({title,tiles,signed,play,showAll}:{
  title:string;tiles:FilmTile[];signed:boolean|null;play:(film:FilmTile)=>void;showAll:()=>void;
}){
  const {p}=useStore();
  const ref=useRef<HTMLDivElement>(null);
  const scroll=(sign:number)=>{
    const row=ref.current;
    if(row)row.scrollBy({left:sign*row.clientWidth*.84,behavior:'auto'});
  };
  if(!tiles.length)return null;
  return <section className="film-rail">
    <header><h2>{title}</h2>
      <button className="camp-link" onClick={showAll}>ดูทั้งหมด {tiles.length}<Icon name="next" size={15}/></button>
      <button className="film-nudge" aria-label={'เลื่อนซ้าย '+title} onClick={()=>scroll(-1)}><Icon name="previous" size={16}/></button>
      <button className="film-nudge" aria-label={'เลื่อนขวา '+title} onClick={()=>scroll(1)}><Icon name="next" size={16}/></button>
    </header>
    <div ref={ref} className="film-strip">
      {tiles.slice(0,8).map(f=><FilmCard key={f.id} film={f} locked={!canWatch(f,signed)} play={play} view={p.cinema?.[f.id]?.at!==p.cinema?.[f.id]?.cleared?p.cinema?.[f.id]:undefined}/>)}
      {tiles.length>8&&<button className="camp-quiet" onClick={showAll}>ดูอีก {tiles.length-8} ตอน <Icon name="next"/></button>}
    </div>
  </section>;
}
function Collection({signed}:{signed:boolean|null}){
  const {p,update}=useStore();
  const [entry]=useState(()=>listState('/cinema',defaultFilters));
  const [f,change]=useState(entry.filters);
  const [pick,choose]=useState<string>('');
  const [remove,confirm]=useState('');
  const hasFilters=!!(f.type||f.level||f.topic||f.q.trim());
  const list=browseFilms(f,p,signed);
  const recent=recentFilms(p);
  const ongoing=recent.find(item=>canWatch(item,signed)&&p.cinema?.[item.id]?.done!==63);
  const next=shorts.find(item=>!recent.includes(item));
  const focus=filmById(pick)??ongoing??next??shorts[0];
  const watches=new Map(watchHistory(p));
  const current=watches.get(focus.id);
  const play=(film:FilmTile)=>openFromList('/cinema',f,'/cinema/'+film.id);
  const refine=(changeBy:Partial<typeof defaultFilters>)=>{
    change(prev=>({...prev,max:16,...changeBy}));confirm('');
  };
  const toggle=(key:string)=>refine({type:f.type===key?'':key});
  const reset=()=>{change(defaultFilters);scrollStudy()};
  useEffect(()=>{
    if(entry.y===undefined)return;
    const id=requestAnimationFrame(()=>scrollStudy(entry.y));
    return()=>cancelAnimationFrame(id);
  },[entry]);
  return <div className="camp-page film-home">
    <header className="film-logo">
      <div><button className="camp-link" onClick={()=>go('/books')}><Icon name="left" size={16}/>ห้องสมุด</button>
        <h1>English Cinema</h1></div>
      <button className="camp-quiet" aria-pressed={f.type==='history'} onClick={()=>toggle('history')}><Icon name="clock" size={16}/>ประวัติ {recent.length||''}</button>
    </header>
    {!hasFilters&&<article className="film-feature">
      <div className="film-screen-art"><Poster key={focus.id} film={focus} eager/></div>
      <div className="film-intro">
        <div className="film-label"><Icon name="film" size={16}/>{current?'ดูต่อ · รอบ '+(current.step+1):source(focus)}</div>
        <h2 lang="en">{focus.title}</h2>
        <p>{focus.story?.cue??focus.note?.cue}</p>
        <div className="film-feature-foot"><button className="film-start" onClick={()=>play(focus)} data-start-audio>
          <Icon name="play" filled size={15}/>{current?.seconds?'ดูต่อ '+clock(current.seconds):'เริ่มดู'}</button>
          <span>{focus.level} · {clock(focus.length)}</span>
          <button className="film-next" onClick={()=>choose(shorts[(shorts.indexOf(focus)+1)%shorts.length].id)}
            aria-label="เปลี่ยนเรื่องแนะนำ"><Icon name="next" size={19}/></button>
        </div>
      </div>
    </article>}
    <section className="film-find" role="search" aria-label="ค้นหาคลิป">
      <label><Icon name="search" size={19}/><input aria-label="ค้นหาคลิป" placeholder="ค้นหาเรื่อง คำ หรือเลขด่าน" type="search" value={f.q} onChange={e=>refine({q:e.target.value})}/></label>
      <select aria-label="ระดับภาษา" value={f.level} onChange={e=>refine({level:e.target.value})}>
        <option value="">ทุกระดับ</option>
        {[...new Set(cinemaItems.map(t=>t.level))].sort().map(l=><option key={l}>{l}</option>)}
      </select>
      <select aria-label="หมวดคลิป" value={f.topic} onChange={e=>refine({topic:e.target.value})}>
        <option value="">ทุกหมวด</option>
        {topics.map(t=><option key={t} value={t}>{filmTopics[t][0]}</option>)}
      </select>
      <div className="film-types" role="group" aria-label="ประเภทคลิป">
        {[['','ทุกตอน'],['original','พีทกับพั้นช์'],['short','ไม่เกิน 3 นาที'],['free','เปิดได้เลย'],['course','คลิปประจำด่าน']].map(([key,label])=>
          <button key={key} aria-pressed={f.type===key} onClick={()=>toggle(key)}>{label}</button>)}
      </div>
    </section>
    {hasFilters?<section className="film-rail">
      <header><h2 aria-live="polite">{f.type==='history'?'ประวัติการดู':f.topic?filmTitle(f.topic):'พบ'} · {list.length} ตอน</h2>
        <button className="camp-link" onClick={reset}>ล้างตัวกรอง</button></header>
      {!list.length&&<p>{f.type==='history'&&!recent.length?'เมื่อเริ่มเล่นคลิป จะกลับมาดูต่อได้จากที่นี่':'ลองเปลี่ยนคำค้นหรือดูทุกระดับ'}</p>}
      {f.topic&&<p className="film-help">คัดตามหัวข้อคลิปและสถานการณ์ที่ฝึกต่อในบทเรียน</p>}
      <div className="film-grid">{list.slice(0,f.max).map(tile=><div key={tile.id}>
        <FilmCard film={tile} locked={!canWatch(tile,signed)} play={play} view={watches.get(tile.id)}/>
        {f.type==='history'&&<div className="film-forget">
          <small>ฝึกแล้ว {watchedSteps(watches.get(tile.id)!.done)}/6 รอบ</small>
          {remove===tile.id?<><button className="camp-link" onClick={()=>{update(d=>forgetViewing(d,tile.id));confirm('')}}>ลบประวัติตอนนี้</button>
            <button className="camp-link" onClick={()=>confirm('')}>ยกเลิก</button></>:<button className="camp-link" onClick={()=>confirm(tile.id)}>ลบ</button>}
        </div>}
      </div>)}</div>
      {list.length>f.max&&<button className="camp-quiet" onClick={()=>refine({max:f.max+16})}>ดูเพิ่มอีก {Math.min(list.length-f.max,16)} ตอน</button>}
    </section>:<>
      <Rail title="ดูต่อ" tiles={recent} signed={signed} play={play} showAll={()=>{refine({type:'history'});scrollStudy()}}/>
      <Rail title="Pete & Punch" tiles={shorts} signed={signed} play={play} showAll={()=>{refine({type:'original'});scrollStudy()}}/>
      <p className="film-help">เลือกจาก {cinemaItems.length} ตอน · จัดหมวดตามคลิปและสถานการณ์ฝึก มีซับแตะคำได้ใน {shorts.length} ตอนของพีทกับพั้นช์</p>
      {topics.map(t=><Rail title={filmTopics[t][1]} key={t} tiles={cinemaItems.filter(b=>b.topics.includes(t))}
        play={play} signed={signed} showAll={()=>{refine({topic:t});scrollStudy()}}/>)}
    </>}
    <footer className="film-foot">
      <button className="camp-link" onClick={()=>go('/path/videos')}>ดูคลิปตามลำดับด่าน</button>
      <button className="camp-link" onClick={()=>go('/words/cinema')}>คำที่เก็บจาก Cinema</button>
    </footer>
  </div>
}
export default function Cinema({id,anchor}:{id?:string;anchor?:string}){
  const signed=useSignedIn();
  const tile=filmById(id);
  if(!tile)return <Collection signed={signed}/>;
  if(!canWatch(tile,signed))return <LoginGate day={tile.day} checking={signed===null} back="/cinema"/>;
  return <Suspense fallback={<p className="center pad">เปิดตอนนี้…</p>}><Watch key={tile.id+'-'+(anchor??'')} tile={tile} anchor={anchor}/></Suspense>;
}
