import { SHELF_ORDER, TOPIC_SHORTCUTS } from './bookCatalog';
import { bookUrl, GENRES, STYLES } from './reading';
import { guidePath, rounds, stagePath, unitPath, units } from './microPractice';
import { lessonHeading, LESSON_STOPS, minutePath, PATH, stageNumber } from './path';
import { episodeById, TRACKS } from './studyOutline';
import { campusWords } from './campusWordIndex';
import { clipDuration, clipTime, fieldNotes } from './lessonMedia';
import { catalog } from './curriculum';
import { MORE } from './menu';
import type { SymbolName } from './Icon';

export const scopes = [
  ['all', 'ทั้งหมด'], ['stage', 'ด่าน'], ['clip', 'คลิป'], ['term', 'ศัพท์'], ['book', 'หนังสือ'], ['page', 'เมนู'],
] as const;
export type Scope = (typeof scopes)[number][0];
export type Hit = {
  kind: Exclude<Scope, 'all'>;
  to: string;
  mark: SymbolName;
  label: string;
  note: string;
  id?: string;
  number?: number;
  extra?: string;
  alias?: string;
  wordId?: string;
};

const pages: Hit[] = [
  { kind:'page', to:'/', mark:'home', label:'วันนี้', note:'กลับหน้าแรกและเรียนต่อ' },
  { kind:'page', to:'/path', mark:'trail', label:'บทเรียนหลัก', note:'แผนที่ด่าน BU และข้อสอบจำลอง' },
  { kind:'page', to:minutePath(LESSON_STOPS[0].id), mark:'clock', label:'ฝึก 1 นาที', note:'ฟัง เรียงคำ แล้วตอบเอง · ด่านแรก', extra:'minute สั้น เรียงประโยค' },
  { kind:'page', to:'/path/review', mark:'repeat', label:'ทวนบทเรียน', note:'นัดทวนข้อฝึกจากด่านหลัก', extra:'srs review' },
  { kind:'page', to:'/games/orders', mark:'cutlery', label:'ฟังแล้วเสิร์ฟ', note:'ฟังลูกค้า จัดถาด และทวนออเดอร์ 3 โต๊ะ', extra:'อาหาร ร้านอาหาร รับออร์เดอร์ ออเดอร์ diner orders food menu work travel denali' },
  { kind:'page', to:'/ear', mark:'headset', label:'เกมฝึกฟัง', note:'ฟังและตอบ 3 ข้อในบทเรียน', extra:'listening ฝึกฟัง' },
  { kind:'page', to:'/shift-loop', mark:'cutlery', label:'ซ้อมกะที่ร้าน', note:'ฝึกบทสนทนาในร้านอาหาร · 60 ฉาก', extra:'denali alaska' },
  { kind:'page', to:'/shift-loop/rescue', mark:'clock', label:'ฟัง 30 วินาที', note:'ฟังแล้วเลือกใจความ 1 ข้อ' },
  { kind:'page', to:'/shift-loop/blitz', mark:'repeat', label:'ทวน 6 ข้อ', note:'ทวนจุดพลาด คำศัพท์ และวลีที่ใช้ในร้าน' },
  { kind:'page', to:'/books/phrases', mark:'trail', label:'ด่านฟังวลี', note:'ฟังจากหนังสือ เลือกวลีที่ได้ยิน แล้วลองพูดตาม', extra:'วลีภาษาอังกฤษ เกมจับวลี phrase challenge' },
  { kind:'page', to:'/books/workshop', mark:'pdf', label:'PDF มาใหม่', note:'ฝึกอังกฤษจากงานบริการ การเงิน และจิตวิทยา', extra:'แบบฝึกหัด หนังสือใหม่ workshop paycheck' },
  { kind:'page', to:'/books/listen', mark:'headset', label:'ฟังจากหนังสือ', note:'ค้นคำหรือวลีในหนังสือภาพ แล้วฝึกพูดตามทีละประโยค', extra:'ค้นประโยค shadowing story sentence' },
  { kind:'page', to:'/radio', mark:'headset', label:'วิทยุเดินเล่น', note:'ฟังต่อเนื่องและเว้นช่วงตอบ', extra:'walk radio' },
  ...MORE.map(item => ({ kind:'page' as const, ...item })),
  { kind:'page', to:'/path/videos/short', mark:'play', label:'คลิปสั้น', note:'ฝึกฟังไม่เกิน 3 นาที' },
  ...TOPIC_SHORTCUTS.map(({key,label,icon}):Hit=>({
    kind:'page', to:'/books/'+key, mark:icon, label, note:'หมวดหนังสือ · ห้องสมุด', extra:key,
  })),
];
const lessons: Hit[] = PATH.map(({id,to,title,note,week})=>{
  const ep = episodeById(id);
  if (!ep) return {kind:'stage',to,id,mark:'trophy',label:title,note:`สัปดาห์ ${week} · ${note}`};
  const number = stageNumber(id);
  return {kind:'stage',to,id,number,mark:'trail',label:lessonHeading(id,title),alias:title,note:`ด่าน ${number} · ${id} · ${note}`,
    extra:[title,ep.title_en,TRACKS[ep.track].en,ep.goal_th,fieldNotes[id].focus].join(' ')};
});
const clips: Hit[] = lessons.filter(l=>l.number).map(({id,number,label,note,extra})=>{
  const {video,focus} = fieldNotes[id!];
  return {kind:'clip',to:'/path/videos/'+id,id,number,mark:'play',label:video.title,
    note:`คลิป ${number} · ${video.channel} · ${clipTime(clipDuration(video))}`,
    extra:[label,note,extra,focus,video.id,'YouTube',video.file?'mp4 ฝึกพูดตาม':''].join(' ')};
});
const library: Hit[] = SHELF_ORDER.map(b=>({
  kind:'book',to:bookUrl(b.id),mark:'book',label:b.title,
  note:`${GENRES[b.category]} · ${STYLES[b.style]} · ${b.level} · ${b.pages} หน้า`,
  extra:['หนังสือ PDF',b.category,b.style,b.id,b.pdf?.publisher,b.pdf?.author,b.pdf?.term,b.pdf?'':'ภาพ',
    TOPIC_SHORTCUTS.find(t=>t.key===b.category)?.label, b.category==='money'?'finance savings':''].join(' '),
}));
// Search English explanations and Thai equivalents without revealing the solution
// in the result. A word in another subject may have a different meaning.
const vocabulary: Hit[] = campusWords.map(({entry,label,thai,ref,key})=>({
  kind:'term',to:ref.path,mark:'headset',wordId:key,label,alias:thai,
  note:'ศัพท์ BU · '+ref.title,
  extra:[thai,entry.word,entry.meaning,entry.sentence,ref.unit.id,ref.unit.title_en,ref.code.replace(/(\d)/,' $1')].join(' '),
}));
const practice: Hit[] = [
  ...units.flatMap((u):Hit[]=>[
    {kind:'stage',to:unitPath(u.id),mark:'mountain',label:'หน่วย '+u.id+' · '+u.title,note:'Denali · '+u.english},
    {kind:'stage',to:guidePath(u.id),mark:'layers',label:u.guide.phrase,note:'สอนวลี · '+u.guide.title},
  ]),
  ...rounds.flatMap((s):Hit[]=>[
    {kind:'stage',to:stagePath(s.id),mark:'coffee',label:s.goal,note:'ฝึก 3 นาที · '+s.level+' · '+s.line},
    {kind:'stage',to:'/shift/'+s.id,mark:'speech',label:s.line,note:'ฝึกพูด · '+s.goal+' · '+s.level},
  ]),
];

const normal = (value:string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[๐-๙]/g, n=>String(n.charCodeAt(0)-3664))
  .replace(/['’‘]/gu,'').replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim();
const coursePages:Hit[] = catalog.map(c=>({
  kind:'page', mark:'book', to:'/course/'+c.code, label:c.code+' · '+c.name_th,
  note:c.name_en, extra:'BU รายวิชา '+c.code_th+' '+c.code.replace(/(\d)/,' $1'),
}));
const index = [...pages, ...lessons, ...clips, ...library, ...practice, ...coursePages, ...vocabulary].map(hit=>({
  hit, title:normal(hit.label), alias:normal(hit.alias??''), tags:normal(hit.note), text:normal([hit.label,hit.note,hit.id,hit.extra].join(' ')),
}));

/** Numeric queries pair a numbered stage with its corresponding clip, excluding mocks. */
export function findItems(value: string, scope:Scope='all'):Hit[] {
  const query = normal(value);
  if (!query) return scope==='all' ? pages : index.filter(i=>i.hit.kind===scope).map(i=>i.hit);
  const match = /^(?:(ด่าน|คลิป|บท|ep|stage|video)(?:ที่)?\s*)?(\d+)$/.exec(query);
  const terms = query.split(' ');
  const results:{hit:Hit;score:number}[]=[];
  for (const {hit,title,alias,tags,text} of index) {
    if (scope!=='all' && hit.kind!==scope) continue;
    if (match && (scope==='all'||scope==='stage'||scope==='clip')) {
      if (hit.number!==Number(match[2])) continue;
      const wantsClip=match[1]==='คลิป'||match[1]==='video';
      results.push({hit,score:(hit.kind==='clip')===wantsClip?0:1});
      continue;
    }
    if (!terms.every(term=>text.includes(term))) continue;
    const score=hit.id?.toLowerCase()===query || title===query || alias===query ? 0
      : title.startsWith(query) || alias.startsWith(query) ? 1
      : title.includes(query) || alias.includes(query) || terms.some(t=>t===title || t===alias) ? 2
      : tags.includes(query) ? 3 : 4;
    results.push({hit,score});
  }
  return results.sort((a,b)=>a.score-b.score).map(r=>r.hit);
}
