import type {ReactNode} from 'react';
import {asset} from './audio';
import {avatarSrc,type AvatarId,type PetPose} from './avatars';
import type {RoomId,Photograph} from './nestProgress';
import {Companion} from './Companion';
import {place} from './roomWords';
import './nest.css';

export const decoration=(id:string)=>asset('camp/rooms/'+id+'.webp');
export const landscape=(id:RoomId,night=false)=>decoration(id+(night&&id!=='aurora'?'-night':''));
type Buddy={avatar:AvatarId;pose:PetPose};
type SceneProps={room:RoomId;photo:Photograph;live?:boolean;enter?:boolean;friend?:Buddy;small?:boolean;children?:ReactNode};
export function NestScene({room,photo,live=false,enter=false,friend,small=false,children}:SceneProps){
  const {avatar,pose,rug,item,night}=photo;
  return <div className="nest-scene" data-pair={!!friend} data-small={small}>
    <img className="nest-land" alt="" draggable="false" src={landscape(room,night)}/>
    {live&&(night||room==='aurora')&&<div className="nest-stars" aria-hidden="true"><i/><i/><i/></div>}
    <img className="nest-carpet" alt="" draggable="false" src={decoration(rug)}/>
    {item!=='empty'&&<img className="nest-thing" alt="" draggable="false" src={decoration(item)}/>}
    {live?<div className="nest-actor" data-enter={enter}><Companion size={336} pose={pose} interactive/></div>:
      <img className="nest-actor" alt="" draggable="false" src={avatarSrc(avatar,pose,small)}/>}
    {friend&&<img alt="" className="nest-actor nest-buddy" draggable="false" src={avatarSrc(friend.avatar,friend.pose,small)}/>}
    {children}
  </div>;
}

// A keepsake is reconstructed from known room assets. It never includes the
// account name, private conversations or the contents of the screen.
export async function picture(id:RoomId,photo:Photograph):Promise<Blob>{
  const r=place(id)!;
  const load=async(src:string)=>{
    const img=new Image();img.src=src;await img.decode();return img;
  };
  const [room,rug,buddy,item]=await Promise.all([load(landscape(id,photo.night)),load(decoration(photo.rug)),
    load(avatarSrc(photo.avatar,photo.pose)),photo.item==='empty'?undefined:load(decoration(photo.item))]);
  await document.fonts.ready;
  const canvas=document.createElement('canvas');canvas.width=1560;canvas.height=1272;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('canvas');
  ctx.scale(1.5,1.5);
  ctx.fillStyle='#fffbef';ctx.fillRect(0,0,1040,848);
  ctx.drawImage(room,40,40,960,640);
  ctx.drawImage(rug,230,502,580,152);
  if(item)ctx.drawImage(item,802,493,182,182);
  ctx.drawImage(buddy,348,275,344,344);
  ctx.fillStyle='#245247';ctx.font='600 28px Prompt, sans-serif';ctx.fillText(r.en,40,735,663);
  ctx.fillStyle='#233d42';ctx.font='400 30px Sarabun, sans-serif';ctx.fillText(r.line,40,785,935);
  ctx.textAlign='right';ctx.fillStyle='#a93e34';ctx.font='500 20px Prompt, sans-serif';
  ctx.fillText('Early Bird  ·  '+photo.day,996,735);
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('export')),'image/png'));
}
