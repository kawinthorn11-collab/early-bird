import { roleKey, rolePath } from './dialoguePractice';
import coaching from '../content/coaching.json';
import scenarios from '../content/shift.json';
import trail from '../content/trail.json';
import prompts from '../content/micro.json';
import { addDays, daysBetween, todayISO } from './dates';
import { activeDay } from './store';
import type { Progress } from './types';

export const units = trail.map(unit => ({
  ...unit, guide:coaching.find(c=>c.id===unit.id)!,
  stages: unit.lessons.map(id=>({
    ...scenarios.find(s=>s.id===id)!, quiz:prompts.find(q=>q.id===id)!, unit:unit.id,
  })),
}));
export type Unit = typeof units[number];
export const rounds = units.flatMap(u=>u.stages);
export const shiftAudio = (id:string, part:'line'|'answer'|'meaning') => 'denali/shift/' + id + '-' + part + '.webm';
export const unitPath = (id:number) => '/unit/' + id;
export const finalId = (id:number) => 'final-' + id;
export const checkPath = (id:number) => '/check/' + id;
export const guideId = (id:number) => 'guide-' + id;
export const guidePath = (id:number) => '/guide/' + id;
export const stagePath = (id:string) => '/mini/' + id;
export function practicePath(key:string) {
  const [handle] = key.split('/');
  const scene = roleKey(handle);
  if (scene) return rolePath(scene,handle.startsWith('job-'));
  if (handle.startsWith('minute-')) return '/ep/'+handle.slice(7)+'/minute';
  if (handle.startsWith('mini-')) return stagePath(handle.slice(5));
  if (handle.startsWith('guide-')) return guidePath(Number(handle.slice(6)));
  if (handle.startsWith('final-')) return checkPath(Number(handle.slice(6)));
  if (handle.startsWith('table-')) return '/shift-loop/' + handle.slice(6);
  if (handle.startsWith('shift-')) return '/shift/' + handle.slice(6);
  if (handle.startsWith('retell-')) return '/read/' + handle.slice(7);
  return '/journal';
}
export const finishedCount = (p:Progress, unit:Unit) => unit.lessons.filter(id=>p.recall?.[id]).length;
export const unlocked = (p:Progress, unit:Unit) => finishedCount(p,unit) === unit.lessons.length;
export const earned = (p:Progress, unit:Unit) => unlocked(p,unit) && !!p.recall?.[finalId(unit.id)];
export function dueStages(p:Progress, day=todayISO()) {
  return Object.entries(p.recall ?? {}).filter(([,r])=>r.due<=day)
    .sort(([,a],[,b])=>Number(b.difficult)-Number(a.difficult) || a.due.localeCompare(b.due) || a.at-b.at)
    .flatMap(([id,r])=>{
      const guide=units.find(u=>guideId(u.id)===id);
      if(guide) return [{...r,id,unit:guide.id,title:'วลี · '+guide.guide.title,path:guidePath(guide.id)}];
      const unit = units.find(u=>finalId(u.id)===id);
      const scene = rounds.find(s=>s.id===id);
      return unit && unlocked(p,unit) ? [{...r,id,unit:unit.id,title:'พิชิตหน่วย · '+unit.title,path:checkPath(unit.id)}]
        : scene ? [{...r,id,unit:scene.unit,title:scene.goal,path:stagePath(id)}] : [];
    });
}
export type Round = typeof rounds[number];
export type Recall = { date: string; due: string; at: number; stage: number; difficult: boolean };
export const sessionId = (id: string) => 'mini-' + id;
export const completeToday = (p: Progress, id: string, day = todayISO()) => !!p.practice?.[sessionId(id) + '/' + day];
export const checkpoint = (p: Progress, id: string, day = todayISO()) => {
  const done = p.days[day]?.done ?? [];
  return completeToday(p,id,day) ? 3 : done.includes('say-' + id) ? 2 : done.includes('form-' + id) ? 1 : 0;
};

// Pick up unfinished work first. Mistakes come back before the next new
// exchange. Never force a learner to repeat an exercise twice on the same day.
export function nextMicro(p: Progress, day = todayISO(), skip?:string): Round {
  const keys = p.days[day]?.done ?? [];
  const available = rounds.filter(r=>r.id !== skip && !completeToday(p,r.id,day));
  const running = available.find(r=>checkpoint(p,r.id,day)>0 || keys.includes('miss-'+r.id));
  if (running) return running;
  const review = available.filter(r=>p.recall?.[r.id] && p.recall[r.id].due <= day)
    .sort((a,b) => Number(p.recall![b.id].difficult)-Number(p.recall![a.id].difficult)
      || p.recall![a.id].due.localeCompare(p.recall![b.id].due));
  return review[0] ?? available.find(r=>!p.recall?.[r.id])
    ?? available.sort((a,b)=>(p.recall?.[a.id].at ?? 0)-(p.recall?.[b.id].at ?? 0))[0]
    ?? rounds.find(r=>r.id !== skip)!;
}

export function optionsFor(id: string, values: string[], day = todayISO()) {
  const options = [...values];
  let n = daysBetween('2026-01-01',day);
  for (const char of id) n = (n*31 + char.charCodeAt(0)) >>> 0;
  for (let i=options.length-1;i>0;i--) {
    const other = n % (i+1);
    [options[other],options[i]]=[options[i],options[other]];
    n = Math.floor(n/(i+1));
  }
  return options;
}

export function finishMicro(p: Progress, id: string, day = todayISO(), again = false) {
  const history = p.recall ??= {};
  const prior = history[id];
  if (prior?.date === day) return;
  const difficult = again || !!p.days[day]?.done?.includes('miss-' + id);
  const intervals = [1,3,7,14,30];
  const stage = difficult ? 0 : Math.min((prior?.stage ?? 0) + 1, intervals.length-1);
  history[id] = { date:day, at:Date.now(), stage, difficult, due:addDays(day, intervals[stage]) };
  const entry=p.practice?.[(/^(final|guide)-/.test(id)?id:sessionId(id)) + '/' + day];
  if (entry) entry.due=history[id].due;
  const done = activeDay(p,day).done;
  if (!done.includes('mini-snack')) { done.push('mini-snack'); done.sort(); }
}

export function recommendedUnit(p:Progress, day=todayISO()): Unit {
  const next = nextMicro(p,day);
  const midway = checkpoint(p,next.id,day);
  if (midway===1 || midway===2 || (midway===0 && p.days[day]?.done.includes('miss-'+next.id))) return units[next.unit-1];
  const review = dueStages(p,day)[0];
  if (review) return units[review.unit-1];
  return units.find(u=>unlocked(p,u) && !earned(p,u)) ?? units[next.unit-1];
}

export function nextInUnit(p:Progress, u:Unit, day=todayISO()) {
  const markers = p.days[day]?.done ?? [];
  const running = u.stages.find(r=>!completeToday(p,r.id,day)
    && (checkpoint(p,r.id,day)>0 || markers.includes('miss-'+r.id)));
  const due = dueStages(p,day).find(r=>r.unit===u.id && r.id!==guideId(u.id));
  const lesson = running?.id ?? due?.id ?? u.lessons.find(id=>!p.recall?.[id]);
  return lesson ?? finalId(u.id);
}

export function puzzle(unit:Unit, day=todayISO()) {
  const mix = optionsFor(finalId(unit.id), unit.chunks, day);
  if (mix.every((chunk,i)=>unit.chunks[i]===chunk)) mix.unshift(mix.pop()!);
  return mix;
}
