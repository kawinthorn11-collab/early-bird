import {useEffect,useRef,useState} from 'react';
import {useStore} from './store';
import {Icon} from './Icon';
import {Listen} from './Listen';
import {landscape,NestScene,picture} from './NestScene';
import {type RoomId,frameRoom} from './nestProgress';
import {locations,place} from './roomWords';
import {thaiDate} from './dates';
import {stopAll} from './audio';

export function PetAlbum({start,points,visit}:{start?:RoomId;points:number;visit:(id:RoomId)=>void}){
  const {p,update}=useStore();
  const [selected,view]=useState<RoomId|undefined>(start);
  const [remove,confirm]=useState(false);
  const [link,setLink]=useState('');
  const [error,message]=useState('');
  const [working,busy]=useState(false);
  const image=useRef<HTMLAnchorElement>(null);
  const r=place(selected);
  const album=p.nest?.album;
  const photo=r&&album?.[r.id]?.value;
  const count=locations.filter(t=>album?.[t.id]?.value).length;
  const select=(id?:RoomId)=>{
    stopAll();view(id);confirm(false);setLink('');message('');
  };
  const render=async()=>{
    if(!r||!photo||working)return;
    busy(true);message('');
    try{
      const blob=await picture(r.id,photo);
      setLink(URL.createObjectURL(blob));
    }catch{message('เตรียมรูปไม่ได้ ลองเชื่อมต่ออินเทอร์เน็ตแล้วกดอีกครั้ง')}
    finally{busy(false)}
  };
  useEffect(()=>{
    if(!link)return;
    image.current?.click();
    return()=>URL.revokeObjectURL(link);
  },[link]);
  return <section className="nest-panel">
    <div className="nest-bar"><h2>สมุดภาพ</h2><small>{count} / {locations.length} รูป</small></div>
    {r&&photo?<div className="nest-picture">
      <NestScene room={r.id} photo={photo}/>
      <div className="nest-bar"><strong>{r.title}</strong><small>{thaiDate(photo.day)}</small></div>
      <blockquote lang="en">{r.line}</blockquote>
      <div className="nest-row">
        <Listen src={'camp/say/'+r.id+'.webm'} line={r.line} title="ฟัง"/>
        {link?<a ref={image} href={link} download={'Early-Bird-'+r.id+'-'+photo.day+'.png'}>ดาวน์โหลด PNG</a>:
          <button className="camp-link" disabled={working} onClick={render}><Icon name="download" size={15}/>{working?'เตรียมรูป…':'ดาวน์โหลด'}</button>}
        <button className="camp-link" disabled={working} onClick={()=>confirm(!remove)}><Icon name="trash" size={15}/>{remove?'ยกเลิก':'ลบ'}</button>
      </div>
      {remove&&<button className="camp-quiet" onClick={()=>{update(d=>frameRoom(d,r.id,null));select()}}>ยืนยันลบรูปนี้</button>}
      <button className="camp-link" disabled={working} onClick={()=>select()}><Icon name="left" size={15}/>ดูสมุดทั้งเล่ม</button>
      {error&&<p role="alert">{error}</p>}
    </div>:<>
      <p>เก็บรูปโปรดได้ห้องละหนึ่งใบ เปิดฟังประโยคประจำห้องหรือดาวน์โหลดเก็บไว้ได้</p>
      <div className="nest-contact">
        {locations.map(t=>{
          const frame=album?.[t.id]?.value;
          return <button type="button" key={t.id} disabled={points<t.need&&!frame} onClick={()=>frame?select(t.id):visit(t.id)}>
            {frame?<NestScene photo={frame} room={t.id} small/>:<img alt="" src={landscape(t.id)}/>}
            <b>{t.title}</b>
            <small>{frame?thaiDate(frame.day,false):points<t.need?'เมื่อมี '+t.need+' แต้ม':'ไปถ่ายรูป'}</small>
          </button>
        })}
      </div>
    </>}
  </section>;
}
