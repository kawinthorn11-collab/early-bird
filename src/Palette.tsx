import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from './store';
import { go } from './ui';
import { findItems, scopes, type Hit, type Scope } from './searchIndex';
import { Icon } from './Icon';
import './jump.css';

const PAGE = 18;

export default function Palette({ onClose }: { onClose: () => void }) {
  const { p } = useStore();
  const [q, setQ] = useState('');
  const [scope, setScope] = useState<Scope>('all');
  const [at, setAt] = useState(0);
  const [limit, show] = useState(PAGE);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const phrase=q.trim();
  const offerListening=(scope==='all'||scope==='book') && location.hash!=='#/books/listen'
    && /^[a-zé][a-zé’' ,?!.-]{1,79}$/i.test(phrase);
  const hits = useMemo(()=>{
    const found=findItems(q,scope);
    if (!offerListening || found.some(h=>h.to==='/books/listen')) return found;
    // Offer a local lookup, without loading the 212 transcripts on the home screen.
    const route:Hit={kind:'page',to:'/books/listen',label:'ค้น “'+phrase+'” ในหนังสือภาพ',
      mark:'headset',note:'เปิดคลังประโยคเพื่อฟังตัวอย่าง',id:'listen-query'};
    return [...found.slice(0,1),route,...found.slice(1)];
  }, [q,scope,offerListening,phrase]);
  const items = hits.slice(0,limit);
  const selected = items[at];
  const open = (h:Hit) => {
    onClose();
    go(h.to);
    if (h.id==='listen-query' && location.hash==='#'+h.to) {
      history.replaceState({...history.state,ebSeed:{phrase}},'');
    }
  };
  useLayoutEffect(()=>{
    const box=dialog.current!;
    const viewport=window.visualViewport;
    const resize=()=>{
      if (viewport) box.style.setProperty('--visible',viewport.height+'px');
    };
    box.showModal();
    input.current?.focus({preventScroll:true});
    resize();
    viewport?.addEventListener('resize',resize);
    return ()=>{
      viewport?.removeEventListener('resize',resize);
      box.close();
    };
  },[]);
  useLayoutEffect(()=>{
    list.current?.scrollTo(0,0);
  },[scope,q]);
  const reset=()=>{setAt(0);show(PAGE);};
  const move=(direction:number)=>{
    const next=Math.max(0,Math.min(hits.length-1,at+direction));
    if (next>=limit) show(limit+PAGE);
    setAt(next);
    requestAnimationFrame(()=>list.current?.children[next]?.scrollIntoView({block:'nearest'}));
  };
  return <dialog ref={dialog} aria-label="ค้นหาทั้งเว็บ" className="jump-dialog"
    onCancel={e=>{e.preventDefault();onClose();}}
    onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="jump-panel">
      <div className="jump-box">
        <Icon name="search" size={23}/>
        <input ref={input} value={q} placeholder="เช่น 12, IELTS, mind map, การเงิน" aria-label="ค้นหาด่าน คลิป คำศัพท์ หนังสือ วิชา BU หรือเมนู"
          role="combobox" aria-expanded="true" aria-controls="jump-list" aria-autocomplete="list"
          autoCapitalize="off" autoComplete="off" enterKeyHint="go" spellCheck={false}
          aria-activedescendant={selected ? `jump-${at}` : undefined}
          onChange={e=>{setQ(e.target.value);reset();}}
          onKeyDown={e=>{
            if (e.nativeEvent.isComposing) return;
            if (e.key==='ArrowDown' || e.key==='ArrowUp') {
              e.preventDefault();
              move(e.key==='ArrowDown'?1:-1);
            } else if (e.key==='Enter' && selected) { e.preventDefault(); open(selected); }
          }}/>
        {q && <button className="jump-clear" onClick={()=>{setQ('');reset();input.current?.focus();}}>ล้าง</button>}
        <button onClick={onClose} className="jump-close" aria-label="ปิดการค้นหา"><Icon name="close" size={21}/></button>
      </div>
      <div className="jump-scope" role="group" aria-label="เลือกประเภทผลการค้นหา">
        {scopes.map(([key,label])=><button key={key} aria-pressed={scope===key} onClick={()=>{
          setScope(key);reset();input.current?.focus({preventScroll:true});
        }}>{label}</button>)}
      </div>
      <div className="jump-hint">
        <span role="status">{!q && scope==='all'?'ไปที่หน้า':hits.length?'พบ '+hits.length+' รายการ':'ไม่พบผลการค้นหา'}</span>
        <span>↑ ↓ เลือก · Enter เปิด · Esc ปิด</span>
      </div>
      <ul id="jump-list" ref={list} role="listbox" aria-label="ผลการค้นหา">
        {items.map((h,i)=>{
          const done=h.kind==='stage' && h.id && p.b2?.eps[h.id];
          const word=h.wordId?p.bookWords?.[h.wordId]:undefined;
          const saved=word && 'word' in word;
          return <li key={h.to} id={`jump-${i}`} role="option" aria-selected={i===at} data-kind={h.kind}
            onPointerMove={e=>{if(e.pointerType==='mouse')setAt(i);}} onClick={()=>open(h)}>
            <i><Icon name={done?'check':saved?'save':h.mark} size={20}/></i>
            <span><b>{h.label}</b><small>{done?'เรียนแล้ว · ':saved?'เก็บแล้ว · ':''}{h.note}</small></span>
            <Icon name="next" size={16}/>
          </li>;
        })}
      </ul>
      {!items.length && <div className="jump-empty">
        <Icon name="search" size={28}/>
        <p>ลองใช้คำสั้นลง หรือใส่เลขด่าน 1 ถึง 246</p>
        <button className="eb-tool" onClick={()=>{setScope('all');setQ('');reset();input.current?.focus();}}>เริ่มค้นหาใหม่</button>
      </div>}
      {hits.length>limit && <button className="jump-load" onClick={()=>{
        setAt(limit);show(limit+PAGE);
        input.current?.focus({preventScroll:true});
        requestAnimationFrame(()=>list.current?.children[limit]?.scrollIntoView({block:'start'}));
      }}>แสดงอีก {Math.min(PAGE,hits.length-limit)} รายการ <Icon name="down" size={15}/></button>}
    </div>
  </dialog>;
}
