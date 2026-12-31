import {validDeck,partOf,WEB} from '../src/notionDeck.ts';

const extra=/^\/(?:journal\/os|lab(?:\/[a-zA-Z0-9-]{1,40})?|life(?:\/[a-z-]{1,40})?|skills|session|memory|cinema(?:\/[a-zA-Z0-9-]{1,48}(?:\/[1-9]\d?)?)?|pet\/[a-z-]+\/[123]|plan|path\/find|books(?:\/smart|\/journey\/exams)?)$/;
const txt=(content,url)=>({type:'text',text:{content,...(url?{link:{url}}:{})}});
const block=(type,rich_text,props={})=>({object:'block',type,[type]:{rich_text,...props}});

// A report is an immutable snapshot. Retrying an identical preview reopens
// the page, preserving any tasks the learner has checked or annotated there.
export async function reportPage(db,deck,round,activityUrl,now=Date.now()){
  if(round!==3||!validDeck(deck)||Date.parse(deck.date)>now+14*3600000)return;
  const children=[];
  for(const section of deck.sections){
    const [,en,th]=partOf(section.id);
    children.push(block('heading_2',[txt(en+' · '+th)],{color:'green'}));
    for(const row of section.items){
      const rich=[txt(row.text)];
      if(row.path){
        const url=extra.test(row.path)?WEB+row.path:activityUrl(row.path);
        if(!url)return;
        rich.push(txt('  เปิดฝึก ↗',url));
      }
      children.push(row.task?block('to_do',rich,{checked:false}):block('bulleted_list_item',rich));
    }
  }
  const date=deck.date;
  const summary='สรุปถึง '+date+' · '+deck.sections.length+' หมวด';
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({date,children})));
  const id=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
  const key=round+':journey:'+date+':'+id;
  return {key,body:{
    parent:{database_id:db},
    icon:{type:'emoji',emoji:'📚'},
    properties:{
      'บทที่เรียน':{title:[txt('Early Bird — My English Journey · '+date)]},
      'วันที่':{date:{start:date}},'เสร็จ':{checkbox:true},'รอบเรียน':{number:round},
      'รายละเอียด':{rich_text:[txt(summary)]},'เปิดแบบฝึก':{url:WEB+'/journal/os'},
      'รหัสกิจกรรม':{rich_text:[txt(key)]},
    },
    children,
  }};
}
