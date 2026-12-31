import {HAS_SERVER,TUTOR_API} from './audio';
import {STUDY_ROUND} from './freshStart';
import {idToken} from './membership';
import {sameLink,type NotionLink} from './notion';
import {weekPrompt,readAdvice,type WeekFacts} from './notionWeek';
import {validDeck,type Deck} from './notionDeck';

const proxy=import.meta.env.VITE_NOTION_PROXY?.replace(/\/$/,'');
export async function askWeek(facts:WeekFacts,signal:AbortSignal){
  if(!navigator.onLine||!TUTOR_API)return null;
  const token=HAS_SERVER?null:await idToken();
  if(!token&&!HAS_SERVER)return null;
  const message=weekPrompt(facts);
  if(message.length>2000)return null;
  const response=await fetch(TUTOR_API,{
    method:'POST',signal,cache:'no-store',credentials:'omit',
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:JSON.stringify({task:'weekly',mode:'weekly-plan',messages:[{role:'user',content:message}]}),
  });
  if(!response.ok)return null;
  return readAdvice(await response.text());
}

export async function publishDeck(deck:Deck,expected:NotionLink,controller:AbortController){
  if(!validDeck(deck)||!expected.db||!proxy||!sameLink(expected))throw Error('ตรวจสมุดปลายทางอีกครั้ง');
  const data=JSON.stringify({token:expected.t,db:expected.db,deck,round:STUDY_ROUND});
  const run=async()=>{
    if(!sameLink(expected)||controller.signal.aborted)throw Error('สมุดที่เชื่อมเปลี่ยนแล้ว');
    const response=await fetch(proxy+'/notion/journey',{
      method:'POST',signal:controller.signal,cache:'no-store',credentials:'omit',
      headers:{'Content-Type':'application/json'},body:data,
    });
    if(!sameLink(expected))throw Error('สมุดที่เชื่อมเปลี่ยนแล้ว');
    if(response.status===429)throw Error('Notion รับคำขอหลายครั้ง ลองใหม่ในอีกสักครู่');
    if(response.status===401||response.status===403)throw Error('โปรดตรวจสิทธิ์การเชื่อม Notion อีกครั้ง');
    if(!response.ok)throw Error('บันทึกรายงานไม่ได้ ตรวจรูปแบบสมุดและการเชื่อมต่ออีกครั้ง');
    const result=await response.json();
    if(typeof result.page!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(result.page))throw Error('ไม่พบหน้าที่บันทึก');
    return {page:result.page as string,existing:result.existing===true};
  };
  return navigator.locks?.request?navigator.locks.request('early-bird-learning-log',{signal:controller.signal},run):run();
}
