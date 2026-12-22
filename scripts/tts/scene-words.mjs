// node scripts/tts/scene-words.mjs [G07-1 ...] | python scripts/tts/kokoro_tts.py
// With no keys the job list only includes missing clips.
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';

const target='public/denali/usage';
const lessons='content/b2/episodes';
const ids=new Set(process.argv.slice(2));
// Alternate readings for closely linked consonants and short prompts.
const voices={
  "C01-1-meaning": "will",
  "G14-1-focus": "liam",
  "G24-1-meaning": "eric",
  "G37-1-focus": "liam",
  "G41-1-focus": "liam",
  "G47-1-focus": "liam",
  "G50-1-focus": "liam",
  "G59-1-focus": "liam",
  "I15-1-focus": "liam",
  "I21-1-focus": "liam",
  "I39-1-focus": "liam",
  "I43-1-focus": "will",
  "T16-1-focus": "liam",
  "T17-1-meaning": "will",
  "T22-1-focus": "liam",
  "T23-1-focus": "liam",
  "T27-1-meaning": "will",
  "V12-1-meaning": "will",
  "V18-1-focus": "will",
  "V21-1-focus": "liam",
  "V27-1-focus": "liam",
  "V33-1-focus": "liam",
  "X06-1-focus": "liam",
  "X20-1-focus": "brian"
};
const jobs=[];
mkdirSync(target,{recursive:true});
for(const file of readdirSync(lessons).filter(s=>s.endsWith('.json')).sort()) {
  const {id,rehearsals}=JSON.parse(readFileSync(lessons+'/'+file,'utf8'));
  for(const [i,{listenFor}] of rehearsals.entries()) {
    if(!listenFor?.focus) continue;
    const key=id+'-'+(i+1);
    for(const [part,voice] of [['focus','will'],['meaning','liam']]){
      const tag=key+'-'+part;
      const out=target+'/'+tag+'.mp3';
      if(ids.size ? !ids.has(key) && !ids.has(tag) : existsSync(out))continue;
      const text=part==='focus'? listenFor.focus+'.' : listenFor.meaning;
      jobs.push({out,text,voice:voices[tag]??voice,bitrate:56});
    }
  }
}
const shifts=JSON.parse(readFileSync('content/b2/first-shift.json','utf8'));
for (const job of shifts){
  for (const part of ['prompt','answer','variation','model']){
    const tag=job.key+'-job-'+part;
    const out=target+'/'+tag+'.mp3';
    if(ids.size ? !ids.has(job.key)&&!ids.has(tag) : existsSync(out))continue;
    const voice=(part==='answer'||part==='model')?'liam':job.partner==='guest'?'eric':'will';
    jobs.push({out,text:job[part],voice,bitrate:56});
  }
}
process.stdout.write(JSON.stringify(jobs));
