import { useEffect } from 'react';
import { shiftIndex, shiftPath } from './firstShift';
import { activeDay, useStore } from './store';
import {learningAudioPlaying} from './audio';
import {useMemberKey} from './membership';
import {todayISO} from './dates';

// Several hubs and their exercises share a URL. An active task must also
// be on screen for a minute to count, not just a matching hash.
export function studySurface(hash:string){
  if(hash==='#/skills/shift')return '.counter-turn';
  if(/^#\/(session\/(?:run|short)|skills\/run|life\/[\w-]+)$/.test(hash))return '.day-round';
  if(/^#\/lab(?:\/[\w-]+(?:\/(?:ear(?:\/listen)?|(?:end|link|stress)\/\d+))?)?$/.test(hash)){
    return '.lab-sample,.lab-mic,.lab-results,.ear-practice';
  }
  if(hash==='#/memory'||hash==='#/memory/guests')return '.memory-turn';
  if(/^#\/memory\/guests\/(?:try|reply)(?:\/[\w-]+)?$/.test(hash))return '.transfer-turn';
  if(/^#\/cinema\/[\w-]+(?:\/\d+)?$/.test(hash))return '.film-room';
  if(/^#\/couple(?:\/demo)?$/.test(hash))return '.duet-line';
  if(/^#\/write(?:\/[\w-]+)?$/.test(hash))return '.reply-task';
  if(hash==='#/books/queue')return '.br-tune';
  if(hash==='#/read'||hash.startsWith('#/read/'))return '.eb-reader:not([data-preview])';
  return '';
}

export function isPracticeRoute(hash: string) {
  if(studySurface(hash))return true;
  if (hash.startsWith('#'+shiftPath+'/')) return shiftIndex(hash.slice(shiftPath.length+2))>=0;
  if (/^#\/path\/roles\/[A-Z]\d\d-[1-3]$/.test(hash)) return true;
  if (hash==='#/path/review' || /^#\/ear(?:\/[A-Z]\d\d)?$/.test(hash)) return true;
  if (/^#\/path\/videos\/[A-Z]\d\d$/.test(hash)) return true;
  if (/^#\/tutor\/quick(?:\/|$)/.test(hash)) return false;
  return /^#\/(ep|mock|run|daily|lesson|mini|guide|check|shift|shift-loop|radio|read|speak|interview|survival|builder|video|tutor|placement|clip|words|learn|toeic\/[^/]+|games\/[^/]+|course\/[^/]+\/[^/]+)(?:\/|$)/.test(hash);
}

export function studySecond(hash:string,elapsed:number,media:boolean,visible:boolean,screen:boolean){
  if(!visible||!isPracticeRoute(hash)||!screen)return false;
  if(hash==='#/books/queue')return media;
  return media||elapsed>=0&&elapsed<120_000;
}

export function useStudyTimer() {
  const { update, ready } = useStore();
  const member=useMemberKey();
  useEffect(() => {
    if (!ready||!member) return;
    let last = 0,seconds = 0,date=todayISO(),place='';
    const poke = (event:Event) => {
      const hash=location.hash;
      if (!isPracticeRoute(hash))return;
      const node=event.target;
      if(!(node instanceof Element)||!node.closest('main,.pic-talk[open]'))return;
      const surface=studySurface(hash);
      if(surface&&!node.closest(surface))return;
      last=Date.now();place=hash;
    };
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
    evs.forEach(e => addEventListener(e, poke, { passive: true }));
    const t = setInterval(() => {
      const hash=location.hash;
      const now=Date.now();
      const visible=document.visibilityState==='visible';
      if(date!==todayISO(now)){date=todayISO(now);seconds=0;}
      const surface=studySurface(hash);
      const screen=visible&&(!surface||!!document.querySelector(surface))&&
        !document.querySelector('.shift-rest,.counter-hub,.cw-rest,.review-ready,.jump-dialog[open],.gate-card,.check-locked,.camp-songs[open]');
      const media=screen&&(learningAudioPlaying()||Array.from(document.querySelectorAll<HTMLVideoElement>('main video'))
        .some(clip=>!clip.paused&&!clip.ended&&clip.readyState>=3));
      if(!studySecond(hash,place===hash?now-last:Infinity,media,visible,screen))return;
      if(media){last=now;place=hash}
      if(++seconds<60)return;
      seconds=0;
      update(pp=>{const d=activeDay(pp);d.min=(d.min??0)+1;});
    }, 1000);
    return () => { clearInterval(t); evs.forEach(e => removeEventListener(e, poke)); };
  }, [ready,member]);
}
