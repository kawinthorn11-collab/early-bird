import {savedWords,wordKey,sentenceAt,inkTokens,bookSenseIndex,matchingSense, type Book,type Edition} from './reading';
import {lookupGloss,type Gloss} from './readerGloss';
import {estimateRecall} from './wordMemory';
import {todayISO} from './dates';
import type {Progress,BookWord,WordExample} from './types';

export type WordSample={kind:'story'|'sample';words:Record<string,number>;first?:number;last?:number;digest?:string};
export type BookIndex=Record<string,WordSample>;
export function dueHighlight(card?:BookWord|{removed:true;at:number},day=todayISO()){
  if(!card||!('word' in card))return false;
  return !!card.difficult||card.stage>0&&(card.due<=day||(estimateRecall(card.memory,day)??100)<90);
}
export function wordProfile(p:Progress,day=todayISO()){
  const known=new Set<string>(),due=new Set<string>(),seen=new Set<string>();
  for(const card of savedWords(p)){
    const key=wordKey(card.word);
    seen.add(key);
    if(dueHighlight(card,day)){due.add(key);continue}
    if(card.stage>=2&&!card.difficult)known.add(key);
  }
  // One spelling can refer to several meanings. Keep the estimate conservative.
  for(const key of due)known.delete(key);
  return {known,due,seen,senses:bookSenseIndex(p)};
}
export function coverage(profile:ReturnType<typeof wordProfile>,sample?:WordSample,book?:Book){
  if(!sample)return;
  const words=Object.keys(sample.words);
  if(!words.length)return;
  // A book can introduce another meaning of a familiar spelling. Only score the
  // headword when its reviewed sense matches a card, e.g. magic vs spelling a name.
  const f=book?.pdf,term=f&&wordKey(f.term);
  const cards=term&&profile.senses.get(term);
  const skip=cards&&book&&f&&!matchingSense(cards,book.id,f.start??1,f.meaning)?term:undefined;
  const known=words.filter(w=>w!==skip&&profile.known.has(w)).length;
  const revise=words.filter(w=>w!==skip&&profile.due.has(w)).length;
  const seen=words.filter(w=>w!==skip&&profile.seen.has(w)).length;
  return {known,revise,seen,total:words.length,unknown:words.length-seen,
    percent:seen?Math.round(known*100/words.length):null};
}
const order=['A1','A2','B1','B2','C1','C2'];
export function pickBooks(books:Book[],p:Progress,index:BookIndex,target?:string,day=todayISO(),unopenedOnly=false){
  const profile=wordProfile(p,day);
  const last=p.placement?.at(-1)?.level;
  const level=target??(last&&order.includes(last)?last:'A2');
  const past=new Map<string,number>();
  for(const b of books){
    const mark=p.books?.[b.id];
    if(mark?.favorite||mark?.finished)past.set(b.category,1+(past.get(b.category)??0));
  }
  const today=Number(day.replaceAll('-',''));
  const rows=books.map((b,i)=>{
    const mark=p.books?.[b.id],sample=index[b.id],fit=coverage(profile,sample,b);
    const gap=Math.abs(order.indexOf(level)-order.indexOf(b.level));
    const familiar=fit?.percent??0;
    const revisit=fit?.revise??0;
    const affinity=Math.min(2,past.get(b.category)??0);
    const score=(mark?.finished?-48:0)-gap*9+affinity*4+(mark?.at?8:0)+(mark?.favorite?3:0)+
      Math.min(3,revisit)*3+Math.min(8,familiar/5)+(b.original?2:0)+(!b.pdf?2:0)+(b.pages<20?2:0)+
      ((Math.imul(i+3,16807)+today*13)%83)/35;
    return {book:b,score,fit,reason:mark?.at&&!mark.finished?'อ่านต่อจากหน้า '+mark.page:
      revisit?'พบคำถึงคิวทวน '+revisit+' คำ':affinity?'คล้ายเล่มที่คุณชอบหรืออ่านจบ':
      gap===0?'ตรงกับระดับ '+level:b.pages<=20?'อ่านจบได้ในรอบสั้น':'ขยับระดับการอ่าน'};
  }).sort((a,b)=>b.score-a.score);
  const selected:typeof rows=[];
  // Give the learner a variety of formats. Do not let a large genre crowd out the rest.
  for(const kind of ['short','illustrated','reference','other','other','other'] as const){
    const row=rows.find(({book:b})=>(!unopenedOnly||(!p.books?.[b.id]?.finished&&!p.books?.[b.id]?.page))&&!selected.some(x=>x.book.category===b.category||x.book.id===b.id)&&
      (kind==='short'?!b.pdf:kind==='illustrated'?b.pdf?.document==='picture':kind==='reference'?!!b.pdf&&b.pdf.document!=='picture'&&b.pages<100:true));
    if(row)selected.push(row);
  }
  return selected;
}
export function readingWords(p:Progress,b:Book,sample:WordSample|undefined,gloss:Gloss[],detail?:Pick<Edition,'pages'|'senses'|'usages'>){
  const profile=wordProfile(p);
  const items:(WordExample&{seen:boolean;due:boolean})[]=[];
  const keep=(w:WordExample)=>{
    const k=wordKey(w.word);
    if(!w.meaning||items.some(x=>wordKey(x.word)===k))return;
    const match=matchingSense(profile.senses.get(k),b.id,w.page!,w.meaning,w.book?w.wordAt:undefined);
    items.push({...w,seen:!!match,due:match?dueHighlight(match):!profile.senses.has(k)&&profile.due.has(k)});
  };
  if(b.pdf)keep({book:b.id,page:b.pdf.start??1,word:b.pdf.term,meaning:b.pdf.meaning,sentence:b.hook});
  if(sample){
    for(const [word,page]of Object.entries(sample.words)){
      if(!/^[a-zé]{3,20}$/.test(word))continue;
      const text=detail?.pages[page-1];
      const offset=text&&Array.from(text.matchAll(inkTokens)).find(m=>wordKey(m[0])===word)?.index;
      const usage=typeof offset==='number'?detail?.usages?.[page]?.[offset]:undefined;
      const definition=lookupGloss(word,[usage,detail?.senses?.[page],...gloss]);
      if(!definition||definition.length>174||!/[a-z]{2}/i.test(definition))continue;
      // Public PDFs only provide word/page pairs. Never invent a quote from their text.
      const sentence=text&&typeof offset==='number'?sentenceAt(text,offset):'I found the word “'+word+'” on page '+page+'.';
      keep({book:b.id,page,word,meaning:definition,sentence});
      if(items.length>=24)break;
    }
  }
  return items.sort((x,y)=>Number(y.due)-Number(x.due)||Number(x.seen)-Number(y.seen)||
    Number(profile.known.has(wordKey(x.word)))-Number(profile.known.has(wordKey(y.word)))).slice(0,5);
}
