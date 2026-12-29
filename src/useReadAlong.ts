import { useEffect, useRef, useState, type RefObject } from 'react';
import { reducedMotion } from './motion';
import { activeWord } from './storyTiming';

type Marker={page:number; index:number; node:HTMLElement};

/** Only move when the next spoken word would be out of view. A hand scroll takes priority. */
export function useReadAlong(root:RefObject<HTMLElement>,timing:number[][]|undefined,automatic:boolean) {
  const active=useRef<Marker>();
  const last=useRef<HTMLElement>();
  const playing=useRef(0);
  const userScroll=useRef(false);
  const enabled=useRef(automatic);
  const moved=useRef(-Infinity);
  const [page,setPage]=useState(0);
  const [outside,setOutside]=useState(false);
  const [manual,detach]=useState(false);
  enabled.current=automatic;

  const currentLine=()=>root.current?.querySelector<HTMLElement>('[data-page-text="'+playing.current+'"]');
  const position=(word:HTMLElement,force=false)=>{
    if (!force && (userScroll.current || !enabled.current || document.hidden || performance.now()-moved.current<550)) return;
    const box=word.getBoundingClientRect();
    if (!box.height) return;
    const view=root.current?.closest('.study-viewport')?.getBoundingClientRect();
    const bar=root.current?.querySelector('.reader-studio-bar')?.getBoundingClientRect();
    const ceiling=Math.max(72,view?.top??0,bar?.bottom??0);
    const floor=Math.min(innerHeight,view?.bottom??Infinity)-88;
    if (force || box.top<ceiling || box.bottom>floor) {
      moved.current=performance.now();
      word.scrollIntoView({behavior:reducedMotion()?'instant':'smooth',block:'center',inline:'nearest'});
    }
  };

  useEffect(()=>{
    if (!page) return;
    const tools=currentLine()?.closest('.ink-right')?.querySelector('.ink-tools');
    const watch=tools && typeof IntersectionObserver!=='undefined'
      ? new IntersectionObserver(([e])=>setOutside(!e.isIntersecting),{rootMargin:'-60px 0px -24px 0px'}) : null;
    if (watch && tools) watch.observe(tools);
    const pause=()=>{
      if (!playing.current) return;
      userScroll.current=true;
      detach(true);
    };
    const key=(e:KeyboardEvent)=>{
      if (['PageDown','PageUp','ArrowDown','ArrowUp','Home','End'].includes(e.key)) pause();
    };
    window.addEventListener('wheel',pause,{passive:true});
    window.addEventListener('touchmove',pause,{passive:true});
    window.addEventListener('keydown',key);
    return ()=>{
      watch?.disconnect();
      window.removeEventListener('wheel',pause);
      window.removeEventListener('touchmove',pause);
      window.removeEventListener('keydown',key);
    };
  },[page]);

  const resume=()=>{
    userScroll.current=false;
    detach(false);
    const node=active.current?.node ?? (last.current?.isConnected?last.current:
      currentLine()?.querySelector<HTMLElement>('[data-word]'));
    if (node) position(node,true);
  };

  // Do not re-render all the words, images and controls on each audio frame.
  const follow=(n:number,excerpt=false)=>(seconds:number|null)=>{
    if (!excerpt && playing.current!==(seconds===null?0:n)) {
      playing.current=seconds===null?0:n;
      userScroll.current=false;
      last.current=undefined;
      moved.current=-Infinity;
      setPage(playing.current);
      setOutside(false);
      detach(false);
    }
    const index=activeWord(timing?.[n-1],seconds);
    const old=active.current;
    if (old && old.page===n && old.index===index && old.node.isConnected) return;
    old?.node.removeAttribute('data-spoken');
    active.current=undefined;
    if (index<0) return;
    const node=root.current?.querySelector<HTMLElement>('[data-page-text="'+n+'"] [data-word="'+index+'"]');
    if (!node) return;
    node.setAttribute('data-spoken','true');
    active.current={page:n,index,node};
    if (!excerpt) { last.current=node; position(node); }
  };
  return {follow,resume,page,toolbar:page>0 && (manual || outside),manual};
}
