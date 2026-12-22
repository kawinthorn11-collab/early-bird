// Print a second, fully local page. Classic scripts and relative files work from file://.
import { build } from 'vite';
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { audioKey, ROOT } from './lib.mjs';

export async function buildClassroomPlayer(folder,episodes) {
  const get=file=>JSON.parse(readFileSync(resolve(ROOT,file),'utf8'));
  const manifest=get('public/audio/manifest.json');
  const pictures=get('content/b2/pics.json');
  const art=get('content/b2/art.json');
  const files={};
  const copy=name=>{
    const src=resolve(ROOT,'public',name);
    const out=resolve(folder,name);
    if(existsSync(out) && statSync(out).size===statSync(src).size && statSync(out).mtimeMs>=statSync(src).mtimeMs)return;
    mkdirSync(dirname(out),{recursive:true});
    copyFileSync(src,out);
  };
  let lines=0;
  const voice=(speaker,text)=>{
    const key=audioKey(speaker,text);
    const file=manifest[key];
    if(!file)throw Error('Missing recorded line '+key);
    if(!files[key])copy('audio/'+file);
    files[key]=file;
    lines++;
  };
  for(const {id,scenes,rehearsals} of episodes){
    for(const [i,r] of rehearsals.entries()) {
      for(const label of ['focus','meaning']) copy('denali/usage/'+id+'-'+(i+1)+'-'+label+'.mp3');
      const parts=r.lines ? [1,2,3,4,'extra','answer'] : ['extra','answer'];
      for(const part of parts) copy('denali/partners/'+id+'-'+(i+1)+'-'+part+'.mp3');
    }
    for(const scene of scenes){
      for(const phrase of scene.say)voice(/[ก-๙]/.test(phrase)?'ake':'liam',phrase);
      if(scene.k==='examples')for(const [line] of scene.items)voice(scene.v??'will',line.replace(/\*\*/g,''));
      if(scene.k==='dialogue')for(const [who,line] of scene.turns)voice(scene.cast[who].v,line);
    }
    const media=art[id]?.length?art[id]:(pictures[id]??[]).filter(Boolean).map(p=>'pics/'+p.file);
    media.forEach(copy);
  }
  for (const {key} of get('content/b2/first-shift.json')){
    for (const part of ['prompt','answer','variation','model']) copy('denali/usage/'+key+'-job-'+part+'.mp3');
  }
  for (const image of ['pete-punch','reading-pals','listen-pals','clearing','morning']) copy('denali/'+image+'.webp');
  for(const mood of ['calm','think','talk','wow'])copy('art/marco-'+mood+'.png');
  const result=await build({
    root:ROOT,configFile:false,envDir:false,publicDir:false,logLevel:'error',base:'./',
    esbuild:{jsx:'automatic'}, define:{'process.env.NODE_ENV':'"production"','import.meta.env.VITE_NOTION_PROXY':'undefined'},
    build:{write:false,copyPublicDir:false, lib:{entry:resolve(ROOT,'src/OfflineClassroom.tsx'),formats:['iife'],name:'EarlyBirdPlayer'},
      rollupOptions:{output:{inlineDynamicImports:true}}}
  });
  const output=(Array.isArray(result)?result[0]:result).output;
  const js=output.find(r=>r.type==='chunk' && r.isEntry);
  const css=output.find(r=>r.type==='asset' && r.fileName.endsWith('.css'));
  if(!js||!css||output.length!==2)throw Error('Expected a bundled lesson player and stylesheet');
  mkdirSync(resolve(folder,'assets'),{recursive:true});
  writeFileSync(resolve(folder,'assets/player.js'),js.code);
  writeFileSync(resolve(folder,'assets/player.css'),css.source);
  writeFileSync(resolve(folder,'practice.html'),`<!doctype html>
<html lang="th" data-look="3d" data-route="ep">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' file:; style-src 'self' file: 'unsafe-inline'; font-src data:; img-src 'self' file: data:; media-src 'self' file:">
<title>Early Bird · บทสอนและแบบฝึกในเครื่อง</title>
<link rel="stylesheet" href="assets/player.css">
</head><body>
<div id="root">กำลังเปิดบทเรียนในเครื่อง…</div>
<script type="application/json" id="voice-files">${JSON.stringify(files).replaceAll('<','\\u003c')}</script>
<script src="assets/player.js"></script>
</body></html>`);
  console.log(lines,'narrated lines,',Object.keys(files).length,'recordings in the standalone lesson player');
}
