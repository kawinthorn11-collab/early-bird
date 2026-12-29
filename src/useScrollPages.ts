import { useLayoutEffect, useState, type RefObject } from 'react';

// The displayed page follows the viewport. Its bookmark is independent of reading credit.
// Keep it separate from the paged reader so scrolling alone cannot interrupt the audio.
export function useScrollPages(root:RefObject<HTMLElement>,active:boolean,start:number) {
  const [visible,show]=useState(start);
  const jump=(page:number,focus=true)=>{
    const target=root.current?.querySelector<HTMLElement>('[data-spread="'+page+'"]');
    if (!target) return;
    target.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
    if (focus) target.focus({preventScroll:true});
    show(page);
  };
  useLayoutEffect(()=>{
    if (!active) return;
    const container=root.current;
    if (!container) return;
    const viewport=container.closest('.docked .study-viewport');
    const pages=Array.from(container.querySelectorAll<HTMLElement>('[data-spread]'));
    const bar=container.querySelector('.reader-studio-bar');
    const area=viewport??window;
    let frame=0;
    let width=innerWidth;
    let lastPage=start;
    let anchor:HTMLElement|undefined;
    const measure=()=>{
      frame=0;
      // Rotating a phone or docking the sidebar can reflow every preceding page.
      // Keep the last visible text in sight instead of treating the layout shift as a swipe.
      if (Math.abs(width-innerWidth)>12) {
        width=innerWidth;
        if (anchor?.isConnected) anchor.scrollIntoView({block:'center',behavior:'instant'});
        else jump(lastPage,false);
      }
      const box=viewport?.getBoundingClientRect();
      const top=box?.top??0;
      const bottom=box?.bottom??innerHeight;
      const marker=Math.max(top+(bottom-top)*.45,(bar?.getBoundingClientRect().bottom??0)+28);
      const current=pages.findIndex(el=>el.getBoundingClientRect().bottom>=marker);
      lastPage=current===-1?pages.length:current+1;
      const spread=pages[lastPage-1];
      if (!spread) return;
      const text=spread.querySelector<HTMLElement>('[data-page-text]');
      const bounds=text?.getBoundingClientRect();
      anchor=undefined;
      if (bounds && bounds.top<=marker && bounds.bottom>=marker && bounds.height>bottom-top) {
        // The first token on the line is a stable anchor when its wrapping changes.
        const tokens=text!.querySelectorAll<HTMLElement>('[data-word]');
        let lo=0,hi=tokens.length;
        while (lo<hi) {
          const mid=(lo+hi)>>>1;
          if (tokens[mid].getBoundingClientRect().bottom<marker) lo=mid+1;
          else hi=mid;
        }
        anchor=tokens[lo];
      }
      show(lastPage);
    };
    const queue=()=>{ if (!frame) frame=requestAnimationFrame(measure); };
    if (start>1) jump(start,false);
    else show(1);
    area.addEventListener('scroll',queue,{passive:true});
    window.addEventListener('resize',queue);
    return ()=>{
      area.removeEventListener('scroll',queue);
      window.removeEventListener('resize',queue);
      if (frame) cancelAnimationFrame(frame);
    };
  },[root,active,start]);
  return {current:active?visible:start,jump};
}
