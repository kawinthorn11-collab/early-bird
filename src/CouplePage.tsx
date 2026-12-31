import {useEffect,useState} from 'react';
import {useMemberKey} from './membership';
import {go,scrollStudy} from './ui';
import {markDone,addXp,useStore} from './store';
import {todayISO,thaiDate} from './dates';
import {Icon,type SymbolName} from './Icon';
import {AVATARS,avatarSrc,POSES,type AvatarId} from './avatars';
import {objects,rugs,isEvening} from './nestProgress';
import {NestScene} from './NestScene';
import {stopAll} from './audio';
import {other,journeyStops,sharedRugs,partnerPoses,thisWeek,daysToTrip,finished,type SharedPair} from './coupleModel';
import {usePair,type Channel,type Partner,type Connected} from './usePair';
import {PairMail} from './PairMail';
import {DailyDuet,SoloDuet} from './PairPractice';
import './couple.css';

function DemoLink(){
  return <button className="camp-quiet duet-wide" onClick={()=>go('/couple/demo')}>
    <Icon name="play" size={16} filled/>ซ้อมคนเดียว · 21 ฉาก</button>;
}

function Poster(){
  return <section className="camp-paper duet-poster">
    <div className="duet-frame">
      <NestScene room="aurora" photo={{avatar:'pig',pose:'parka',night:true,day:'',rug:'rose',item:'lantern'}} friend={{avatar:'pig',pose:'hug'}}/>
      <span className="duet-stamp" lang="en"><Icon name="mountain" size={23}/> DENALI<br/>ALASKA</span>
    </div>
    <div className="duet-blurb">
      <h2>ไปดูแสงเหนือด้วยกัน</h2>
      <p>คนหนึ่งรับออเดอร์ อีกคนขอเปลี่ยนเมนู ฟังและพูด 6 ประโยคแล้วสลับบท เก็บตราวันละดวงเพื่อเปิดห้องใหม่</p>
      <div className="duet-highlights">
        <span><Icon name="speech" size={16}/>21 ฉาก</span>
        <span><Icon name="paw" size={16}/>7 ห้อง</span>
        <span><Icon name="heart" size={16}/>2 คน</span>
      </div>
    </div>
  </section>;
}

function Join({channel}:{channel:Channel}){
  const [create,select]=useState(true),[name,nickname]=useState(''),[code,invite]=useState('');
  const [animal,choose]=useState<AvatarId>('pig');
  const ok=/^[\p{L}\p{M}0-9][\p{L}\p{M}0-9 ._-]{0,19}$/u.test(name.trim());
  const valid=ok&&(create||/^[A-HJ-NP-Z2-9]{10}$/.test(code));
  return <form className="duet-stack" onSubmit={e=>{e.preventDefault();if(valid&&!channel.busy)void channel.post({
    action:create?'create':'join',nickname:name.trim(),avatar:animal,...(create?{}:{code}),
  })}}>
    <h2>เริ่มห้องของเรา</h2>
    <div className="duet-choices" role="group" aria-label="วิธีเข้าห้อง">
      <button type="button" aria-pressed={create} onClick={()=>select(true)}>สร้างรหัสเชิญ</button>
      <button type="button" aria-pressed={!create} onClick={()=>select(false)}>มีรหัสแล้ว</button>
    </div>
    {!create&&<label>รหัสเชิญจากคู่หู
      <input autoComplete="off" value={code} className="duet-code" placeholder="รหัส 10 ตัว" onChange={e=>invite(e.target.value.toUpperCase().replace(/[\s-]/g,'').slice(0,10))}/>
    </label>}
    <label>ชื่อเล่นที่จะให้คู่เห็น
      <input autoComplete="off" value={name} maxLength={20} placeholder="พิมพ์ชื่อเล่น" onChange={e=>nickname(e.target.value)}/>
      {!ok&&name&&<small>ใช้ตัวอักษร ตัวเลข เว้นวรรค จุด หรือขีด</small>}
    </label>
    <div className="duet-pets" role="group" aria-label="เลือกสัตว์สำหรับห้องนี้">
      {AVATARS.map(([id,title])=><button key={id} type="button" aria-pressed={animal===id} onClick={()=>choose(id)}>
        <img alt="" src={avatarSrc(id,'hello',true)}/>{title}</button>)}
    </div>
    <small>แชร์ชื่อเล่นและรูปที่เลือกกับคนใช้รหัสนี้เท่านั้น เมื่อยืนยันแล้ว ทั้งคู่จะเห็นแผนและผลฝึกร่วมกัน</small>
    <button className="camp-action duet-wide" type="submit" disabled={!valid||channel.busy}>{create?'สร้างรหัส 15 นาที':'ขอเข้าห้อง'}<Icon name="next" size={17}/></button>
  </form>;
}

function Invitation({channel,pair}:{channel:Channel;pair:SharedPair}){
  useEffect(()=>{
    const panel=document.querySelector('.duet-welcome');
    if(panel&&panel.getBoundingClientRect().top<40)panel.scrollIntoView({block:'start',behavior:'instant'});
  },[pair.people.length]);
  const [pin,enter]=useState(''),[copied,set]=useState('');
  const minutes=Math.max(0,Math.ceil((pair.expires-channel.now)/60000));
  const person=pair.people[other(pair.me)];
  const copy=async()=>{
    try{await navigator.clipboard.writeText(pair.code!);set('คัดลอกรหัสแล้ว')}
    catch{set('แตะค้างที่รหัสเพื่อคัดลอก')}
  };
  return <div className="duet-stack">
    <span className="duet-kicker">เหลือประมาณ {minutes} นาที</span>
    {pair.code?<><h2>ส่งรหัสนี้ให้คู่ของคุณ</h2>
      <p>ให้อีกคนเปิดหน้าเรียนเป็นคู่ เลือก “มีรหัสแล้ว” แล้วกรอกรหัสจากคุณ</p>
      <output className="duet-ticket">{pair.code}</output>
      <button className="camp-action" onClick={copy}>คัดลอกรหัส</button>
      {copied&&<small role="status">{copied}</small>}
      <small>ให้รหัสกับคนที่รู้จักเท่านั้น จากนั้นรอเลขยืนยันจากอีกฝ่าย</small></>:
      pair.pin?<><h2>ให้ {person.nickname} ยืนยันเลขนี้</h2>
        <output className="duet-ticket">{pair.pin}</output>
        <p>บอกเลข 4 ตัวนี้กับเจ้าของห้องโดยตรง แล้วรอหน้านี้อัปเดต</p></>:
        <form className="duet-stack" onSubmit={e=>{e.preventDefault();if(pin.length===4)void channel.post({action:'accept',pin})}}>
          <div className="duet-flex"><img src={avatarSrc(person.avatar,'hello',true)} className="duet-face" alt=""/><h2>{person.nickname} ขอเข้าห้อง</h2></div>
          <label>เลขยืนยันที่อีกคนบอกคุณ
            <input className="duet-code" value={pin} inputMode="numeric" autoComplete="off" placeholder="4 ตัว" onChange={e=>enter(e.target.value.replace(/\D/g,'').slice(0,4))}/>
          </label>
          <button className="camp-action" type="submit" disabled={pin.length!==4||channel.busy}>ยืนยันจับคู่</button>
        </form>}
    <div className="duet-flex">
      <button className="camp-link" disabled={channel.busy} onClick={channel.refresh}><Icon name="repeat" size={16}/>เช็กสถานะ</button>
      <button className="camp-link" disabled={channel.busy} onClick={()=>void channel.post({action:'cancel'})}>ยกเลิกคำเชิญ</button>
    </div>
  </div>;
}
function Start({channel,pair}:{channel?:Channel;pair?:SharedPair}){
  return <div className="duet-intro" data-stage={pair?"invite":channel?"setup":"guest"}><Poster/>
    <section className="camp-paper duet-welcome">
      {channel?(pair?<Invitation channel={channel} pair={pair}/>:<Join channel={channel}/>):<>
        <div className="duet-stack">
          <span className="duet-kicker">COUPLE MODE</span>
          <h2>ชวนอีกคนมาฝึกด้วยกัน</h2>
          <p>เข้าด้วยบัญชีของแต่ละคน ใช้รหัสเชิญจับคู่แล้วตั้งวันที่จะเดินทางไป Alaska</p>
          <button className="camp-action duet-wide" onClick={()=>go('/account')}><Icon name="user" size={18}/>เข้าสู่ระบบเพื่อจับคู่</button>
        </div>
      </>}
      <div className="duet-split"><span>หรือ</span></div>
      <DemoLink/>
      <p className="duet-safe"><Icon name="lock" size={17}/>เสียงและแชตส่วนตัวจะอยู่กับคุณ จนกว่าจะเลือกแชร์ทีละรายการ</p>
    </section>
  </div>;
}

function RoomOptions({link}:{link:Connected}){
  const {pair:{me,data:d},post,busy}=link;
  const change=(piece:string,value:string)=>void post({action:'decorate',piece,value});
  const earned=journeyStops.filter(r=>d.count>=r.need);
  return <section className="duet-stack">
    <h2>ห้องของสองคน</h2>
    <p>สลับห้องและแต่งมุมโปรดร่วมกัน ท่าทางของน้องเลือกแยกคนละตัว</p>
    <label>เลือกที่พัก<select disabled={busy} value={d.room} onChange={e=>change('room',e.target.value)}>
      {earned.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}
    </select></label>
    <div className="duet-twice">
      <label>พรม<select disabled={busy} value={d.rug} onChange={e=>change('rug',e.target.value)}>
        {sharedRugs.map(id=><option key={id} value={id}>{rugs[id][0]}</option>)}
      </select></label>
      <label>ของแต่งห้อง<select disabled={busy} value={d.item} onChange={e=>change('item',e.target.value)}>
        {(['empty',...d.owned] as (keyof typeof objects)[]).map(id=><option key={id} value={id}>{objects[id][0]}</option>)}
      </select></label>
    </div>
    <h3>ท่าของน้องฝั่งคุณ</h3>
    <div className="duet-poses">{partnerPoses.map(pose=>
      <button type="button" key={pose} disabled={busy} aria-pressed={d.poses[me]===pose} onClick={()=>change('pose',pose)}>
        <img src={avatarSrc(link.pair.people[me].avatar,pose,true)} alt=""/>{POSES[pose]}</button>)}</div>
  </section>;
}

const goalText=(n:number,trip:string)=>n+' วันต่อสัปดาห์ · '+(trip?'เดินทาง '+thaiDate(trip):'ยังไม่กำหนดวันเดินทาง');
function Together({link}:{link:Connected}){
  const {pair:{me,people,data:d},post,busy}=link;
  const [goal,setGoal]=useState(d.goal),[trip,setTrip]=useState(d.trip);
  const mine=d.proposal?.by===me,remaining=daysToTrip(d.today,d.trip);
  const edited=goal!==d.goal||trip!==d.trip;
  useEffect(()=>{setGoal(d.goal);setTrip(d.trip)},[d.goal,d.trip]);
  return <div className="duet-stack">
    <h2>เป้าหมายร่วมกัน</h2>
    <div className="duet-tip">
      {remaining!==null&&<b>{remaining>0?'อีก '+remaining+' วันถึงวันเดินทาง':remaining===0?'เดินทางวันนี้':'ผ่านวันเดินทางแล้ว'}</b>}
      <p>{goalText(d.goal,d.trip)}</p>
    </div>
    {d.proposal?<div className="duet-stack">
      <h3>{mine?'รออีกคนยืนยัน':people[other(me)].nickname+' เสนอแผนใหม่'}</h3>
      <p>{goalText(d.proposal.goal,d.proposal.trip)}</p>
      <div className="duet-actions">
        {!mine&&<button className="camp-action" disabled={busy} onClick={()=>void post({action:'decide',yes:true})}>ตกลงตามแผน</button>}
        <button className="camp-quiet" disabled={busy} onClick={()=>void post({action:'decide',yes:false})}>{mine?'ถอนข้อเสนอ':'ใช้แผนเดิม'}</button>
      </div>
    </div>:<form className="duet-stack" onSubmit={e=>{e.preventDefault();if(edited)void post({action:'plan',goal,trip})}}>
      <label>จำนวนวันที่อยากฝึกด้วยกันต่อสัปดาห์<select value={goal} onChange={e=>setGoal(+e.target.value)}>
        {[1,2,3,4,5,6,7].map(n=><option key={n} value={n}>{n} วัน</option>)}
      </select></label>
      <label>วันเดินทางจริง ถ้าทราบแล้ว<input type="date" value={trip} min={d.today} max="2099-12-31" onChange={e=>setTrip(e.target.value)}/></label>
      {trip&&<button type="button" className="camp-link" onClick={()=>setTrip('')}>ล้างวันเดินทาง</button>}
      <small>แผนจะเปลี่ยนเมื่ออีกคนตอบตกลง เริ่มสัปดาห์ใหม่วันจันทร์ตามเวลาไทย</small>
      <button type="submit" className="camp-action" disabled={!edited||busy}>เสนอแผนให้คู่หู</button>
    </form>}
    <details className="duet-lines">
      <summary>ความเป็นส่วนตัวและออกจากคู่</summary>
      <p>ทั้งสองเห็นแผน ข้อความที่ส่ง และผลรวมภารกิจ ถอนข้อความหรือเสียงของตัวเองได้ เมื่อออกห้อง คำเชิญ แผน ตรา ของขวัญ และไฟล์เสียงร่วมจะหายไปทั้งสองฝั่ง</p>
      <p>ห้องสัตว์เลี้ยงส่วนตัวและสมุดศัพท์ของแต่ละคนยังอยู่</p>
      <details><summary>ออกจากคู่</summary>
        <button className="camp-quiet duet-danger" disabled={busy} onClick={()=>void post({action:'leave'})}>ยืนยันออกและลบห้องคู่ถาวร</button>
      </details>
    </details>
  </div>;
}

function PairMap({link}:{link:Connected}){
  const {pair:{people,data:d},busy,post}=link;
  const next=journeyStops.find(s=>s.need>d.count);
  return <div className="duet-stack">
    <div className="duet-flex"><h2>กรุงเทพฯ ถึง Denali</h2><span className="duet-label">{d.count} ตรา</span></div>
    <p>{next?'อีก '+(next.need-d.count)+' วันฝึกคู่ จะถึง'+next.title:'เดินทางครบ 7 จุดแล้ว แวะกลับห้องไหนก็ได้'}</p>
    <ol className="duet-stops">{journeyStops.map(r=>{
      const current=d.room===r.id,open=d.count>=r.need;
      return <li key={r.id} data-arrived={open}>
        <span><Icon name={current?'pin':open?'check':'lock'} size={17}/></span>
        <div><h3>{r.title}</h3><small>{r.place} · {r.need} ตรา</small></div>
        {open&&<button disabled={current||busy} className="camp-quiet" onClick={()=>void post({action:'decorate',piece:'room',value:r.id})}>{current?'พักอยู่':'เลือก'}</button>}
      </li>;
    })}</ol>
    <small>{people.map(p=>p.nickname).join(' + ')} เก็บได้วันละ 1 ตราเมื่อพูดครบสองรอบและตอบครบทั้งคู่</small>
  </div>;
}

const tabs:[string,string,SymbolName][]=[
  ['mission','ฝึกคู่','speech'],['mail','บัตร','heart'],['room','ห้อง','paw'],['map','เส้นทาง','trail'],['goal','แผน','target'],
];

function Stamp({day}:{day:string}){
  const {p,update}=useStore();
  const key='pair-day:'+day;
  const claimed=Object.values(p.days).some(d=>d.done.includes(key));
  const claim=()=>update(d=>{
    if(Object.values(d.days).some(v=>v.done.includes(key)))return;
    markDone(d,key);
    if(!d.days[todayISO()]?.done.includes('pair-mission')){markDone(d,'pair-mission');addXp(d,5)}
  });
  return <div className="duet-stamp-day">
    <Icon name="reward" size={24}/>
    <div><b>ได้ตราประจำวันแล้ว</b>
      {claimed?<p>รับรางวัลให้น้องแล้ว</p>:<button className="camp-link" onClick={claim}>รับลูกแพร์กับ 5 XP</button>}</div>
  </div>;
}

function Home({link}:{link:Connected}){
  const {pair:{data:d,me,people}}=link;
  const [page,open]=useState('mission');
  useEffect(()=>scrollStudy(),[]);
  const n=thisWeek(d.today,d.days),waiting=d.cards.some(c=>c.type==='word'&&c.from!==me&&!c.solved);
  const countdown=daysToTrip(d.today,d.trip);
  const scene=journeyStops.find(x=>x.id===d.room)!;
  const tab=(id:string)=>{
    stopAll();open(id);
    const tabs=document.querySelector('.duet-tabs');
    if(tabs&&tabs.getBoundingClientRect().top<85)tabs.scrollIntoView({block:'start',behavior:'instant'});
  };
  return <div className="duet-cabin">
    <section className="camp-paper duet-shared">
      <div className="duet-frame">
        <NestScene room={d.room} photo={{avatar:people[0].avatar,pose:d.poses[0],item:d.item,rug:d.rug,day:d.today,night:isEvening('auto',new Date().getHours())}}
          friend={{avatar:people[1].avatar,pose:d.poses[1]}}/>
        <button className="duet-destination" onClick={()=>tab('map')}><Icon name="pin" size={15}/>{scene.title} · {d.count} ตรา</button>
      </div>
      <div className="duet-blurb">
        <div className="duet-flex"><h2>{people[0].nickname} &amp; {people[1].nickname}</h2>
          <small>คุณอยู่ฝั่ง{me===0?'ซ้าย':'ขวา'}</small></div>
        <div className="duet-flex"><span>สัปดาห์นี้ · {n} / {d.goal} วัน</span>
          <span className="duet-week" aria-hidden="true">{Array.from({length:d.goal},(_,i)=><i key={i} data-earned={i<n}/>)}</span>
        </div>
        {countdown!==null&&countdown>=0&&<span className="duet-label">{countdown===0?'วันเดินทางมาถึงแล้ว':'อีก '+countdown+' วันถึงวันเดินทาง'}</span>}
        {finished(d)&&<Stamp day={d.today}/>}
      </div>
    </section>
    <div className="duet-stack">
      <div className="duet-tabs" role="group" aria-label="เลือกกิจกรรมในห้องคู่">
        {tabs.map(([id,label,icon])=><button key={id} type="button" aria-label={label+(((id==='mail'&&waiting)||(id==='goal'&&d.proposal&&d.proposal.by!==me))?' มีรายการรอตอบ':'')} aria-pressed={page===id} onClick={()=>tab(id)}>
          <Icon name={icon} size={20}/>{label}
          {((id==='mail'&&waiting)||(id==='goal'&&d.proposal&&d.proposal.by!==me))&&<i aria-label="รอตอบ"/>}
        </button>)}
      </div>
      <section className="camp-paper duet-main" key={page}>
        {page==='mission'?<DailyDuet link={link}/>:page==='room'?<RoomOptions link={link}/>:page==='mail'?<PairMail link={link}/>:page==='map'?<PairMap link={link}/>:<Together link={link}/>}
      </section>
      <div className="duet-flex duet-footer">
        <button className="camp-link" onClick={()=>go('/couple/demo')}>ซ้อมคนเดียว</button>
        <button className="camp-link" onClick={link.refresh} disabled={link.busy}><Icon name="repeat" size={17}/>อัปเดตห้อง</button>
      </div>
    </div>
  </div>;
}

function MemberRoom({member}:{member:string}){
  const {channel,reply}=usePair(member);
  const {notice,refresh}=channel,pair=reply?.pair;
  return <>
    {notice&&<div className="duet-note" role="status"><span>{notice}</span>
      <button className="camp-link" onClick={refresh}>อัปเดต</button></div>}
    {!reply?notice?<section className="camp-paper duet-stack"><h2>ยังเปิดห้องไม่ได้</h2>
      <p>ตรวจการเชื่อมต่อหรือกลับไปเช็กบัญชี ระหว่างนี้ซ้อมบทสนทนาในเครื่องได้</p>
      <button className="camp-action" onClick={refresh}>ลองเชื่อมต่ออีกครั้ง</button>
      <DemoLink/><button className="camp-link" onClick={()=>go('/account')}>ดูบัญชี</button></section>:<p role="status">กำลังเปิดห้องเรียน…</p>:
      pair?.active&&pair.data?<Home key={pair.id} link={{...channel,pair:pair as Partner}}/>:
        <Start key={pair?.id??'new'} pair={pair} channel={channel}/>}
  </>;
}
export default function CouplePage({demo=false}:{demo?:boolean}){
  const member=useMemberKey();
  return <div className="camp-page duet-page">
    <div className="duet-flex duet-top">
      <div><p className="duet-kicker">DENALI · FOR TWO</p><h1>{demo?'ซ้อมบทสนทนา':'เรียนเป็นคู่'}</h1></div>
      <button className="camp-link" onClick={()=>go(demo?'/couple':'/')}><Icon name="left" size={17}/>{demo?'ห้องคู่':'วันนี้'}</button>
    </div>
    {demo?<SoloDuet/>:member===null?<p role="status">กำลังตรวจบัญชี…</p>:member==='guest'?<Start/>:<MemberRoom key={member} member={member}/>}
  </div>;
}
