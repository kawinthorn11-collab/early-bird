// Shared wire format for a *manual*, point-in-time release. Nothing in a
// Progress object can cross this boundary as an extra property.
export const areas=[
  ['daily','Daily Learning Journal','บันทึกรายวัน'],
  ['words','Vocabulary Bank','คำที่อยากจำ'],
  ['misses','My Common Mistakes','เรื่องที่พลาดซ้ำ'],
  ['speech','Speaking Practice','ประโยคฝึกพูด'],
  ['books','Reading Library','ชั้นหนังสือ'],
  ['grammar','Grammar Notes','โน้ตไวยากรณ์'],
  ['exams','TOEIC & IELTS','ฝึกสอบ'],
  ['week','Weekly AI Report','สรุป 7 วัน'],
  ['month','Monthly Progress','ผลการเรียนเดือนนี้'],
  ['bu','BU English Major','เอกอังกฤษ BU'],
  ['road','Road to Alaska','เตรียมไป Alaska'],
] as const;
export type Area=typeof areas[number][0];
export type DeckLine={text:string;path?:string;task?:true};
export type DeckPart={id:Area;items:DeckLine[]};
export type Deck={date:string;sections:DeckPart[]};
export const partOf=(id:Area)=>areas.find(a=>a[0]===id)!;
export const WEB='https://kawinthorn11-collab.github.io/early-bird/#';
const clean=(v:unknown,n:number)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(v);
const only=(v:object,keys:string[])=>!!v&&typeof v==='object'&&Object.keys(v).every(k=>keys.includes(k));

export function validDeck(value:unknown):value is Deck{
  const d=value as Deck;
  if(!only(d,['date','sections'])||!clean(d.date,10)||!/^20\d\d-\d\d-\d\d$/.test(d.date)||
     !Number.isFinite(Date.parse(d.date))||new Date(d.date).toISOString().slice(0,10)!==d.date||
     !Array.isArray(d.sections)||!d.sections.length||d.sections.length>areas.length)return false;
  const included=new Set<string>();
  for(const s of d.sections){
    if(!only(s,['id','items'])||!partOf(s.id)||included.has(s.id)||!Array.isArray(s.items)||s.items.length<1||s.items.length>7)return false;
    included.add(s.id);
    for(const item of s.items){
      if(!only(item,['text','path','task'])||!clean(item.text,320)||(item.task!==undefined&&item.task!==true))return false;
      if(item.path!==undefined&&(!clean(item.path,140)||!/^\/[a-zA-Z0-9-]+(?:\/[a-zA-Z0-9-]+){0,4}$/.test(item.path)))return false;
    }
  }
  return true;
}

export function release(date:string,parts:DeckPart[],selected:Area[]):Deck{
  // Build fresh objects. An unchecked section must not survive as a hidden
  // preview, summary field, profile object or source link.
  return {date,sections:parts.filter(p=>selected.includes(p.id)).map(({id,items})=>({
    id,items:items.map(({text,path,task})=>({text,...(path?{path}:{}),...(task?{task:true}:{})})),
  }))};
}
const md=(value:string)=>value.replace(/[<>[\]\\()*_\x60!#|~]/g,'\\$&');
export function deckMarkdown(deck:Deck){
  if(!validDeck(deck))throw Error('ตรวจรายงานก่อนส่งออก');
  return ['# Early Bird — My English Journey',deck.date,...deck.sections.map(s=>{
    const a=partOf(s.id);
    return '## '+a[1]+' · '+a[2]+'\n\n'+s.items.map(item=>
      (item.task?'- [ ] ':'- ')+md(item.text)+(item.path?' [เปิดฝึก]('+WEB+item.path+')':'')
    ).join('\n');
  })].join('\n\n')+'\n';
}
