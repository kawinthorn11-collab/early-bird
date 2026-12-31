import {arrange} from './answerTools';
import {rounds,shiftAudio} from './microPractice';
import {fieldNotes,courseVoice} from './lessonMedia';
import {episodeById} from './studyOutline';
import {LESSON_STOPS} from './path';
import {FREE_DAYS} from './membership';

type Card={
  id:string;day:number;label:string;hint:string;line:string;voice:string;question:string;correct:string;
  choices:string[];tip:string;example:string;model?:string;path:string;
};
const alias:Record<string,string>={
  repeat:'ฟังไม่ทัน พูดอีกครั้ง อีกที ไม่ได้ยิน พูดช้า อีกทีได้ไหม clarify repeat slower again',
  welcome:'ต้อนรับ ทักทาย จองโต๊ะ สองที่ สวัสดี hello greet greetings customer host seats',
  recommend:'แนะนำเมนู เมนูแนะนำ recommend suggestion specials',allergy:'แพ้อาหาร ถั่ว แพ้ allergic allergy nuts',
  cover:'สลับหน้าที่ ทำแทน ดูแลแทน cover',shift:'เปลี่ยนกะ แลกกะ สลับกะ swap shift',
  bill:'ใบเสร็จ เช็กบิล คิดเงิน receipt bill',split:'หารกัน แยกบิล จ่ายแยก separate checks split',
  wrong:'ออเดอร์ผิด เมนูผิด ผิดโต๊ะ wrong order',swap:'เปลี่ยนเมนู เปลี่ยนออเดอร์ เปลี่ยนเครื่องเคียง substitute change order',
  menus:'เมนู สั่งอาหาร ออเดอร์ menu order',bus:'ป้ายรถ รถเมล์ รถบัส bus',
  name:'จองโต๊ะ การจอง reservation booking',ice:'น้ำแข็ง ไม่ใส่น้ำแข็ง ice',
  directions:'ถามทาง ไปทางไหน directions',complaint:'ร้องเรียน ต่อว่า complaints complain',
  G01:'ปัจจุบัน กำลังทำ present simple continuous',G02:'เมื่อวาน อดีต past simple irregular verbs',
  T01:'แนะนำตัว small talk introduce yourself',P01:'ออกเสียง ทำนองเสียง intonation pronunciation',
};
const cards:Card[]=[
  ...rounds.map(({id,goal,line,answer,category,quiz})=>({
    id,label:goal,day:0,hint:category,line,voice:shiftAudio(id,'line'),
    question:category==='ทำงานเป็นทีม'?'What does your coworker mean?':'What does the guest mean?',
    correct:quiz.intent,choices:arrange([quiz.intent,...quiz.others],id),tip:quiz.listenHint,
    example:answer,model:shiftAudio(id,'answer'),path:'/write/'+id,
  })),
  ...LESSON_STOPS.map(({id,day})=>{
    const f=fieldNotes[id],ep=episodeById(id)!;
    return {id,day,label:ep.title_th,hint:ep.title_en,line:f.line,voice:courseVoice(id),question:f.question,
      correct:f.correct,choices:arrange([f.correct,f.other],id),tip:f.tip,example:f.focus+' · '+f.meaning,path:'/ep/'+id};
  }),
];

const stopWords=new Set('and the for was are can could you how ask say please help want with about need what which would does from tell into words word use english talk start learn learning practice'.split(' '));
const plain=(s:string)=>s.toLowerCase().replace(/[^a-z0-9ก-๙]+/g,' ').trim();
const index=cards.map(card=>({
  card,words:new Set(plain([card.hint,card.label,card.line,card.example].join(' ')).split(' ')),
  direct:plain(card.hint+' '+card.label+' '+card.line),
  keys:(alias[card.id]??'').toLowerCase().split(' ').filter(Boolean),
}));

// Match the current question on this device. Limit the input length for scoring. Never include the query in a URL or a learning record.
export function localChoices(value:string,signed:boolean,from?:string){
  const query=plain(value.slice(0,2000));
  const parts=[...new Set(query.split(' ').filter(w=>w.length>1&&!stopWords.has(w)))].slice(-32);
  const candidates=index.filter(({card})=>signed||card.day<=FREE_DAYS);
  const results=candidates.map(({card,words,direct,keys})=>{
    let score=0;
    if(query&&query===card.id.toLowerCase())score+=100;
    if(query.length>=3&&direct.includes(query))score+=20;
    if(from===card.id&&(!query||value.includes(from)))score+=40;
    for(const k of keys){
      if(/[ก-๙]/.test(k)?query.includes(k):parts.includes(k))score+=Math.min(20,k.length+3);
    }
    for(const word of parts)if(words.has(word))score+=2;
    return {card,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
  const source=results.length?results.map(x=>x.card):
    ['welcome','repeat','swap','cover','G01','G02','C01'].flatMap(id=>candidates.filter(x=>x.card.id===id).map(x=>x.card));
  return {matched:!!query&&results.length>0,items:source.slice(0,7)};
}
export type LocalCard=Card;
