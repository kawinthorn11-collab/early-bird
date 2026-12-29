import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { audioKey } from '../lib.mjs';

// Preserve the learner's spelling on screen but give the voice clearer cues.
const voiceLine=line=>line.replace(/[“”]/g,'"').replace(/[’]/g,"'")
  .replace(/\b(AI|ASAP)\b\.?/g,m=>m.replace('.','').split('').join('.')+'.')
  .replace(/\b(GPA|CV|DOI|IPA|URL|ID|UK|USA|CSR|MVP|SLA|QR)\b/g,m=>m.split('').join(' '))
  .replace(/\b5W1H\b/g,'five W, one H').replace(/\bQ&A\b/g,'Q and A')
  .replace('13:30', 'thirteen thirty').replace('2568','twenty-five sixty-eight').replace('2025','twenty twenty-five')
  .replace('"n.d."', '"N D"').replace('"re-"','"ree"').replace('"BBC"', '"B B C"')
  .replace('SCAMPER','Scamper').replace('SMART goal','smart goal')
  .replace(/-ing\b/g,'ing').replace(/-ed\b/g,'E D').replace(/-er\b/g,'er')
  .replace('"un-"','"un"').replace('"mm-hm"','"mm hmm"');
const voices=['liam','will','brian'];

export function termJobs(file='content/campus-vocabulary.json') {
  const terms=JSON.parse(readFileSync(file,'utf8'));
  const takes=new Map();
  for (const [,sentence] of Object.values(terms)) {
    const key=audioKey('campus-term',sentence);
    const text=voiceLine(sentence);
    if (takes.has(key) && takes.get(key).text!==text) throw Error('Two lines use '+key);
    takes.set(key,{voice:voices[key.charCodeAt(key.length-1)%voices.length],text,out:'public/terms/'+key+'.webm',bitrate:24});
  }
  return takes;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  mkdirSync('public/terms',{recursive:true});
  const takes=termJobs(process.env.TERM_SOURCE);
  const keys=process.argv.slice(2);
  if (keys.some(k=>!takes.has(k))) throw Error('Unknown key');
  console.log(JSON.stringify(keys.length?keys.map(k=>takes.get(k)):[...takes.values()].filter(j=>!existsSync(j.out))));
}
