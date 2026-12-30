// Original English practice audio only. Use the existing Kokoro pipeline, not publisher audio.
import {readFileSync,existsSync} from 'node:fs';
import {audioKey} from '../lib.mjs';
import {pathToFileURL} from 'node:url';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
export function cinemaVoices(){
  const jobs=new Map();
  const add=(kind,text)=>{
    const out='public/cinema/words/'+audioKey('screen-'+kind,text)+'.webm';
    const speech=text.replace(/^denali$/i,'Denali').replace(/^i$/,'I');
    const item={out,text:speech+'.',voice:kind==='word'?'liam':'will',bitrate:24,speed:.94};
    if(kind==='word'&&/^[A-Za-z']+$/.test(text))item.pronunciation=true;
    if(jobs.has(out)&&jobs.get(out).text!==item.text)throw Error('Different readings use one path '+out);
    jobs.set(out,item);
  };
  for(const film of read('content/cinema.json')){
    const speed=film.level==='A2'?.90:film.level==='B1'?.96:1;
    for(const [i,{line}]of film.cues.entries()){
      const out='public/cinema/lines/'+film.id+'-'+i+'.webm';
      jobs.set(out,{out,text:line,voice:'liam',speed});
    }
    const recap='public/cinema/lines/'+film.id+'-recap.webm';
    jobs.set(recap,{out:recap,text:film.recap,voice:'liam',speed:.94,bitrate:24});
    for(const [word,meaning]of Object.entries(film.terms)){
      add('word',word);add('meaning',meaning);
    }
    add('word',film.phrase.text);add('meaning',film.phrase.meaning);
  }
  for(const [word,meaning]of Object.entries(read('content/cinema-words.json'))){
    add('word',word);add('meaning',meaning);
  }
  for(const usage of Object.values(read('content/cinema-senses.json'))){
    for(const text of Object.values(usage))add('meaning',text);
  }
  return [...jobs.values()];
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log(JSON.stringify(cinemaVoices().filter(j=>!existsSync(j.out))));
}
