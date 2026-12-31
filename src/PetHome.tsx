import {useEffect,useRef,useState} from 'react';
import {useStore} from './store';
import {Icon} from './Icon';
import {LevelUp,Growth,useCompanion} from './Pet';
import {AvatarPicker} from './Companion';
import {PetPantry} from './PetPantry';
import {PetQuest} from './PetQuest';
import {PetAlbum} from './PetAlbum';
import {Listen} from './Listen';
import {todayISO} from './dates';
import {stopAll} from './audio';
import {PET_LEVELS,type Food} from './petCare';
import {POSES,avatarSrc,companionId,companionName,type PetPose} from './avatars';
import {frameRoom,design,extras,objects,rugs,roomPreferences,isEvening,roomPose,type Photograph,type RoomId} from './nestProgress';
import {locations,place,roomFor,type Room} from './roomWords';
import {NestScene,decoration,landscape} from './NestScene';
import {go,scrollStudy} from './ui';

const sections=[
  ['rooms','home','ห้อง'],['style','paw','เพื่อน'],['decor','layers','ของแต่ง'],
  ['food','cutlery','อาหาร'],['album','journal','สมุดภาพ'],
] as const;
type Section=typeof sections[number][0];
export default function PetPage({target,word}:{target?:string;word?:string}){
  const {p,s,update,setSettings}=useStore();
  const {food,lv,name,feed,reaction,status}=useCompanion();
  const [now,time]=useState(()=>new Date());
  const today=todayISO(now),pts=lv.points;
  const [panel,change]=useState<Section>(target==='album'?'album':target==='food'?'food':'rooms');
  const [notice,say]=useState('');
  const [zoom,view]=useState<RoomId>();
  const [levelUp,setLevelUp]=useState<number>();
  const [retake,replace]=useState(false);
  const [peek,show]=useState<RoomId>();
  const [checking,tryOn]=useState<PetPose>();
  const direct=word&&/^[1-3]$/.test(word)&&place(target)?Number(word)-1:undefined;
  const [task,play]=useState<'quiz'|'word'|undefined>(direct!==undefined?'word':undefined);
  const [welcome,arrive]=useState(status.daysMissed>=2);
  const prefs=roomPreferences(p,pts);
  const savedRoom=roomFor(prefs.room,pts);
  const room=place(task==='word'?target:peek)??savedRoom;
  const preview=room.need>pts;
  const evening=isEvening(prefs.light,now.getHours());
  const look=roomPose(prefs.look,p.nest?.look?undefined:s.petStyle,prefs.light==='night'||prefs.light==='auto'&&(now.getHours()>=22||now.getHours()<6),room.id);
  const pose=reaction?'win':checking??(welcome?'hello':look);
  const avatar=companionId(s.avatar);
  const photo:Photograph={day:today,avatar,night:evening,pose,rug:prefs.rug,item:prefs.item};
  const next=locations.find(r=>r.need>pts);
  const unlocked=locations.filter(r=>r.need<=pts).length;
  const completed=!!p.days[today]?.done.includes('nest-find');
  const hero=useRef<HTMLDivElement>(null);
  const aside=useRef<HTMLElement>(null);
  useEffect(()=>{
    const timer=window.setInterval(()=>time(new Date()),60000);
    const wake=()=>{if(!document.hidden)time(new Date())};
    document.addEventListener('visibilitychange',wake);
    return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',wake);stopAll()};
  },[]);
  useEffect(()=>{
    if(welcome){const t=window.setTimeout(()=>arrive(false),4500);return()=>clearTimeout(t)}
  },[welcome]);
  useEffect(()=>{
    if(!notice)return;
    const t=window.setTimeout(()=>say(''),4700);return()=>clearTimeout(t);
  },[notice]);
  const reset=()=>{stopAll();show(undefined);tryOn(undefined);arrive(false);replace(false);say('');view(undefined)};
  const jump=(key:Section,scroll=false)=>{
    reset();play(undefined);change(key);
    if(scroll)requestAnimationFrame(()=>aside.current?.scrollIntoView({block:'start'}));
  };
  const choose=(r:Room)=>{
    reset();
    if(r.need<=pts){
      update(d=>design(d,'room',r.id));say('ย้ายมาที่'+r.title+'แล้ว');
    }else show(r.id);
    if(hero.current&&hero.current.getBoundingClientRect().top<0)hero.current.scrollIntoView({block:'start'});
  };
  const give=(items:Food[])=>{
    const after=feed(items);if(after)setLevelUp(after);
    const total=pts+items.reduce((sum,f)=>sum+f.pts,0);
    const opened=locations.filter(r=>r.need>pts&&r.need<=total);
    if(opened.length)say('เปิดห้องใหม่แล้ว · '+opened.map(r=>r.title).join(' และ '));
    if(hero.current&&hero.current.getBoundingClientRect().top<0)hero.current.scrollIntoView({block:'start'});
  };
  const save=()=>{
    if(preview||checking)return;
    if(p.nest?.album?.[room.id]?.value&&!retake){replace(true);return}
    const frame={...photo};
    update(d=>frameRoom(d,room.id,frame));jump('album');view(room.id);say('เก็บรูปไว้ในสมุดแล้ว');
  };
  const dress=(k:PetPose|'auto')=>{
    reset();
    if(k!=='auto'&&(extras[k]??0)>pts)tryOn(k);
    else{
      update(d=>design(d,'look',k));
      setSettings({petStyle:k==='auto'?undefined:k});
      say(k==='auto'?'ให้น้องเลือกท่าตามห้องและเวลา':'เปลี่ยนเป็น'+POSES[k]+'แล้ว');
    }
    if(hero.current&&hero.current.getBoundingClientRect().top<0)hero.current.scrollIntoView({block:'start'});
  };
  const home=()=>{reset();play(undefined);scrollStudy()};
  const previewLabel=preview?'เปิดห้องนี้ได้อีก '+(room.need-pts)+' แต้ม':checking?'ใส่ได้อีก '+((extras[checking]??0)-pts)+' แต้ม':'';
  return <div className="nest-home camp-page">
    <header className="nest-heading">
      <div><p>DENALI · {unlocked} / {locations.length} ห้อง</p><h1>ห้องของ{name}</h1></div>
      <button className="camp-link" onClick={()=>go('/')}><Icon name="left" size={16}/>วันนี้</button>
    </header>
    <div className="nest-columns">
      <div ref={hero} className="nest-left">
        {task?<PetQuest room={room} photo={photo} word={task==='word'?direct:undefined} close={home} feed={()=>jump('food',true)}/>:
        <section className="camp-paper nest-homebase" aria-label="ห้องของเพื่อน">
          <NestScene room={room.id} photo={photo} live enter={welcome}>
            <div className="nest-location"><Icon name="pin" size={14}/>{room.place}</div>
            {reaction&&<span aria-hidden="true" className="camp-bite">{reaction.dish.emoji}</span>}
            {lv.level>=15&&<i className="camp-award" aria-hidden="true">{lv.level>=25?'👑':'🎓'}</i>}
          </NestScene>
          <div className="nest-panel">
            <div className="nest-bar">
              <div><small>{room.en}</small><h2>{room.title}</h2></div>
              {previewLabel?<button className="camp-quiet" onClick={reset}>จบการลอง</button>:
              <button className="camp-quiet" onClick={save}><Icon name="camera" size={17}/>ถ่ายรูป</button>}
            </div>
            {retake?<div className="nest-row"><p>แทนที่รูปเดิมของห้องนี้ไหม</p>
              <button className="camp-quiet" onClick={save}>ใช้รูปใหม่</button>
              <button className="camp-link" onClick={()=>replace(false)}>เก็บรูปเดิม</button></div>:null}
            {(previewLabel||notice||reaction||welcome)&&<div className="nest-note" role="status">
              {previewLabel?'กำลังลองดู · '+previewLabel:notice||(reaction?'อร่อยมาก! +'+reaction.total+' แต้ม':welcome?'ดีใจที่กลับมานะ วันนี้ลองฟังสักประโยคด้วยกันไหม':status.headline)}
            </div>}
            <div className="nest-saying"><p lang="en">{room.line}</p><Listen line={room.line} src={'camp/say/'+room.id+'.webm'} title="ฟัง"/></div>
            {!previewLabel&&<div className="nest-row nest-start">
              <button className="camp-action" data-start-audio onClick={()=>{reset();play('quiz');scrollStudy()}}>
                <Icon name="headset" size={19}/>{completed?'เล่นอีกครั้ง':'ฟังแล้วหาของ'} · 3 ข้อ</button>
              <button className="camp-quiet" onClick={()=>food.length?give(food.slice(0,1)):jump('food',true)} disabled={!!reaction}>
                <Icon name="cutlery" size={17}/>{food.length?'ป้อน 1 จาน':'ตู้อาหาร'}</button>
            </div>}
            <div className="nest-growth">
              <Growth level={lv}/>
              <small>{next?'อีก '+(next.need-pts)+' แต้ม เปิด'+next.title:'เปิดครบทั้ง 7 ห้องแล้ว'} · {lv.title||lv.stage}</small>
              {!!lv.stickers.length&&<p aria-label="สติกเกอร์ที่สะสม">{lv.stickers.join(' ')}</p>}
            </div>
          </div>
        </section>}
      </div>
      <aside className="camp-paper nest-controls" ref={aside} aria-label="ดูแลเพื่อน">
        <nav className="nest-tabs" aria-label="เมนูห้อง">
          {sections.map(([key,icon,label])=><button type="button" aria-pressed={panel===key} key={key}
            onClick={()=>jump(key)}><Icon name={icon} size={20}/>{label}{key==='food'&&food.length>0?<small>{food.length>99?'99+':food.length}</small>:null}</button>)}
        </nav>
        {panel==='rooms'&&<div className="nest-panel">
          <div className="nest-bar"><h2>เส้นทางไป Alaska</h2><small>{pts} แต้ม</small></div>
          <p>เลือกดูได้ทุกห้อง ป้อนอาหารจากการเรียนเพื่อย้ายเข้าอยู่ ไม่มีหักแต้มเมื่อพัก</p>
          <div className="nest-places">
            {locations.map((r,i)=><button key={r.id} className="nest-place" onClick={()=>choose(r)}
              aria-pressed={room.id===r.id} aria-label={(r.need>pts?'ลองดู':'ไปที่')+r.title}>
              <img src={landscape(r.id,evening)} alt="" width="92" height="61"/>
              <span><b>{r.title}</b><small>{i+1} · {r.en}</small></span>
              <em>{r.need>pts?<><Icon name="lock" size={13}/>{r.need} แต้ม</>:savedRoom.id===r.id?<><Icon name="check" size={14}/>อยู่ที่นี่</>:<Icon name="next" size={19}/>}</em>
            </button>)}
          </div>
        </div>}
        {panel==='style'&&<section className="nest-panel camp-custom">
          <h2>เพื่อนร่วมเรียน</h2>
          <AvatarPicker/>
          <div className="camp-room-info"><label>ชื่อเล่น<input value={p.pet?.name??''} placeholder={companionName(s.avatar)} maxLength={20}
            onChange={e=>{const value=e.target.value;update(d=>{(d.pet??={ate:[]}).name=value})}}/></label></div>
          <small>เปลี่ยนเพื่อนได้ทุกเมื่อ ชื่อ อาหาร เลเวล และของที่ได้ยังอยู่ครบ</small>
          <div className="nest-bar"><h3>ท่าและชุดประจำตัว</h3><button className="camp-link" aria-pressed={prefs.look==='auto'} onClick={()=>dress('auto')}>อัตโนมัติ {prefs.look==='auto'?'✓':''}</button></div>
          <div className="camp-poses" role="group" aria-label="ท่าประจำตัว">
            {(Object.keys(POSES) as PetPose[]).map(k=><button key={k} aria-pressed={prefs.look===k} onClick={()=>dress(k)}>
              <img src={avatarSrc(avatar,k,true)} alt="" width={70} height={70}/>
              <span>{POSES[k]}</span>
              {(extras[k]??0)>pts&&<small>ลองใส่ · {extras[k]} แต้ม</small>}
            </button>)}
          </div>
        </section>}
        {panel==='decor'&&<section className="nest-panel">
          <h2>แต่งห้อง</h2>
          <h3>แสงในห้อง</h3>
          <div className="nest-switch">{(['auto','day','night'] as const).map((m,i)=>
            <button key={m} aria-pressed={prefs.light===m} onClick={()=>update(d=>design(d,'light',m))}>{['ตามเวลา','กลางวัน','กลางคืน'][i]}</button>)}</div>
          <small>{room.id==='aurora'?'ห้องแสงเหนือมีท้องฟ้ายามค่ำทุกเวลา':'อิงเวลาบนอุปกรณ์ของคุณ'}</small>
          {(['rug','item'] as const).map(slot=>{
            const items=slot==='rug'?rugs:objects;
            return <div key={slot}><h3>{slot==='rug'?'พรม':'มุมโปรด'}</h3><div className="nest-objects">
              {Object.entries(items).map(([key,[label,cost]])=><button key={key} aria-pressed={prefs[slot]===key} disabled={cost>pts}
                onClick={()=>{update(d=>design(d,slot,key as keyof typeof rugs|keyof typeof objects));say('เลือก'+label+'แล้ว')}}>
                {key==='empty'?<Icon name="close" size={22}/>:<img src={decoration(key)} alt=""/>}
                <b>{label}</b>{cost>pts&&<small>{cost} แต้ม</small>}
              </button>)}</div></div>
          })}
        </section>}
        {panel==='food'&&<PetPantry food={food} give={give} reaction={!!reaction}/>}
        {panel==='album'&&<PetAlbum key={zoom??'all'} start={zoom} points={pts} visit={id=>{change('rooms');choose(place(id)!)}}/>}
      </aside>
    </div>
    <div className="camp-paper nest-bar"><div><h2>ชวนคู่หูมาพักด้วยกัน</h2><p>ซ้อมสลับบท ส่งของขวัญ แล้วปลดล็อกห้องใหม่ด้วยกัน</p></div>
      <button className="camp-quiet" onClick={()=>go('/couple')}><Icon name="heart" size={17}/>เรียนเป็นคู่</button></div>
    <details className="camp-paper camp-rewards"><summary>รางวัลทั้งหมด · {PET_LEVELS.length} เลเวล</summary>
      <ol>{PET_LEVELS.map(l=><li key={l.level} data-got={l.level<=lv.level}>
        <Icon name={l.level<=lv.level?'check':'lock'} size={15}/>
        <b>Lv. {l.level}</b><span>{l.reward.th}</span><small>{l.need} แต้ม</small>
      </li>)}</ol>
    </details>
    {levelUp&&<LevelUp level={levelUp} close={()=>setLevelUp(undefined)}/>}
  </div>;
}
