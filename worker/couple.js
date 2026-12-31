// Private pairs. The caller's UID is established by the same Firebase verifier as loans.
// All shared data is separate from study sync, attendance and the friends leaderboard.
import {pairDay,mission,journeyStops,partnerPoses,parcels,sharedRugs,stickers,
  wordOption,optionsFor,other,dialogueSeat,finished,freshPair,CLIP_MAX} from '../src/coupleModel.ts';

const TTL=15*60000;
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const invite=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>alphabet[n%32]).join('');
const pin=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%10000).padStart(4,'0');
const match=(v,regex)=>typeof v==='string'&&regex.test(v);
const person=({nickname,avatar})=>match(nickname,/^[\p{L}\p{M}0-9][\p{L}\p{M}0-9 ._-]{0,19}$/u)
  &&nickname===nickname.trim()&&['pig','shiba','husky'].includes(avatar);
const allowed=(v,keys)=>Object.keys(v).every(k=>keys.includes(k));
const has=(a,v)=>typeof v==='string'&&a.includes(v);
const choice=x=>Number.isInteger(x)&&x>=0&&x<=2;
const validDate=(v,day)=>v===''||match(v,/^20\d\d-\d\d-\d\d$/)&&Number.isFinite(Date.parse(v))
  &&new Date(v).toISOString().slice(0,10)===v&&v>=day;
const profile=row=>({nickname:row.nickname,avatar:row.avatar});
const nowDay=(d,now)=>{
  const day=pairDay(now);
  if(d.today!==day){
    Object.assign(d,{today:day,turn:0,answers:[[],[]],sent:[0,0],given:[false,false]});
  }
  d.voices=d.voices.filter(c=>c.until>now);
  return d;
};
function exposed(r,now){
  if(!r)return;
  const a={id:r.id,me:r.me,active:!!r.active,expires:r.expires,rev:r.rev,people:r.people};
  if(!r.active){
    if(r.me===0&&!r.two)a.code=r.code;
    if(r.me===1)a.pin=r.pin;
    return a;
  }
  const data=nowDay(JSON.parse(r.state),now);
  // Withhold the other person's selections. Reveal only the final team score.
  const theirs=other(r.me);
  data.answers[theirs]=data.answers[theirs].map((v,i)=>data.answers.every(a=>a.length===2)
    ?Number(v===mission(data.today).questions[i].key):-1);
  a.data=data;
  return a;
}
async function read(db,uid,now){
  // One consistent snapshot includes both seats. A third person never sees even a nickname.
  const row=await db.prepare(
    'SELECT r.*,m.seat AS me, a.nickname,a.avatar,b.nickname AS bn,b.avatar AS ba,b.pin AS pin '+
    'FROM couple_members m JOIN couple_rooms r ON r.id=m.room '+
    'JOIN couple_members a ON a.room=m.room AND a.seat=0 '+
    'LEFT JOIN couple_members b ON b.room=m.room AND b.seat=1 '+
    'WHERE m.uid=? AND (r.active=1 OR r.expires>?)'
  ).bind(uid,now).first();
  if(!row)return;
  row.two=!!row.bn;
  row.people=[profile(row)];
  if(row.two)row.people.push({nickname:row.bn,avatar:row.ba});
  return row;
}
function apply(state,b,me,now){
  const day=pairDay(now);
  if(b.day!==day)return 'day';
  const keys=(...k)=>allowed(b,['action','id','rev','day',...k]);
  switch(b.action){
    case 'plan':{
      if(!keys('trip','goal')||![1,2,3,4,5,6,7].includes(b.goal)||!validDate(b.trip,day))return 'plan';
      if(state.proposal&&state.proposal.by!==me)return 'pending';
      state.proposal={trip:b.trip,goal:b.goal,by:me};
      break;
    }
    case 'decide':{
      if(!keys('yes')||typeof b.yes!=='boolean'||!state.proposal)return 'plan';
      if(b.yes){
        if(state.proposal.by===me||!validDate(state.proposal.trip,day))return 'plan';
        state.trip=state.proposal.trip;state.goal=state.proposal.goal;
      }
      delete state.proposal;break;
    }
    case 'decorate':{
      if(!keys('piece','value'))return 'request';
      const {piece,value}=b;
      if(piece==='room'&&journeyStops.some(s=>s.id===value&&s.need<=state.count))state.room=value;
      else if(piece==='rug'&&has(sharedRugs,value))state.rug=value;
      else if(piece==='item'&&(value==='empty'||has(state.owned,value)))state.item=value;
      else if(piece==='pose'&&has(partnerPoses,value))state.poses[me]=value;
      else return 'locked';
      break;
    }
    case 'quiz':{
      const answers=state.answers[me];
      if(!keys('number','answer')||b.number!==answers.length||!choice(b.answer)||answers.length>=2)return 'turn';
      answers.push(b.answer);break;
    }
    case 'card':{
      if(!keys('type','value','consent'))return 'request';
      if(state.sent[me]>=6)return 'limit';
      const {type,value}=b;
      if(type==='gift'){
        if(state.given[me]||!has(parcels,value))return 'gift';
        state.given[me]=true;
        if(!state.owned.includes(value))state.owned.push(value);
      }else if(type==='cheer'){
        if(!Number.isInteger(value)||value<0||value>=stickers.length)return 'request';
      }else if(type==='word'){
        if(!wordOption(value))return 'word';
        if(state.cards.some(c=>c.day===day&&c.type==='word'&&c.from===me&&!c.solved))return 'pending';
      }else if(type==='note'){
        if(b.consent!==true||!match(value,/^[^\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]{1,180}$/u)||!value.trim())return 'consent';
      }else return 'request';
      state.cards.unshift({id:crypto.randomUUID(),from:me,day,type,value:String(value)});
      state.cards=state.cards.slice(0,20);state.sent[me]++;
      break;
    }
    case 'solve':{
      const card=state.cards.find(c=>c.id===b.card);
      if(!keys('card','answer')||!card||card.from===me||card.type!=='word'||card.solved||!choice(b.answer))return 'word';
      if(optionsFor(wordOption(card.value),card.id)[b.answer].code!==card.value)return 'retry';
      card.solved=true;break;
    }
    case 'revoke':{
      if(!keys('card')||!state.cards.some(c=>c.id===b.card&&c.from===me))return 'request';
      state.cards=state.cards.filter(c=>c.id!==b.card);
      break;
    }
    case 'speak':{
      if(!keys('turn','pcm','consent')||b.turn!==state.turn||state.turn>=12||dialogueSeat(state.turn)!==me)return 'turn';
      if(b.pcm!==undefined){
        if(b.consent!==true||typeof b.pcm!=='string'||b.pcm.length>CLIP_MAX*4/3)return 'consent';
        let bytes;
        try{if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(b.pcm);
          else{
            const raw=atob(b.pcm);bytes=new Uint8Array(raw.length);
            for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
          }}
        catch{return 'audio'}
        if(bytes.length<3200||bytes.length>CLIP_MAX||bytes.length%2!==0)return 'audio';
        const clip={id:crypto.randomUUID(),from:me,day,turn:b.turn,until:now+86400000};
        state.voices.unshift(clip);
        state.turn++;
        return {clip,bytes};
      }
      state.turn++;break;
    }
    case 'withdraw':{
      if(!keys('clip')||!state.voices.some(c=>c.id===b.clip&&c.from===me))return 'request';
      state.voices=state.voices.filter(c=>c.id!==b.clip);return {remove:b.clip};
    }
    default:return 'action';
  }
}

const uidIsMember='EXISTS(SELECT 1 FROM couple_members WHERE room=couple_rooms.id AND uid=?)';
const base64=bytes=>{
  if(bytes.toBase64)return bytes.toBase64();
  let raw='';
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(raw);
};

// Every transition is checked by the database. No caller can supply a seat, time,
// grade, owner, partner ID, unlocked room, streak or raw state to merge.
export async function couple(db,uid,b,now=Date.now()){
  const day=pairDay(now);
  const fail=error=>({day,now,error});
  if(!uid)return fail('signin');
  if(!b||typeof b!=='object'||Array.isArray(b)||typeof b.action!=='string')return fail('action');
  const q=(sql,...args)=>db.prepare(sql).bind(...args);
  const latest=async error=>({now,day,pair:exposed(await read(db,uid,now),now),...(error?{error}:{})});
  const expired=()=>q('DELETE FROM couple_rooms WHERE active=0 AND expires<=?',now);
  const oldClips=()=>q('DELETE FROM couple_audio WHERE expires<=?',now);
  if(b.action==='read'){
    if(!allowed(b,['action']))return fail('request');
    const r=await read(db,uid,now);
    if(r?.active&&JSON.parse(r.state).voices.some(c=>c.until<=now)){
      // Refreshing must not rewrite a stale copy of the shared JSON.
      const pruned=nowDay(JSON.parse(r.state),now);
      await db.batch([oldClips(),q('UPDATE couple_rooms SET state=?,rev=rev+1 WHERE id=? AND rev=? AND '+uidIsMember,JSON.stringify(pruned),r.id,r.rev,uid)]);
      return latest();
    }
    return {now,day,pair:exposed(r,now)};
  }
  if(b.action==='create'||b.action==='join'){
    const first=b.action==='create';
    if(!person(b)||!allowed(b,first?['action','nickname','avatar']:['action','nickname','avatar','code']))return fail('nickname');
    if(first){
      const id=crypto.randomUUID();
      await db.batch([expired(),oldClips(),
        q('INSERT INTO couple_rooms(id,code,expires,state) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM couple_members WHERE uid=?)',id,invite(),now+TTL,JSON.stringify(freshPair(day)),uid),
        q('INSERT INTO couple_members(uid,room,seat,nickname,avatar) SELECT ?,id,0,?,? FROM couple_rooms WHERE id=?',uid,b.nickname,b.avatar,id),
      ]);
      return latest();
    }
    if(!match(b.code,/^[A-HJ-NP-Z2-9]{10}$/))return fail('code');
    const rows=await db.batch([expired(),oldClips(),
      q('INSERT OR IGNORE INTO couple_members(uid,room,seat,nickname,avatar,pin) SELECT ?,id,1,?,?,? FROM couple_rooms WHERE active=0 AND code=? AND expires>? RETURNING room',uid,b.nickname,b.avatar,pin(),b.code,now)
    ]);
    return latest(rows.at(-1).results.length?undefined:'code');
  }
  if(b.action==='erase-me'){
    if(!allowed(b,['action']))return fail('request');
    await db.batch([q('DELETE FROM couple_rooms WHERE '+uidIsMember,uid)]);
    return {now,day};
  }
  if(!match(b.id,/^[a-f0-9-]{36}$/))return fail('request');
  if(b.action==='leave'||b.action==='cancel'){
    if(!allowed(b,['action','id']))return fail('request');
    const rows=await db.batch([q('DELETE FROM couple_rooms WHERE id=? AND active=? AND '+uidIsMember+' RETURNING id',b.id,Number(b.action==='leave'),uid)]);
    return latest(rows[0].results.length?undefined:'changed');
  }
  if(b.action==='accept'){
    if(!match(b.pin,/^\d{4}$/)||!allowed(b,['action','id','pin']))return fail('pin');
    const rows=await db.batch([
      q('UPDATE couple_rooms SET active=1,expires=0,code=NULL,rev=rev+1 WHERE id=? AND active=0 AND expires>? '+
        'AND EXISTS(SELECT 1 FROM couple_members WHERE room=couple_rooms.id AND seat=0 AND uid=?) '+
        'AND EXISTS(SELECT 1 FROM couple_members WHERE room=couple_rooms.id AND seat=1 AND pin=?) RETURNING id',b.id,now,uid,b.pin),
      q('UPDATE couple_members SET pin=NULL WHERE room=? AND seat=1 AND pin IS NOT NULL AND EXISTS(SELECT 1 FROM couple_rooms WHERE id=? AND active=1)',b.id,b.id)
    ]);
    return latest(rows[0].results.length?undefined:'pin');
  }
  if(b.action==='listen'){
    if(!allowed(b,['action','id','clip'])||!match(b.clip,/^[a-f0-9-]{36}$/))return fail('audio');
    const rec=await q('SELECT a.pcm FROM couple_audio a JOIN couple_members m ON m.room=a.room WHERE m.uid=? AND a.id=? AND a.room=? AND a.expires>?',uid,b.clip,b.id,now).first();
    if(!rec){await db.batch([oldClips()]);return fail('gone')}
    return {now,day,audio:base64(new Uint8Array(rec.pcm))};
  }
  const row=await read(db,uid,now);
  if(!row?.active||row.id!==b.id||row.rev!==b.rev)return latest('changed');
  const before=JSON.parse(row.state);
  const clean=before.voices.some(c=>c.until<=now);
  const data=nowDay(before,now);
  const result=apply(data,b,row.me,now);
  if(typeof result==='string')return {now,day,pair:exposed(row,now),error:result};
  if(finished(data)&&!data.days.includes(day)){
    data.count++;data.days=[...data.days,day].slice(-35);
  }
  const state=JSON.stringify(data);
  const statements=[
    q('UPDATE couple_rooms SET state=?,rev=rev+1 WHERE id=? AND active=1 AND rev=? AND '+uidIsMember+' RETURNING rev',state,row.id,row.rev,uid)
  ];
  // Attach a clip only if this exact transition (including its fresh random ID)
  // won the race. The update and blob write succeed or roll back together.
  if(result?.clip){
    const {clip,bytes}=result;
    statements.push(oldClips(),q('INSERT INTO couple_audio(id,room,seat,expires,pcm) SELECT ?,id,?,?,? FROM couple_rooms WHERE id=? AND state=?',clip.id,row.me,clip.until,bytes,row.id,state));
  }else if(result?.remove){
    statements.push(q('DELETE FROM couple_audio WHERE id=? AND seat=? AND room=? AND EXISTS(SELECT 1 FROM couple_rooms WHERE id=? AND state=?)',result.remove,row.me,row.id,row.id,state));
  }
  if(clean&&!result?.clip)statements.push(oldClips());
  const rows=await db.batch(statements);
  return latest(rows[0].results.length?undefined:'changed');
}
