// node scripts/tts/roleplay-jobs.mjs [G03 G05-1-2 ...] | python scripts/tts/kokoro_tts.py
// Optional arguments replace a whole lesson or a single recording. Default fills gaps.
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';

const dir='public/denali/partners';
const source='content/b2/episodes';
const jobs=[];
const ids=new Set(process.argv.slice(2));
mkdirSync(dir,{recursive:true});
const readings={};
for(const file of readdirSync(source).filter(f=>f.endsWith('.json')).sort()){
  const {id,rehearsals}=JSON.parse(readFileSync(source+'/'+file,'utf8'));
  for(const [i,s] of (rehearsals??[]).entries()) {
    const add=(label,voice,line)=>{
      const key=id+'-'+(i+1)+'-'+label;
      const out=dir+'/'+key+'.mp3';
      if(ids.size ? !ids.has(key) && !ids.has(id) : existsSync(out))return;
      jobs.push({voice,text:readings[key]??line,out,bitrate:56,tone:key==='P01-1-1'?'partner-P01-1-1':undefined});
    };
    if(s.lines) s.lines.forEach((line,n)=>add(n+1,s.cast[n%2].v,line));
    // New prompt after the role play. In a scripted scene it is a question from the coach.
    add('extra',s.cast?.[0].v??'will',s.extra);
    if(s.answer) add('answer',s.cast?.[1].v??'liam',s.answer);
  }
}
process.stdout.write(JSON.stringify(jobs));
