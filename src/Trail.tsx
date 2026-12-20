import { useRef } from 'react';
import { useStore } from './store';
import { todayISO } from './dates';
import { go } from './ui';
import { Icon, type SymbolName } from './Icon';
import { DenaliSky, Meadow } from './DenaliSky';
import { checkPath, checkpoint, earned, finalId, finishedCount, guideId, guidePath, nextInUnit, rounds, stagePath, units, unitPath, unlocked, type Unit } from './microPractice';

const marks: SymbolName[] = ['headset','speech','cutlery','speak','reward','trophy'];
const points=[39,26,35,65,74,61];

function UnitPicker({current}:{current:Unit}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const { p }=useStore();
  const passed=rounds.filter(s=>p.recall?.[s.id]).length;
  return <>
    <button className="open-unit" onClick={()=>dialog.current?.showModal()} aria-haspopup="dialog">
      <Icon name="layers" size={18}/> หน่วยที่ {current.id} / {units.length} <Icon name="down" size={15}/>
    </button>
    <dialog className="unit-index" ref={dialog} aria-labelledby="all-units" onClick={e=>{if(e.target===dialog.current) dialog.current?.close();}}>
      <div>
        <div className="unit-index-head">
          <div><h2 id="all-units">เส้นทางเดนาลี</h2>
            <span>ผ่าน {passed} จาก {rounds.length} ด่าน · {units.filter(u=>earned(p,u)).length} เหรียญ</span></div>
          <button className="eb-tool" onClick={()=>dialog.current?.close()} aria-label="ปิดรายชื่อหน่วย"><Icon name="close"/></button>
        </div>
        <ol>
          {units.map(unit=><li key={unit.id}><button aria-current={unit.id===current.id?'step':undefined}
            onClick={()=>{dialog.current?.close();if(unit!==current)go(unitPath(unit.id));}}>
            <i><Icon name={earned(p,unit)?'trophy':(unit.mark as SymbolName)} size={24}/></i>
            <span><small>หน่วยที่ {unit.id} · {unit.english}</small><b>{unit.title}</b></span>
            <em>{earned(p,unit)?'ผ่านแล้ว':finishedCount(p,unit)+'/5'}</em>
          </button></li>)}
        </ol>
      </div>
    </dialog>
  </>;
}

export function Trail({ unit }: {unit:Unit}) {
  const {p}=useStore();
  const day=todayISO();
  const count=finishedCount(p,unit);
  const won=earned(p,unit);
  const note=p.recall?.[guideId(unit.id)];
  const now=nextInUnit(p,unit,day);
  const list=unit.lessons.concat(finalId(unit.id));
  const path=(i:number)=>`M ${points[i]*10} ${i*100+50} C ${points[i]*10} ${i*100+107}, ${points[i+1]*10} ${i*100+93}, ${points[i+1]*10} ${i*100+150}`;
  return <section className="trail-board eb-paper" aria-labelledby="unit-title">
    <div className="trail-head">
      <DenaliSky/>
      <div className="trail-copy">
        <div className="trail-learn"><UnitPicker current={unit}/>
          <button className="open-unit short-guide" onClick={()=>go(guidePath(unit.id))} title={unit.guide.title}>
            <Icon name={note && note.due<=day?'repeat':note?'check':'book'} size={17}/>{note && note.due<=day?'ทวนวลี':'สอนวลี'}
          </button>
        </div>
        <h1 id="unit-title">{unit.title}</h1>
        <p>{unit.goal}</p>
        <div className="trail-meter">
          <div role="progressbar" aria-label="ด่านที่ผ่านในหน่วยนี้" aria-valuenow={count} aria-valuemin={0} aria-valuemax={unit.lessons.length}>
            {unit.lessons.map(id=><i key={id} className={p.recall?.[id]?'filled':''}/>)}
          </div>
          <small>{count}/5 ด่าน</small>
        </div>
      </div>
    </div>
    <div className="alpine">
      <Meadow/>
      <svg className="route-line" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
        {unit.lessons.map((id,i)=><path key={id} d={path(i)} className={p.recall?.[id]?'travelled':''} fill="none" vectorEffect="non-scaling-stroke"/>)}
      </svg>
      <ol className="alpine-steps" aria-label={unit.title}>
        {list.map((id,i)=>{
          const scene=unit.stages[i];
          const gate=!scene;
          const lock=gate&&!unlocked(p,unit);
          const done=!!p.recall?.[id];
          const due=done && p.recall![id].due<=day;
          const active=now===id && (!done||due);
          const stage=checkpoint(p,id,day);
          const label=gate?'พิชิตหน่วย '+unit.id:scene.goal;
          const hint=lock?'เหลืออีก '+(5-count)+' ด่าน':due?'ถึงเวลาทวน':done?(gate?'ได้รับเหรียญแล้ว':'ผ่านแล้ว · ทวนซ้ำ'):(active?stage>0?'ฝึกต่อ · ขั้น '+(stage+1):gate?'พร้อมพิชิต':'เริ่มฝึก · 3 นาที':scene.level+' · ด่าน '+(i+1));
          const icon=lock?'lock':due?'repeat':gate?'trophy':done?'check':active?'play':marks[i];
          return <li key={id} className={[active?'current':'',done?'passed':'',due?'due':'',gate?'gate':'',lock?'locked':'',i>2?'west':''].join(' ')}
            style={{'--place':points[i]+'%'} as React.CSSProperties}>
            <button className="station" aria-current={active?'step':undefined} disabled={lock} data-start-audio
              onClick={()=>go(gate?checkPath(unit.id):stagePath(id))}>
              <i className="medallion"><Icon name={icon} size={gate?29:28} filled={icon==='play'}/></i>
              <span className="station-name">
                <small>{hint}{active && <Icon name="arrow" size={15}/>}</small>
                <b>{label}</b>
              </span>
            </button>
          </li>;
        })}
      </ol>
    </div>
    <div className="trail-switch">
      <button className="eb-link" disabled={unit.id===1} onClick={()=>go(unitPath(unit.id-1))}><Icon name="previous" size={16}/> ก่อนหน้า</button>
      <span><Icon name="trophy" size={19}/>{won?'พิชิตแล้ว':units.filter(u=>earned(p,u)).length+' / '+units.length+' เหรียญ'}</span>
      <button className="eb-link" disabled={unit.id===units.length} onClick={()=>go(unitPath(unit.id+1))}>ถัดไป <Icon name="next" size={16}/></button>
    </div>
  </section>;
}
