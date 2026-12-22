// Generate the public source list or a self-contained, personal study folder.
//   node scripts/classroom.mjs --csv
//   node scripts/classroom.mjs --offline
// The offline option uses previously obtained publisher files in reports, never YouTube streams.
// The optional --fetch-voa flag retrieves only missing official MP4 editions from VOA.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../',import.meta.url));
const json = file => JSON.parse(readFileSync(resolve(root, file), 'utf8'));
const folder = resolve(root, 'reports/Early-Bird-Classroom');
const base = 'https://kawinthorn11-collab.github.io/early-bird/';
const notes = json('content/b2/fieldwork.json');
const minute = json('content/b2/minute.json');
const tracks = { grammar:'แกรมมาร์', talk:'พูดคุย', toeic:'TOEIC', ielts:'IELTS', vocab:'คำศัพท์', sound:'ออกเสียงแบบอเมริกัน', slang:'ภาษาวัยรุ่นอเมริกัน' };
const files = section => readdirSync(resolve(root,'content/b2',section)).filter(f=>f.endsWith('.json')).map(f=>json('content/b2/'+section+'/'+f));
const mocks = files('mocks');
const episodes = files('episodes');
const course = episodes.sort((a,b)=>a.week-b.week || a.id.localeCompare(b.id)).map((ep,index)=>{
  const {id,level,week,title_th:title,title_en:english,track}=ep;
  const n = index+1;
  const day = n + mocks.filter(m=>m.week<week).length;
  const note = notes[id];
  if(minute[id]?.chunks.join(' ')!==note.line) throw Error('Check minute task for '+id);
  return { n, id, day, week, level, track:tracks[track], title, english, ...note, minute:minute[id],
    count:ep.quiz.length,talk:ep.rehearsals.length>0,
    lesson:base+'#/ep/'+id, watch:'https://www.youtube.com/watch?v='+note.video.id };
});
const fields = ['ด่าน','รหัส','สัปดาห์','วันเรียน','ระดับ','หมวด','ชื่อบทเรียน','หัวข้อภาษาอังกฤษ','เปิดด่านใน Early Bird','โจทย์ก่อนฟัง','ชื่อคลิป','ช่อง YouTube','ความยาววินาที','เปิดใน YouTube','หน้าบทเรียนของ VOA','ไฟล์ MP4 จาก VOA','เวลาไฟล์ VOA เป็นวินาที','ขนาดไฟล์เป็นไบต์'];
const quote = value => {
  const s = String(value ?? '');
  return '"' + (/^[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"','""') + '"';
};
const rows = course.map(c=>[c.n,c.id,c.week,c.day,c.level,c.track,c.title,c.english,c.lesson,c.cue,c.video.title,c.video.channel,c.video.seconds,c.watch,c.video.file?.page,c.video.file?.url,c.video.file?.seconds,c.video.file?.bytes]);
const csv = '\uFEFF'+[fields,...rows].map(r=>r.map(quote).join(',')).join('\n')+'\n';
if (process.argv.includes('--csv')) writeFileSync(resolve(root,'public/course-videos.csv'), csv);
if (process.argv.includes('--offline')) {
  for (const dir of ['VOA','voices','meanings','minute','sheets','assets','examples']) mkdirSync(resolve(folder,dir), {recursive:true});
  const copy = (source,name) => copyFileSync(resolve(root,source),resolve(folder,name));
  for (const book of ['fieldbook','all','first-shift']) copy('public/sheets/'+book+'.pdf','sheets/'+book+'.pdf');
  copy('public/denali/pete-punch.webp','assets/denali.webp');
  for (const [font,weight] of [['prompt',600],['sarabun',400]]) {
    const src = 'node_modules/@fontsource/'+font+'/';
    copy(src+'LICENSE','assets/'+font+'-LICENSE.txt');
    for (const lang of ['thai','latin']) copy(src+'files/'+font+'-'+lang+'-'+weight+'-normal.woff2','assets/'+font+'-'+lang+'.woff2');
  }
  const verify = (data,file) => data.length===file.bytes && createHash('sha256').update(data).digest('hex')===file.sha256;
  for (const [index,lesson] of course.entries()) {
    const {id,video} = lesson;
    const examples=episodes[index].quiz.flatMap((q,i)=>q.hear ? ['examples/'+id+'-'+(i+1)] : []);
    const parts=[['voices/'+id,'course/'+id],['meanings/'+id,'meanings/'+id],
      ...examples.map(key=>[key,key]),
      ...['prompt','reply'].map(k=>['minute/'+id+'-'+k,'minute/'+id+'-'+k])];
    for (const [dest,source] of parts) {
      const mp3 = resolve(folder,dest+'.mp3');
      const src = resolve(root,'public/denali',source+'.webm');
      if (existsSync(mp3) && statSync(mp3).size > 1000 && statSync(mp3).mtimeMs >= statSync(src).mtimeMs) continue;
      const result = spawnSync('ffmpeg',['-v','error','-y','-i',src,'-vn','-ar','24000','-ac','1','-b:a','80k',mp3],{stdio:'inherit'});
      if (result.status!==0) throw Error('Install ffmpeg to prepare local audio for '+id);
    }
    copy('public/sheets/'+id+'.pdf','sheets/'+id+'.pdf');
    if(!video.file) continue;
    if(!/^[\w-]{11}$/.test(video.id)) throw Error('Bad video ID');
    const local=resolve(folder,'VOA',video.id+'.mp4');
    const file=video.file;
    if (!existsSync(local) && process.argv.includes('--fetch-voa')) {
      if(new URL(file.url).origin!=='https://voa-video-ns.akamaized.net') throw Error('Unknown source');
      const reply=await fetch(file.url,{signal:AbortSignal.timeout(180000)});
      if(!reply.ok) throw Error('VOA request failed for '+id);
      const bytes=Buffer.from(await reply.arrayBuffer());
      if(!verify(bytes,file)) throw Error('Check publisher edition '+id);
      writeFileSync(local,bytes,{flag:'wx'});
    }
    if(!existsSync(local)||!verify(readFileSync(local),file))throw Error('Missing or incomplete VOA file '+local);
  }
  const {buildClassroomPlayer}=await import('./classroom-player.mjs');
  await buildClassroomPlayer(folder,episodes);
  const template=readFileSync(resolve(root,'scripts/classroom.html'),'utf8');
  // Embed the same listening routine so the folder also works on file:// without a server.
  const {transformWithEsbuild}=await import('vite');
  const shared=['listeningRounds.ts','shuffle.ts'].map(name=>readFileSync(resolve(root,'src',name),'utf8')).join('\n');
  const {code}=await transformWithEsbuild(shared,'practice.ts',{format:'iife',globalName:'practice',target:'es2020',sourcemap:false});
  const html=template.replace('/*EARLY_BIRD_ROUNDS*/',()=>code).replace('/*EARLY_BIRD_COURSE*/',()=>JSON.stringify(course).replaceAll('<','\\u003c'));
  writeFileSync(resolve(folder,'index.html'),html);
  writeFileSync(resolve(folder,'Early-Bird-Videos.csv'),csv);
  console.log('Classroom folder ready',course.filter(c=>c.video.file).length,'verified MP4s');
}
console.log(course.length,'lessons,',new Set(course.map(c=>c.video.id)).size,'YouTube lessons');
