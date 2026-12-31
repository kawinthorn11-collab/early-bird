// The same daily ceiling applies to all gateways, including fallback requests.
// Do not pass body fields to this counter. Only use a verified Firebase identity.
export const TUTOR_LIMIT=80;

export async function accountRef(uid,day){
  const bytes=new TextEncoder().encode('early-bird/tutor/'+day+'/'+uid);
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}

export async function takeQuestion(db,uid,day){
  const ref=await accountRef(uid,day);
  // One conditional write prevents two devices from spending the last slot.
  // Older daily identifiers are purged at the next day's first request.
  const [,result]=await db.batch([
    db.prepare('DELETE FROM tutor_allowance WHERE day < ?').bind(day),
    db.prepare(
      'INSERT INTO tutor_allowance(day,daily_ref,used) VALUES(?,?,1) '+
      'ON CONFLICT(day,daily_ref) DO UPDATE SET used=used+1 WHERE used<? RETURNING used'
    ).bind(day,ref,TUTOR_LIMIT),
  ]);
  return result.results[0]?.used??null;
}

export function tutorInput(body){
  try{
    const obj=JSON.parse(new TextDecoder().decode(body)),messages=obj?.messages;
    if(!Array.isArray(messages)||!messages.length||
      !messages.every(m=>m&&typeof m.content==='string'&&(m.role==='user'||m.role==='assistant'))||
      messages.at(-1).role!=='user'||!messages.at(-1).content.trim())return null;
    return {weekly:obj.task==='weekly'};
  }catch{return null}
}
