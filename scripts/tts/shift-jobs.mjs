// node scripts/tts/shift-jobs.mjs | ~/.cache/early-bird-tts/bin/python scripts/tts/kokoro_tts.py
import { readFileSync } from 'node:fs';
const prompts = JSON.parse(readFileSync('content/shift-listening.json','utf8'));
const scenes = JSON.parse(readFileSync('content/shift.json','utf8'));
const answers=process.argv[2]==='--answers';
const ids=process.argv.slice(answers?3:2);
if (ids.some(id=>!scenes.some(s=>s.id===id))) throw Error('Unknown scene');
const jobs=scenes.filter(s=>!ids.length || ids.includes(s.id)).map(({id,line,answer})=>{
  const {focus,meaning}=prompts[id];
  if (!line.includes(focus) || !meaning || !/^[a-z-]+$/.test(id)) throw Error('Check '+id);
  if (answers) return {voice:'will',text:answer.replaceAll('’',"'"),out:'public/denali/shift/'+id+'-answer.webm'};
  return {voice:'liam',text:meaning,out:`public/denali/shift/${id}-meaning.webm`};
});
console.log(JSON.stringify(jobs));
