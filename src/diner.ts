import diner from '../content/diner.json';
import { daysBetween, todayISO } from './dates';
import { addXp, markDone } from './store';
import type { AvatarId } from './avatars';
import type { Progress, WordExample } from './types';

export const menu = diner.menu;
export type Dish = keyof typeof menu;
export const dishes = Object.keys(menu) as Dish[];
export type Ticket = Omit<typeof diner.orders[number], 'guest' | 'tray'> & {guest:AvatarId; tray:Dish[]};
export const orders = diner.orders as Ticket[];
export const findOrder = (id?:string)=>orders.find(o=>o.id===id);
export const dinerPath = (id?:string)=>'/games/orders' + (id && findOrder(id) ? '/'+id : '');
export const dinerKey = 'game-diner';
export const dinerXp = 12;
export const groupSize = 3;
export const levels = ['A1–A2','B1–B2'] as const;
export type Service = typeof levels[number];

export function phraseFor(order:Ticket):WordExample {
  return {scene:order.id,word:order.focus,meaning:order.meaning,sentence:order.line};
}

// Freeze the set when the player opens the counter. A saved phrase starts with
// its own recording, even if today's suggested service has already changed.
export function table(level:Service, day:string, offset=0, start?:string) {
  const list=orders.filter(o=>o.level===level);
  const requested=list.findIndex(o=>o.id===start);
  const index=requested<0 ? groupSize*Math.abs(daysBetween('2026-12-28',day)) : requested;
  return Array.from({length:groupSize},(_,i)=>list[(index+offset*groupSize+i)%list.length]);
}

export function nextTable(level:Service, day:string, completed:string[]=[]) {
  const total=orders.filter(o=>o.level===level).length/groupSize;
  for (let i=0;i<total;i++) {
    if (!completed.includes(table(level,day,i)[0].id)) return i;
  }
  return 0;
}

/** Remove one matching item at a time. Two coffees must never count as one. */
export function checkTray(wanted:readonly Dish[], tray:readonly Dish[]) {
  const missing=wanted.slice(), keep:Dish[]=[];
  for(const item of tray) {
    const i=missing.indexOf(item);
    if (i>=0) keep.push(...missing.splice(i,1));
  }
  return {keep,missing,correct:missing.length===0 && keep.length===tray.length};
}

export function finishService(p:Progress, served:Ticket[]) {
  if (served.length!==groupSize || new Set(served.map(o=>o.id)).size!==groupSize ||
      served.some(o=>!findOrder(o.id))) return;
  const done=p.days[todayISO()]?.done ?? [];
  if (!done.includes(dinerKey)) {
    markDone(p,dinerKey);
    addXp(p,dinerXp);
  }
  for (const order of served) markDone(p,order.id);
}
