// node scripts/tts/minute-jobs.mjs [C01 G01 ...] | ~/.cache/early-bird-tts/bin/python scripts/tts/kokoro_tts.py
// Pass --line or --meaning followed by IDs to re-record the original scene or its gloss.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';

const source=JSON.parse(readFileSync('content/b2/minute.json','utf8'));
const notes=JSON.parse(readFileSync('content/b2/fieldwork.json','utf8'));
const single=['--line','--meaning'].includes(process.argv[2]) ? process.argv[2].slice(2) : null;
const ids=process.argv.slice(single?3:2);
if(single&&!ids.length) throw Error('Pass a lesson id after --'+single);
// Keep written examples intact. Disambiguate weak syllables and pauses in Kokoro only.
const readings={
  'G22-line':['liam','had','[had](/hˈæd/)'],
  'G56-meaning':['george','passed','[passed](/pˈæst/)'],
  'I05-meaning':['liam'],
  'I27-line':['george'],
  'I35-line':['george','liked','[liked](/lˈIkt/)'],
  'I40-line':['george'],
  'P09-meaning':['brian','pull','[pull](/pˈʊl/)'],
  'X14-line':['liam','Gate A.','Gate A!']
};
const jobs=[];
for(const id of ids.length ? ids : Object.keys(source)) {
  const row=source[id];
  if(!/^[A-Z]\d\d$/.test(id) || !row || row.chunks.join(' ')!==notes[id]?.line) throw Error('Check lesson '+id);
  for(const part of single ? [single] : ['prompt','reply']) {
    const dir='public/denali/'+({line:'course',meaning:'meanings'}[part]??'minute');
    mkdirSync(dir,{recursive:true});
    const out=dir+'/'+id+(single?'':'-'+part)+'.webm';
    if(!ids.length && existsSync(out)) continue;
    const [voice,word,sounds]=readings[id+'-'+part]??[part==='prompt'||part==='meaning'?'liam':'will'];
    let text=(single ? notes[id] : row)[part].replace(/\bbailed\b/g,'[bailed](/bˈAld/)');
    if(word) text=text.replace(word,sounds);
    jobs.push({voice,text,out});
  }
}
console.log(JSON.stringify(jobs));
