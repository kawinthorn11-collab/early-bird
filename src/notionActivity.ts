import {roomSource} from './roomWords';
import {filmSource} from './cinemaLines';
// Everything the learner has finished, as rows for the Notion log. Derived from progress every time, so nothing done
// in the app is missed and each activity has one stable key; progress remembers which keys Notion already has.
import { episodeById, mockById } from './studyOutline';
import { roleKey, rolePath } from './dialoguePractice';
import followups from '../content/shift-followup.json';
import { sets as storySets, roundKey } from './phraseSets';
import { dinerKey, dinerPath, findOrder } from './diner';
import { campusSource, campusUnit } from './campusAudio';
import { firstShift } from './firstShift';
import { minutePath, PATH } from './path';
import { clipById, KINDS } from './clipIndex';
import { PET_LEVELS, grownPoints, petLevel } from './petCare';
import { todayISO, addDays, type ISODate } from './dates';
import { findBook } from './bookCatalog';
import { rounds, units, guideId, finalId, practicePath } from './microPractice';
import type { Progress } from './types';

export const ACTIVITY_KINDS = ['บทเรียน', 'ข้อสอบจำลอง', 'คลิปฝึก', 'วัดระดับ', 'TOEIC', 'สัตว์เลี้ยง', 'อ่านหนังสือ', 'คำศัพท์', 'ฝึกใช้ภาษา', 'ทวนศัพท์', 'ผ่านหน่วย'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];
export type Activity = { key: string; kind: ActivityKind; title: string; date: ISODate; score?: number; level?: string; day?: number; detail?: string; path?: string; next?:string; due?:ISODate; minutes?:number; at?:number };

export function activitiesOf(p: Progress, animal?: string): Activity[] {
  const out: Activity[] = [];
  for (const [id,result] of Object.entries(p.units)) {
    const ref=campusUnit(id);
    if (!ref) continue;
    out.push({key:'bu:'+id,kind:'ผ่านหน่วย',title:ref.title,detail:ref.unit.title_en,
      date:result.done,score:result.best,path:ref.path,due:addDays(result.done,(result.best??0)<80?1:3),
      next:'ฟังโดยปิดข้อความ แล้วพูดใจความอีกครั้งด้วยคำของตัวเอง'});
  }
  for (const [id, r] of Object.entries(p.b2?.eps ?? {})) {
    const ep = episodeById(id), mock = ep ? null : mockById(id), day = PATH.find((s) => s.id === id)?.day;
    if (ep) out.push({ key: `ep:${id}`, kind: 'บทเรียน', title: ep.title_th, date: r.done, score: r.best, level: ep.level, day,
      path:'/ep/'+id, due:addDays(r.done,r.best<80?1:3), next:'ปิดตัวอย่างแล้วแต่งประโยคใหม่ด้วยหลักที่เรียนหนึ่งประโยค' });
    else if (mock) out.push({ key: `mock:${id}`, kind: 'ข้อสอบจำลอง', title: mock.title_th, date: r.done, score: r.best, day, path:'/mock/'+id,
      due:addDays(r.done,1), next:'ทวนข้อที่พลาดแล้วอธิบายว่าทำไมตัวเลือกอื่นไม่เหมาะ' });
  }
  for (const [date, d] of Object.entries(p.days)) for (const k of d.done) {
    if (k.startsWith('ear:')) {
      const ep = episodeById(k.slice(4));
      if (ep) out.push({ key: k + ':' + date, kind:'ฝึกใช้ภาษา', title:'เกมฝึกฟัง · ' + ep.title_th, date,
        level:ep.level, path:'/ear/' + ep.id, next:'ฟังรอบแรกโดยปิดข้อความ แล้วลองตอบด้วยคำของตัวเอง',
        detail:'จับใจความ เรียงประโยค และฝึกตอบกลับ' });
      continue;
    }
    if (k.startsWith('catch:')) {
      const scene = rounds.find(r => r.id === k.slice(6));
      if (scene) out.push({key:k + ':' + date, kind:'ฝึกใช้ภาษา', title:'ฟังสั้น · ' + scene.goal,
        level:scene.level, date, path:'/shift-loop/rescue/' + scene.id, detail:scene.line,
        next:'ลองพูดตอบโดยใช้คำของตัวเอง'});
      continue;
    }
    if (k.startsWith('story-set-')) {
      const set=storySets.find(s=>roundKey(s.id)===k);
      if (set) out.push({key:k+':'+date,kind:'ฝึกใช้ภาษา',title:'ด่านฟังวลี · '+set.title,date,
        path:'/books/phrases/'+set.id, due:addDays(date,1),
        detail:set.clues.map(([phrase])=>phrase).join(' · '),
        next:'ฟังซ้ำโดยไม่เปิดคำใบ้ แล้วลองใช้วลีหนึ่งในประโยคของตัวเอง'});
      continue;
    }
    if (k === dinerKey) {
      out.push({key:'diner:'+date, kind:'ฝึกใช้ภาษา', title:'ฟังแล้วเสิร์ฟ · 3 โต๊ะ', date,
        path:dinerPath(), due:addDays(date,1), detail:'ฟังออเดอร์ จัดถาด และฝึกทวนกับลูกค้า',
        next:'ลองฟังโดยไม่เปิดข้อความ แล้วทวนจำนวนและชื่อเมนูให้ครบ'});
      continue;
    }
    if (k === 'game-blitz') {
      out.push({key:'blitz:' + date, kind:'ทวนศัพท์', title:'ทวน 6 ข้อผ่านแล้ว', date, path:'/shift-loop/blitz',
        detail:'ทวนประโยคจากสถานการณ์ในร้านและคลังคำของฉัน', next:'ใช้วลีที่ทวนแต่งประโยคใหม่'});
      continue;
    }
    if (!k.startsWith('clip-')) continue;
    const c = clipById(k.slice(5));
    if (c) out.push({ key: `clip:${c.id}`, kind: 'คลิปฝึก', title: c.title_th, date, level: c.level, path:'/clip/'+c.id, next:'ฟังอีกครั้งโดยปิดคำบรรยาย แล้วพูดตามหนึ่งช่วง', detail: `${KINDS[c.kind].th} · ${c.channel} · ${c.minutes} นาที` });
  }
  (p.placement ?? []).forEach((r, i) => out.push({
    key: `test:${r.date}:${i}`, kind: 'วัดระดับ', title: `แบบทดสอบวัดระดับ ครั้งที่ ${i + 1}`, date: r.date, score: r.score, level: r.level, minutes:r.minutes, path:'/path', next:'เลือกบทเรียนในทักษะที่ต้องฝึกเพิ่ม',
    detail: `${r.level} · ${r.score}/100 · ไวยากรณ์ ${r.skills.grammar} คำศัพท์ ${r.skills.vocab} อ่าน ${r.skills.reading} ฟัง ${r.skills.listening}`,
  }));
  (p.toeic ?? []).forEach((r, i) => out.push({
    key: `toeic:${r.test}:${r.date}:${i}`, kind: 'TOEIC', date: r.date, minutes:r.minutes, path:'/toeic', next:'ทวนพาร์ตที่ยังทำได้ไม่คล่องครั้งละ 5 ข้อ',
    title: `TOEIC ${r.test.toUpperCase()} ${r.mode === 'full' ? 'เต็มชุด' : r.mode === 'listening' ? 'Listening' : 'Reading'}`,
    score: r.total != null ? Math.round(r.total / 9.9) : Math.round(((r.listening ?? r.reading ?? 0) / 495) * 100),
    detail: [r.listening != null && `Listening ${r.listening}`, r.reading != null && `Reading ${r.reading}`, r.total != null && `รวม ${r.total}/990`].filter(Boolean).join(' · '),
  }));
  // A private reply, personal definition, voice recording or AI chat is never part of these rows.
  for (const [id, mark] of Object.entries(p.books ?? {})) {
    const book = findBook(id);
    if (!mark.finished || !book) continue;
    out.push({ key: 'read:' + id, kind: 'อ่านหนังสือ', date: mark.finished, title: book.title, level: book.level,
      detail: book.pages + ' หน้า · ' + (book.pdf ? 'ประมาณ ' : '') + book.words + ' คำ · ' + book.question, path: '/read/' + id, due:addDays(mark.finished,1), next:'ปิดหนังสือแล้วเล่าเรื่องเป็นภาษาอังกฤษสักสองประโยค' });
  }
  for (const [key, card] of Object.entries(p.bookWords ?? {})) {
    if (!('word' in card)) continue;
    if (card.role !== undefined) {
      const match=/^([A-Z]\d\d)-[1-3]$/.exec(card.role);
      const ep=match && episodeById(match[1]);
      if (!ep) continue;
      out.push({key:'word:'+key,kind:'คำศัพท์',title:card.word,date:todayISO(card.saved),level:ep.level,at:card.saved,
        due:todayISO(card.saved),next:'ฟังช่วงเดิมแล้วลองใช้วลีนี้กับลูกค้าหรือเพื่อน',
        detail:ep.title_th+' · '+card.sentence,path:rolePath(card.role,card.guided)});
      continue;
    }
    if (card.scene !== undefined) {
      const item=roomSource(card.scene);
      if(item){
        out.push({key:'word:'+key,kind:'คำศัพท์',title:item.card.word,date:todayISO(card.saved),at:card.saved,
          detail:item.title+' · '+item.card.sentence,path:item.path,due:todayISO(card.saved),
          next:'ฟังคำใบ้แล้วชี้สิ่งของในห้อง'});
        continue;
      }
      const screen=filmSource(card.scene);
      if(screen){
        out.push({key:'word:'+key,kind:'คำศัพท์',title:screen.card.word,date:todayISO(card.saved),at:card.saved,
          detail:screen.film.title+' · '+screen.card.sentence,path:screen.path,due:todayISO(card.saved),
          next:'ฟังประโยคเดิมอีกครั้งแล้วลองพูดตามโดยไม่ดูซับ'});
        continue;
      }
      const ref=campusSource(card.scene);
      if (ref) {
        out.push({key:'word:'+key,kind:'คำศัพท์',title:card.word,date:todayISO(card.saved),at:card.saved,
          detail:ref.title,path:ref.path,due:todayISO(card.saved),
          next:ref.term===undefined?'ฟังตัวอย่างในบทเดิม แล้วลองพูดประโยคใหม่ด้วยวลีนี้':'ฟังประโยคในบัตรคำแล้วลองอธิบายความหมายเป็นอังกฤษ'});
        continue;
      }
      const order = findOrder(card.scene);
      if (order) {
        out.push({key:'word:'+key,kind:'คำศัพท์',title:order.focus,date:todayISO(card.saved),
          level:order.level,at:card.saved,due:todayISO(card.saved),next:'ฟังคำสั่งซื้ออีกครั้งแล้วพูดทวนให้ครบ',
          detail:'ฟังแล้วเสิร์ฟ · '+order.line,path:dinerPath(order.id)});
        continue;
      }
      const scene = rounds.find(s=>s.id===card.scene);
      if (!scene) continue;
      out.push({ key: 'word:' + key, kind:'คำศัพท์', title:card.word, date:todayISO(card.saved), level:scene.level, at:card.saved,
        due:todayISO(card.saved), next:'ฟังประโยคแล้วตอบด้วยคำของตัวเอง',
        detail:scene.goal + ' · ' + scene.line, path:'/shift/' + scene.id });
      continue;
    }
    if (card.lesson !== undefined) {
      const ep = episodeById(card.lesson);
      if (!ep) continue;
      out.push({ key: 'word:' + key, kind:'คำศัพท์', title:card.word, date:todayISO(card.saved), level:ep.level, at:card.saved,
        due:todayISO(card.saved), next:'เปิดฟังอีกครั้งแล้วลองใช้วลีนี้ในสถานการณ์ใหม่',
        detail:ep.title_th + ' · ' + card.sentence, path:'/ep/' + ep.id });
      continue;
    }
    const book = findBook(card.book);
    if (!book) continue;
    out.push({ key: 'word:' + key, kind: 'คำศัพท์', title: card.word, date: todayISO(card.saved), level: book.level, at:card.saved,
      due: todayISO(card.saved), next:'ลองอธิบาย '+card.word+' เป็นภาษาอังกฤษ แล้วแต่งประโยคของตัวเอง',
      detail: book.title + ' · หน้า ' + card.page + ' · ' + card.sentence, path: '/read/' + card.book + '/' + card.page });
  }
  for (const [date, d] of Object.entries(p.days)) {
    if (d.done.includes('course-review')) out.push({
      key: 'course-review:'+date, kind:'บทเรียน', date, title:'ทวนข้อฝึกจากบทเรียน',
      path:'/path/review', next:'เปิดรอบทวนตามนัด ฟังฉากเดิมแล้วลองนึกคำตอบ',
    });
    if (!d.done.includes('word-review')) continue;
    const rated = d.done.filter(k=>k.startsWith('rated:en-'));
    const due = rated.map(k=>k.split(':')[2]).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)).sort()[0];
    out.push({ key: 'review:' + date, kind: 'ทวนศัพท์', date, title: 'ทวนคำและวลี',
      next:'เริ่มจากคำที่ยังนึกไม่ออก แล้วลองยกตัวอย่างใหม่', due, detail: 'English → English', path: '/words/review' });
  }
  for (const [key, entry] of Object.entries(p.practice ?? {})) {
    const action = key.split('/')[0];
    const quick = action.startsWith('mini-');
    const last = units.find(u=>finalId(u.id)===action);
    const mode=entry.spoken?'พูด':'เขียน';
    const guide=units.find(u=>guideId(u.id)===action);
    const sceneKey=roleKey(action);
    if (sceneKey) {
      const [id,turn]=sceneKey.split('-');
      const ep=episodeById(id);
      const guided=action.startsWith('job-');
      const job=guided && firstShift.find(item=>item.key===sceneKey);
      if (ep && (!guided || job)) out.push({key:'practice:'+key, kind:'ฝึกใช้ภาษา', date:entry.date, at:entry.at,
        title:job ? 'กะแรก · '+job.title : 'สวมบท · '+ep.title_th+' · ฉาก '+turn, level:ep.level,
        detail:'ฟังคู่สนทนา · '+mode+'ตอบนอกบท', path:practicePath(key),
        next:job ? job.tip : 'ลองสลับตัวละครแล้วตอบโดยไม่เปิดบทพูด'});
      continue;
    }
    if (action.startsWith('table-')) {
      const round = rounds.find(r => r.id === action.slice(6));
      if (round) {
        const follow = followups[round.id as keyof typeof followups];
        out.push({ key:'practice:'+key, kind:'ฝึกใช้ภาษา', title:'ซ้อมกะ · ' + round.goal,
          date:entry.date, at:entry.at, level:round.level, detail:mode + 'ตอบต่อ · ' + follow.line,
          path:practicePath(key), next:follow.hint, due:entry.due });
      }
      continue;
    }
    if (action.startsWith('minute-')) {
      const ep=episodeById(action.slice(7));
      if (ep) out.push({ key:'practice:'+key, kind:'ฝึกใช้ภาษา', title:'ฝึก 1 นาที · '+ep.title_th, date:entry.date,
        level:ep.level, at:entry.at, detail:'ฟังจับใจความ · เรียงประโยค · '+mode+'ตอบ', path:minutePath(ep.id),
        next:'ลองตอบสถานการณ์เดิมด้วยอีกประโยค โดยไม่เปิดคำใบ้' });
      continue;
    }
    if(guide) {
      out.push({ key:'practice:'+key, kind:'ฝึกใช้ภาษา', title:'วลี · '+guide.guide.title, date:entry.date, at:entry.at,
        level:guide.stages[0].level, detail:mode+' · '+guide.guide.phrase+' · '+guide.guide.meaning, due:entry.due,
        path:practicePath(key), next:'ลองเปลี่ยนคำในประโยคตัวอย่าง · '+guide.guide.hint });
      continue;
    }
    if (last) {
      out.push({key:'practice:'+key,kind:'ผ่านหน่วย',title:'หน่วย '+last.id+' · '+last.title, date:entry.date, at:entry.at,
        detail:mode+' · '+last.line, level:last.stages.at(-1)?.level, next:'ลองเปลี่ยนคำตอบเป็นอีกสำนวน · '+last.hint,
        path:practicePath(key), due:entry.due ?? (p.recall?.[action]?.date===entry.date?p.recall[action].due:undefined)});
      continue;
    }
    const scene = action.startsWith('shift-') || quick ? rounds.find(x => x.id === action.slice(quick ? 5 : 6)) : undefined;
    const book = action.startsWith('retell-') ? findBook(action.slice(7)) : undefined;
    if (!book && !scene) continue;
    out.push({ key: 'practice:' + key, kind: 'ฝึกใช้ภาษา', date: entry.date, title: scene ? 'Denali · ' + scene.goal : 'เล่าเรื่อง · ' + book!.title,
      level: scene?.level ?? book?.level, at:entry.at,
      detail: [quick&&scene&&'หน่วย '+scene.unit,mode,scene?.line ?? book?.question].filter(Boolean).join(' · '),
      path:practicePath(key), due:entry.due ?? (quick && scene && p.recall?.[scene.id]?.date===entry.date?p.recall[scene.id].due:undefined),
      next:scene ? (p.days[entry.date]?.done.includes('miss-'+scene.id)?'ฟังช้า ๆ แล้วพูดตาม · ':'ลองตอบโดยไม่อ่าน · ')+scene.hint : 'เล่าอีกครั้งจากความจำโดยใช้คำที่เก็บไว้' });
  }
  const lv = petLevel(grownPoints(p));
  // only the level reached most recently: its date is the feeding that reached it, which earlier levels no longer have
  const carriedLevel = p.pet?.keepsakes ? petLevel(grownPoints({ pet:p.pet, days:{} })).level : 1;
  if (p.pet?.lastFed && lv.level > carriedLevel) out.push({
    key: `pet:L${lv.level}`, kind: 'สัตว์เลี้ยง', date: p.pet.lastFed, path:'/pet', title: `${p.pet.name || animal || 'สัตว์เลี้ยง'} ขึ้นเลเวล ${lv.level}`, detail: `${lv.stage} · รางวัล: ${PET_LEVELS[lv.level - 1].reward.th}`,
  });
  // a clip redone on another day is one activity, dated the first time it was finished
  const first = new Map<string, Activity>();
  for (const a of out.sort((x, y) => x.date.localeCompare(y.date) || x.key.localeCompare(y.key))) if (!first.has(a.key)) first.set(a.key, a);
  return [...first.values()];
}

// Receipts follow a destination, so a new linked notebook gets its own backfill.
// Store only a short suffix of each database id, never its URL or access token.
export const receipt = (key:string,db?:string|null) => db ? db.replaceAll('-','').slice(-14).toLowerCase()+'|'+key : key;
export function markLogged(p:Progress,key:string,db:string) {
  const token=receipt(key,db);
  if(!p.notionLogged?.includes(token)) p.notionLogged=[...(p.notionLogged ?? []),token].sort();
}
export const unlogged = (p: Progress, animal?: string, db?:string|null) => {
  const done = new Set(p.notionLogged);
  return activitiesOf(p, animal).filter(a=>!done.has(receipt(a.key,db)));
};
