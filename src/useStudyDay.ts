import {useEffect,useState} from 'react';
import {nextLocalDay,todayISO} from './dates';

// Refresh date-dependent views without reloading an active exercise or writing progress.
export function useStudyDay(){
  const [day,show]=useState(()=>todayISO());
  useEffect(()=>{
    let timer:number;
    const refresh=()=>{
      window.clearTimeout(timer);
      const now=Date.now();
      show(todayISO(now));
      timer=window.setTimeout(refresh,nextLocalDay(now)-now);
    };
    refresh();
    window.addEventListener('focus',refresh);
    window.addEventListener('pageshow',refresh);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      window.clearTimeout(timer);
      window.removeEventListener('focus',refresh);
      window.removeEventListener('pageshow',refresh);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[]);
  return day;
}
