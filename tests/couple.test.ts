import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,statSync} from 'node:fs';
import {couple} from '../worker/couple.js';
import worker from '../worker/index.js';
import {pairWords,wordOption,optionsFor,pairDay,mission,finished,quizScore,other,dialogueSeat,thisWeek,daysToTrip,audioLine,CLIP_MAX} from '../src/coupleModel';
import talks from '../content/couple-talk.json';

const sql=new DatabaseSync(':memory:');
sql.exec('PRAGMA foreign_keys=ON');
const ddl=readFileSync('worker/couple.sql','utf8');
sql.exec(ddl);sql.exec(ddl);
const db={
  prepare(text:string){
    const stmt=sql.prepare(text);
    return {bind:(...args:(number|string|Uint8Array)[])=>Object.assign(()=>({results:stmt.all(...args)}),{first:()=>stmt.get(...args)})};
  },
  batch(items:(()=>unknown)[]){
    sql.exec('BEGIN');
    try{const r=items.map(i=>i());sql.exec('COMMIT');return r}
    catch(e){sql.exec('ROLLBACK');throw e}
  }
};
const initial=Date.UTC(2026,11,27,16,50);
let now=initial;
const people=['fixture-reader-one','fixture-reader-two','fixture-uninvited'];
const call=(seat:number,b:any={action:'read'})=>couple(db,people[seat],b,now);
const create=(seat=0)=>call(seat,{action:'create',nickname:'Bear',avatar:'pig'});
const join=(code:string,seat=1)=>call(seat,{action:'join',code,nickname:'ต้นสน',avatar:'husky'});
const n=(table:string)=>sql.prepare('SELECT count(*) n FROM couple_'+table).get()!.n;
assert.equal(pairDay(initial),'2026-12-27');
assert.equal(thisWeek('2026-12-28',['2026-12-27','2026-12-28','2026-12-29']),1);
assert.equal(daysToTrip('2026-12-31','2027-01-02'),2);
assert.equal(daysToTrip('2026-12-31',''),null);
assert.equal((await call(0)).pair,undefined);
assert.equal((await call(0,null)).error,'action');
assert.equal((await call(0,{action:'create',nickname:'unsafe@example.com',avatar:'shiba'})).error,'nickname');
assert.equal((await call(0,{action:'create',nickname:'B',avatar:'pig',uid:'other'})).error,'nickname');
const pending=(await create()).pair!;
assert.equal((await create()).pair!.id,pending.id);
assert.equal(n('rooms'),1);
assert.equal((await join(pending.code!,0)).error,'code');
const guest=(await join(pending.code!)).pair!;
assert.equal(guest.me,1);
assert.match(guest.pin!,/^\d{4}$/);
assert.ok(!guest.code&&!guest.data);
assert.equal((await call(0)).pair!.pin,undefined);
assert.equal((await join(pending.code!,2)).error,'code');
const accept={action:'accept',id:pending.id,pin:guest.pin};
assert.equal((await call(1,accept)).error,'pin');
assert.equal((await call(0,{...accept,pin:guest.pin==='9999'?'0000':'9999'})).error,'pin');
assert.equal((await call(2,accept)).pair,undefined);
now+=900000;
assert.equal((await call(0,accept)).error,'pin');
assert.equal((await join(pending.code!)).error,'code');
assert.equal(n('members'),0);
let a=(await create()).pair!;
await join(a.code!);
await call(1,{action:'cancel',id:a.id});
assert.equal(n('rooms'),0);
a=(await create()).pair!;
const contenders=await Promise.all([join(a.code!),join(a.code!,2)]);
assert.equal(contenders.filter(x=>x.pair).length,1);
const b=contenders[0].pair!;
const {id}=b;
assert.equal((await call(0,{action:'accept',id,pin:b.pin})).pair!.active,true);
assert.equal((await call(1,{action:'cancel',id})).error,'changed');
assert.equal((await call(2,{action:'leave',id})).error,'changed');
assert.equal((await join(a.code!,2)).error,'code');
assert.equal(n('members'),2);
const state=async (seat=0)=>(await call(seat)).pair!;
const data=async (seat=0)=>(await state(seat)).data!;
const act=async (seat:number,fields:any)=>call(seat,{rev:(await state(seat)).rev,day:pairDay(now),id,...fields});
assert.ok(!(await state()).code&&!(await state(1)).pin);
for(const u of people)assert.ok(!JSON.stringify(await state()).includes(u));
assert.equal((await act(0,{action:'plan',goal:3,trip:'2027-02-29'})).error,'plan');
assert.equal((await act(0,{action:'plan',goal:3,trip:'2026-10-27'})).error,'plan');
await act(0,{action:'plan',goal:4,trip:'2027-05-30'});
assert.equal((await act(0,{action:'decide',yes:true})).error,'plan');
assert.equal((await data()).trip,'');
await act(1,{action:'decide',yes:true});
assert.equal((await data()).trip,'2027-05-30');
assert.equal((await data()).goal,4);
const testcard={action:'card',type:'note',value:'Please try again.'};
assert.equal((await act(0,testcard)).error,'consent');
await act(0,{...testcard,consent:true});
const card=(await data()).cards[0].id;
assert.equal((await act(1,{action:'revoke',card})).error,'request');
await act(0,{action:'revoke',card});
assert.equal((await data()).cards.length,0);
assert.equal((await act(0,{action:'card',type:'word',value:'constructor'})).error,'word');
const word=pairWords[9];
await act(0,{action:'card',type:'word',value:word.code});
assert.equal((await act(0,{action:'card',type:'word',value:word.code})).error,'pending');
const idWord=(await data()).cards[0].id;
const correct=optionsFor(word,idWord).indexOf(word);
const solve={action:'solve',card:idWord,answer:correct};
assert.equal((await act(0,solve)).error,'word');
assert.equal((await act(1,{...solve,answer:(correct+1)%3})).error,'retry');
await act(1,solve);
assert.equal((await data()).cards[0].solved,true);
const gift={action:'card',type:'gift',value:'tea'};
assert.equal((await act(1,{action:'decorate',piece:'item',value:'tea'})).error,'locked');
await act(0,gift);
assert.equal((await act(0,gift)).error,'gift');
await act(1,{action:'decorate',piece:'item',value:'tea'});
assert.equal((await data()).item,'tea');
assert.equal((await act(1,{action:'decorate',piece:'room',value:'study'})).error,'locked');
const rev=(await state()).rev;
const race=await Promise.all([0,1].map(i=>call(i,{action:'card',id,day:pairDay(now),rev,type:'cheer',value:0})));
assert.equal(race.filter(r=>!r.error).length,1);
assert.equal((await data()).cards.length,3);
for(let i=0;i<6;i++)await act(1,{action:'card',type:'cheer',value:i});
assert.equal((await act(1,{action:'card',type:'cheer',value:1})).error,'limit');
assert.equal((await act(0,{action:'speak',turn:0,day:'2026-12-27'})).error,'day');
assert.equal((await act(1,{action:'speak',turn:0})).error,'turn');
const pcm=Buffer.alloc(CLIP_MAX,85).toString('base64');
assert.equal((await act(0,{action:'speak',turn:0,pcm})).error,'consent');
assert.equal((await act(0,{action:'speak',turn:0,pcm:'ABC=',consent:true})).error,'audio');
assert.equal((await act(0,{action:'speak',turn:0,pcm:pcm+'AAAA',consent:true})).error,'consent');
const send=(turn:number)=>act(dialogueSeat(turn),{action:'speak',turn,pcm,consent:true});
await send(0);
const clip=(await data()).voices[0].id;
assert.equal(n('audio'),1);
const listen={action:'listen',id,clip};
assert.equal((await call(2,listen)).audio,undefined);
assert.equal((await call(1,listen)).audio,pcm);
assert.equal((await act(1,{action:'withdraw',clip})).error,'request');
await act(0,{action:'withdraw',clip});
assert.equal((await call(1,listen)).error,'gone');
assert.equal(n('audio'),0);
await send(1);
const expiring=(await data()).voices[0];
for(let turn=2;turn<12;turn++)assert.equal((await act(dialogueSeat(turn),{action:'speak',turn})).error,undefined);
assert.equal((await data()).count,0);
const talk=mission(pairDay(now));
for(const i of [0,1]){
  for(const [number,q] of talk.questions.entries()){
    assert.equal((await act(i,{action:'quiz',number,answer:(q.key+i)%3})).error,undefined);
    if(number===0||!i)assert.deepEqual((await data(1-i)).answers[i],Array(number+1).fill(-1));
  }
}
assert.equal(quizScore(pairDay(now),(await data()).answers[0]),2);
assert.deepEqual((await data()).answers[1],[0,0]);
assert.deepEqual((await data(1)).answers[0],[1,1]);
assert.equal(finished(await data()),true);
assert.equal((await data()).count,1);
await act(0,{action:'decorate',piece:'room',value:'study'});
assert.equal((await data()).room,'study');
assert.equal((await data()).count,1);
now+=86400000;
assert.equal((await call(0,{...listen,clip:expiring.id})).error,'gone');
assert.equal(n('audio'),0);
assert.deepEqual((await data()).answers,[[],[]]);
assert.equal((await data()).turn,0);
assert.equal((await data()).count,1);
await send(0);
assert.equal(n('audio'),1);
await call(1,{action:'leave',id});
for(const t of ['rooms','members','audio'])assert.equal(n(t),0);
const fresh=(await create()).pair!;
assert.notEqual(fresh.id,id);
assert.equal((await call(0,{action:'leave',id})).error,'changed');
await call(0,{action:'erase-me'});
assert.equal(n('rooms'),0);
sql.close();
assert.equal(talks.length,21);
assert.equal(new Set(talks.map(t=>t.id)).size,21);
for(const talk of talks){
  assert.equal(talk.lines.length,6);
  assert.equal(talk.questions.length,2);
  talk.lines.forEach((line,i)=>{assert.ok(line);assert.ok(statSync('public/'+audioLine(talk.id,i)).size>650)});
  for(const q of talk.questions){assert.ok(q.options[q.key]);assert.equal(new Set(q.options).size,3)}
}
assert.equal(new Set(pairWords.map(x=>x.code)).size,pairWords.length);
for(const item of pairWords){
  assert.equal(wordOption(item.code),item);
  assert.ok(item.cue>=0,item.code);
  assert.equal(new Set(optionsFor(item,'abc').map(v=>v.meaning)).size,3);
}
const origin='https://kawinthorn11-collab.github.io';
const api=(from:string)=>worker.fetch(new Request('https://proxy.test/couple',{
  method:'POST',headers:{Origin:from,'content-type':'application/json'},body:JSON.stringify({action:'read'})
}),{APP_ORIGINS:origin,FIREBASE_PROJECT_ID:'demo'});
assert.equal((await api('https://elsewhere.example')).status,403);
const guestCheck=await api(origin);
assert.equal(guestCheck.status,401);
assert.match(guestCheck.headers.get('Cache-Control')!,/no-store/);
console.log('Pair rooms passed: expiring handshake, membership, consent, concurrent turns, audio, two-way goals, quiz, gifts, deletion, 21 dialogues, '+pairWords.length+' word cards');

const {toWord}=await import('../src/PairMail');
const {cardAudio,cardDefinition,cardWord}=await import('../src/wordAudio');
const {encodeSamples,asWav}=await import('../src/coupleAudio');
for(const term of pairWords){
  const w=toWord(term);
  assert.equal(w.word,term.word,term.code);
  assert.equal(w.meaning,term.meaning,term.code);
  for(const path of [cardAudio(w),cardDefinition(w),cardWord(w)]){
    assert.ok(path&&statSync('public/'+path).size>400,term.code);
  }
}
assert.throws(()=>encodeSamples(new Float32Array(1200)));
assert.throws(()=>asWav(pcm+'AAAA'));
const wave=asWav(encodeSamples(Float32Array.from({length:CLIP_MAX},(_,i)=>i%2?1:-1)));
assert.equal(wave.size,CLIP_MAX+44);
const wavHeader=new DataView(await wave.arrayBuffer());
assert.equal(wavHeader.getUint32(24,true),16000);
assert.equal(wavHeader.getInt16(44,true),-32768);
assert.equal(wavHeader.getInt16(46,true),32767);
