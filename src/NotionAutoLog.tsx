// A failed write stays in progress, including after an offline reload.
import { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { logActivity, notionLink, NotionFailure, sameLink, useNotion } from './notion';
import {autoAllowed,effectiveKinds} from './notionPolicy';
import { companionName } from './avatars';
import { studyStreak } from './streak';
import { todayISO } from './dates';

const BATCH = 12, GAP_MS = 1000;
export const NOTION_LOG_EVENT = 'eb-notion-log';
export const NOTION_NOW = 'eb-notion-now';
export type LogStatus = 'syncing' | 'failed' | 'ready';
let state:LogStatus='ready';
export const logStatus=()=>state;
const report=(value:LogStatus)=>{
  state=value;
  dispatchEvent(new CustomEvent(NOTION_LOG_EVENT,{detail:value}));
};

export function NotionAutoLog() {
  const { p, s, ready, update } = useStore();
  const link = useNotion();
  const policy=link?effectiveKinds(link).join('|'):'';
  const latest = useRef(p); latest.current = p;
  const busy = useRef(false);
  const [retry, setRetry] = useState(0);
  const expedite = useRef(false);
  const attempts=useRef(0);
  const retryAt=useRef(0);
  const rateLimit=useRef(0);
  useEffect(() => {
    const now = () => { expedite.current=true; retryAt.current=0; setRetry(n=>n+1); };
    addEventListener(NOTION_NOW, now); addEventListener('online', now);
    return () => { removeEventListener(NOTION_NOW, now); removeEventListener('online', now); };
  }, []);
  useEffect(()=>{
    attempts.current=0; retryAt.current=0;
    report('ready');
  },[link?.t,link?.db,policy,link?.paused]);
  useEffect(() => {
    if (!ready || !link?.db || !policy || link.paused || busy.current) return;
    const db=link.db;
    const delay=Math.max(expedite.current?30:6000,retryAt.current-Date.now(),rateLimit.current-Date.now());
    const timer=setTimeout(async()=>{
      if(busy.current || !sameLink(link)) return;
      expedite.current=false;
      const animal = companionName(s.avatar);
      busy.current=true;
      let failed=false;
      let more=false;
      try {
        // The log needs full book and lesson details. Keep those off the launch
        // path, especially for readers who haven't connected a notebook.
        const { markLogged, receipt, unlogged } = await import('./notionActivity');
        if (!sameLink(link) || notionLink()?.paused) return;
        const todo = unlogged(latest.current,animal,db).filter(a=>autoAllowed(link,a.kind)).slice(0,BATCH);
        if(!todo.length) return;
        if(!navigator.onLine) { failed=true; return; }
        report('syncing');
        for(const a of todo) {
          if(!sameLink(link) || !autoAllowed(notionLink(),a.kind)) break;
          if(latest.current.notionLogged?.includes(receipt(a.key,db))) continue;
          const streak = a.date===todayISO() ? studyStreak(latest.current).current : undefined;
          if(!(await logActivity(a,streak))) break;
          if(!sameLink(link)) break;
          update(pp=>markLogged(pp,a.key,db));
          attempts.current=0;
          retryAt.current=0;
          await new Promise(resolve=>setTimeout(resolve,GAP_MS));
        }
        more=unlogged(latest.current,animal,db).some(a=>autoAllowed(notionLink(),a.kind));
      } catch(e) {
        failed=true;
        const after=e instanceof NotionFailure?e.retryAfter:0;
        if(e instanceof NotionFailure && e.status===429) rateLimit.current=Date.now()+Math.max(1,after||60)*1000;
        retryAt.current=Date.now()+1000*Math.max(after,Math.min(15*2**attempts.current++,300));
      } finally {
        busy.current=false;
        const active=sameLink(link) && !notionLink()?.paused;
        report(active && failed ? 'failed' : 'ready');
        if(!active || more || policy!==effectiveKinds(notionLink()??{autoKinds:[]}).join('|') || (failed && navigator.onLine)) setRetry(n=>n+1);
      }
    },delay);
    return ()=>clearTimeout(timer);
  },[ready,link?.t,link?.db,policy,link?.paused,p,retry,s.avatar]);
  return null;
}
