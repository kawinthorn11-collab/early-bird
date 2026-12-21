import { useLayoutEffect, useState } from 'react';
import { Icon } from './Icon';

/** Focus lasts only for the current lesson, book or speaking session. */
export function StudyFocus({ compact=false }:{compact?:boolean}) {
  const [quiet,set]=useState(false);
  useLayoutEffect(()=>{
    if (!quiet) return;
    const key=(e:KeyboardEvent)=>{
      if (e.key==='Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) set(false);
    };
    document.documentElement.classList.add('ink-quiet');
    addEventListener('keydown',key);
    return ()=>{
      removeEventListener('keydown',key);
      document.documentElement.classList.remove('ink-quiet');
    };
  },[quiet]);
  const label=quiet?'ออกจากโฟกัส':'โฟกัส';
  return <button type="button" className={'study-focus '+(compact?'eb-link':'eb-tool')} aria-pressed={quiet}
    title={quiet?'แสดงเมนูอีกครั้ง (Esc)':'ซ่อนเมนูระหว่างฝึก'} onClick={()=>set(!quiet)}>
    {compact&&<Icon name={quiet?'close':'expand'} size={17}/>}{label}
  </button>;
}
