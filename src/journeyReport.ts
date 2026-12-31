import {addDays,thaiDate,todayISO} from './dates';
import {studyDays} from './streak';
import {activitiesOf,type Activity} from './notionActivity';
import {comparison,drills,focusRoute,inRange,weekFacts,type WeekAdvice,type WeekFacts} from './notionWeek';
import {areas,type Area,type DeckLine,type DeckPart} from './notionDeck';
import {skills} from './journey';
import {guestReport,guestLabels} from './guestPractice';
import {counterReport,elapsedLabel} from './counterStats';
import {latestCampus} from './campusProgress';
import {timetable} from './timetable';
import {unitHeading,outlines} from './courseOutline';
import {episodeById,episodes} from './studyOutline';
import {fieldNotes} from './lessonMedia';
import {BOOKS,findBook} from './bookCatalog';
import {pickBooks,type BookIndex} from './bookMatch';
import {exampleKey,savedWords} from './reading';
import {lines} from './voiceLessons';
import {soundSummary,reviewCard,soundRoute,soundLabels} from './soundFocus';
import {lifeChapters} from './denaliLife';
import {rounds} from './microPractice';
import type {Progress} from './types';

const label=(text:string,n=300)=>text.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]+/g,' ').replace(/ +/g,' ').trim().slice(0,n).trim();
const line=(text:string,path?:string,task=false):DeckLine=>({
  text:label(text),...(path?{path}:{}),...(task?{task:true}:{}),
});
const action=(text:string,path:string)=>line(text,path,true);
function summary(a:Activity){
  return line(thaiDate(a.date,false)+' · '+a.title+(a.score==null?'':' · '+a.score+'%'),a.path);
}
function dayText(p:Progress,dates:string[]){
  const time=dates.reduce((sum,d)=>sum+(p.days[d].min??0),0);
  return dates.length+' วัน · บันทึกเวลา '+time+' นาที';
}
function priorDay(p:Progress,day:string){
  const month=day.slice(0,8)+'01',pastEnd=addDays(month,-1);
  const start=pastEnd.slice(0,8)+'01',cut=start.slice(0,8)+day.slice(-2);
  const end=cut>pastEnd?pastEnd:cut;
  const days=studyDays(p).filter(d=>d<=day);
  return {month,days:days.filter(d=>d>=month),start,end,prior:days.filter(d=>inRange(d,start,end))};
}
const track=(a:Activity)=>a.key.startsWith('ep:')?episodeById(a.key.slice(3))?.track:undefined;

export function weeklySection(facts:WeekFacts,advice?:WeekAdvice):DeckPart{
  const focus=advice?.focus??facts.focus,scored=facts.counts.reduce((n,r)=>n+r.n,0);
  const first=facts.counts.reduce((n,r)=>n+r.first,0);
  return {id:'week',items:[
    line((advice?'คำแนะนำจาก Mr.Pete':'สรุปจากแอป')+' · ฝึก '+facts.days+' วัน · '+facts.minutes+' นาที','/skills'),
    line(scored?'ตอบถูกตั้งแต่ครั้งแรก '+first+'/'+scored+' ข้อที่ตรวจได้':'ยังไม่มีข้อที่ตรวจได้ใน 7 วันนี้'),
    line(comparison(facts),'/skills'),
    line('สัปดาห์หน้าเน้น'+skills[focus]+' · '+drills[focus],focusRoute[focus]),
    ...(advice?[line(advice.coach),action(advice.practice,focusRoute[focus])]:[
      action('ฝึก 5 นาทีทุกครั้งที่พร้อม เริ่มด้วยการฟัง 2 นาที ลองใช้ 2 นาที แล้วทวน 1 นาที','/session'),
    ]),
  ]};
}

// No login information, chat, audio, transcripts, free responses, partner data,
// personal class calendar or diary text. Practice examples come from our lessons.
export function makeReport(p:Progress,day=todayISO(),index:BookIndex={}){
  const from=addDays(day,-6),week=weekFacts(p,day);
  const within=(date:string)=>inRange(date,from,day);
  const rows=activitiesOf(p).filter(a=>a.date<=day).reverse();
  const thisWeek=rows.filter(a=>within(a.date));
  const evidence=(p.journey?.log??[]).filter(e=>within(e.day)&&e.help!=='skip').sort((a,b)=>b.at-a.at);
  const days=studyDays(p).filter(within);
  const daily=days.slice().reverse().map(d=>{
    const dayRows=p.days[d],tries=evidence.filter(e=>e.day===d).length;
    return line(thaiDate(d,false)+' · '+(dayRows.min??0)+' นาที · '+dayRows.xp+' XP'+(tries?' · ฝึก '+tries+' ครั้ง':''),'/journal');
  });
  const month=priorDay(p,day);
  const monthRows=rows.filter(a=>a.date>=month.month);
  const epCount=monthRows.filter(a=>a.kind==='บทเรียน').length;
  const monthly=[
    line(thaiDate(month.month,false)+' – '+thaiDate(day,false)+' · '+dayText(p,month.days),'/journal'),
    line('ช่วงเดียวกันของเดือนก่อน · '+dayText(p,month.prior)),
    line('ผ่านบทหลัก '+epCount+' บท · อ่านจบ '+monthRows.filter(a=>a.kind==='อ่านหนังสือ').length+' เล่ม · เก็บศัพท์ '+monthRows.filter(a=>a.kind==='คำศัพท์').length+' คำ'),
    action('เช็กทักษะและกลับมาทวนหลัง 7 กับ 30 วัน','/skills'),
  ];

  const wordRows=new Map(rows.filter(a=>a.kind==='คำศัพท์').map(a=>[a.key,a]));
  const words=savedWords(p).filter(w=>todayISO(w.saved)<=day);
  const sticky=words.filter(w=>w.difficult||w.due<=day||within(todayISO(w.saved)))
    .sort((a,b)=>Number(!!b.difficult)-Number(!!a.difficult)||a.due.localeCompare(b.due)||(b.memory?.miss??0)-(a.memory?.miss??0));
  const vocab=[
    line('เก็บไว้ '+words.length+' คำ · ถึงคิว '+week.due+' คำ · ติดขัดและถึงคิว '+week.difficult+' คำ','/words'),
    ...sticky.slice(0,5).map(w=>{
      const where=wordRows.get('word:'+exampleKey(w));
      return line(label(w.word,68)+' — '+label(w.meaning,155)+' · '+(w.difficult?'เคยติดขัด · ':'')+'ทวน '+thaiDate(w.due,false),where?.path??'/memory');
    }),
    action(words.length?'นึกความหมายภาษาอังกฤษก่อนเปิดบัตร แล้วแต่งประโยคใหม่':'ลองเก็บคำแรกจากหน้าที่กำลังอ่าน',words.length?'/memory':'/books'),
  ];
  const misses=week.misses.map(x=>line('ด้าน'+skills[x.skill]+' · พลาด '+x.n+' ครั้ง · '+drills[x.skill],focusRoute[x.skill]));
  const topics=new Map<string,number>();
  for(const e of evidence)if(!e.ok&&e.help!=='self')topics.set(e.topic,(topics.get(e.topic)??0)+1);
  const repeats=[...topics.entries()].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).flatMap(([key,n])=>{
    const [type,id]=key.split(':');
    if(type==='phonics'){
      const c=reviewCard(lines,key);
      return c?[action('ทวน'+soundLabels[c.feature]+' · '+c.target+' · พลาด '+n+' ครั้ง',soundRoute(c))]:[];
    }
    if(type==='course'&&episodeById(id))return [action(episodeById(id)!.title_th+' · ลองอีกครั้งหลังพลาด '+n+' ครั้ง','/ep/'+id)];
    const life=type==='life'&&lifeChapters.find(c=>c.id===id);
    if(life)return [action(life.label+' · พลาด '+n+' ครั้ง · ฝึกใหม่ตั้งแต่ประโยคแรก','/life/'+life.id)];
    const scene=type==='scene'&&rounds.find(c=>c.id===id);
    if(scene)return [action(scene.goal+' · พลาด '+n+' ครั้ง','/shift/'+scene.id)];
    return [];
  });
  const review=misses.length?[...repeats.slice(0,2),...misses.slice(0,4),action('กลับไปทวนจุดที่ยังพลาด','/path/review')]:
    [line('ยังไม่พบด้านที่พลาดซ้ำตั้งแต่ 2 ครั้งในข้อมูล 7 วันล่าสุด'),action('เก็บตัวอย่างการใช้ภาษาอีกสักรอบ','/skills')];

  const sourceIds=evidence.flatMap(e=>/^(?:voice|course|scene):/.test(e.topic)?[e.topic.split(':')[1]]:[]);
  const voiceIds=[...new Set([...sourceIds,...thisWeek.filter(a=>a.kind==='บทเรียน').map(a=>a.key.slice(3))])];
  const practice=voiceIds.flatMap(id=>lines.filter(l=>l.id===id)).slice(0,3);
  const sounds=soundSummary(evidence);
  const repeat=reviewCard(lines,sounds.retry);
  const speech=[
    ...(sounds.n?[line('แยกเสียงได้เองตั้งแต่ครั้งแรก '+sounds.got+' / '+sounds.n+' ครั้งใน 7 วัน','/lab')]:[]),
    ...(repeat?[action('ลองฟัง'+soundLabels[repeat.feature]+'อีกครั้ง · '+repeat.target,soundRoute(repeat))]:[]),
    line('ฝึกพูดแบบประเมินตนเอง '+week.self+' ครั้ง · ไม่มีการส่งไฟล์เสียง','/lab'),
    ...(practice.length?practice:[lines[0]]).map(l=>action((practice.length?'กลับมาพูด':'ลองเริ่ม')+' · “'+label(l.line,190)+'” · '+label(l.stress,65),'/lab/'+l.id)),
    action('ลองพูดโดยปิดประโยค แล้วเทียบจังหวะกับต้นแบบ','/lab'),
  ];

  const shelf=Object.entries(p.books??{}).sort(([,a],[,b])=>b.at-a.at).flatMap(([id,m])=>{
    const b=findBook(id);
    if(!b||todayISO(m.at)>day||!m.page||!Number.isInteger(m.page))return [];
    const page=Math.max(1,Math.min(m.page,b.pages));
    return [line(b.title+' · '+(m.finished?'อ่านจบ':'หน้า '+page+' จาก '+b.pages),'/read/'+b.id+'/'+page)];
  }).slice(0,3);
  const picks=pickBooks(BOOKS,p,index,undefined,day,true);
  const nextBook=picks[0];
  const books=[
    ...shelf,
    ...(nextBook?[action('เล่มถัดไป · '+nextBook.book.title+' · '+nextBook.book.level+' · '+nextBook.reason,'/read/'+nextBook.book.id+'/1')]:[]),
    action('อ่านหนึ่งหน้าแล้วเล่าจากความจำเป็นภาษาอังกฤษ','/books/smart'),
  ];
  const latest=rows.filter(a=>track(a)==='grammar').slice(0,2);
  const chosen=latest.length?latest.map(a=>a.key.slice(3)):[episodes.find(ep=>ep.track==='grammar')!.id];
  const grammar=chosen.flatMap(id=>{
    const note=fieldNotes[id],ep=episodeById(id)!;
    return [line((latest.length?'ทบทวน':'เริ่มจาก')+' · '+id+' · '+ep.title_th,'/ep/'+id),
      line(note.line),action(note.tip,'/ep/'+id+'/minute')];
  });
  const tests=rows.filter(a=>a.kind==='TOEIC'||a.kind==='ข้อสอบจำลอง'||['toeic','ielts'].includes(track(a)??''));
  const exams=[
    ...tests.slice(0,3).map(summary),
    ...(['toeic','ielts'] as const).map(t=>{
      const first=episodes.find(ep=>ep.track===t&&!p.b2?.eps[ep.id])??episodes.find(ep=>ep.track===t)!;
      return action(t.toUpperCase()+' · '+first.title_th,'/ep/'+first.id);
    }),
    action('เปิดเอกสารเตรียมสอบจากแหล่งทางการ','/books/journey/exams'),
  ];
  const completed=rows.filter(a=>a.key.startsWith('bu:'));
  const pending=latestCampus(p,k=>!!unitHeading(k));
  const active=new Set(timetable.classes.map(c=>c.code));
  const next=pending?unitHeading(pending):[...outlines].sort((a,b)=>Number(active.has(b.code))-Number(active.has(a.code))).flatMap(o=>o.units).find(u=>!p.units[u.id]);
  const bu=[
    line('ผ่านหน่วยของ BU แล้ว '+completed.length+' หน่วย','/plan'),
    ...completed.slice(0,3).map(summary),
    ...(next?[action((pending?'เรียนต่อ':'หน่วยที่ยังไม่ได้ทำ')+' · '+next.id+' · '+next.title_th,'/course/'+next.id.split('-')[0]+'/'+next.id)]:[]),
  ];
  const past=lifeChapters.filter(c=>p.life?.[c.id]?.mask);
  const stop=lifeChapters.find(c=>!p.life?.[c.id]?.mask)??lifeChapters.at(-1)!;
  const shift=rounds.find(r=>p.recall?.[r.id]?.difficult)??rounds.find(r=>!p.recall?.[r.id])??rounds[0];
  const counter=counterReport(p,7,day).now;
  const guests=guestReport(evidence,day);
  const road=[
    ...(guests.n?[line('ฟังลูกค้าครั้งแรกได้เอง · '+guests.stats.filter(s=>s.n)
      .map(s=>guestLabels[s.voice]+' '+s.right+'/'+s.n).join(' · '),'/session/voices')]:[]),
    ...(counter.orders.n?[line('ตามทันตอนลูกค้าเปลี่ยนออร์เดอร์เอง '+counter.orders.right+'/'+counter.orders.n+' ครั้งใน 7 วัน','/skills')]:[]),
    ...(counter.request.n?[line('ขอรายละเอียดได้เอง '+counter.request.right+'/'+counter.request.n+' ครั้งใน 7 วัน','/skills')]:[]),
    ...(counter.story.best?[line('ช่วงเล่าเรื่องต่อเนื่องยาวสุดประมาณ '+elapsedLabel(counter.story.best)+' ใน 7 วัน','/skills')]:[]),
    line('ผ่าน '+past.length+' จาก '+lifeChapters.length+' ฉากใน Denali Life · ฝึกงานร้านอาหาร '+rounds.filter(r=>p.recall?.[r.id]).length+' จาก '+rounds.length+' สถานการณ์','/life'),
    action('ลองตัดสินใจในฉาก '+stop.label+' · '+stop.goal,'/life/'+stop.id),
    action('ฟังแล้วตอบลูกค้า · “'+shift.line+'”','/shift/'+shift.id),
  ];
  const buckets:Record<Area,DeckLine[]>={
    daily:daily.length?daily:[action('ยังไม่มีวันที่ฝึกใน 7 วันล่าสุด ลองเริ่มสั้น ๆ ด้วยการฟัง','/session')],
    words:vocab,misses:review,speech,books,grammar,exams,week:weeklySection(week).items,month:monthly,bu,road,
  };
  const sections:DeckPart[]=areas.map(([id])=>({id,items:buckets[id]}));
  return {day,from,week,sections,next:nextBook?.book,phrase:practice[0]??lines[0]};
}
