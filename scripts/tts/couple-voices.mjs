// Original Alaska dialogue. Alternating voices indicate the role, not a learner's identity.
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function pairVoices(){
  const talks=JSON.parse(readFileSync('content/couple-talk.json','utf8'));
  const casts=[['liam','george'],['will','liam'],['george','will'],['liam','brian']];
  return talks.flatMap(({id,lines,level},i)=>lines.map((text,n)=>({
    out:'public/pair/'+id+'-'+n+'.webm',text,voice:casts[i%casts.length][n%2],bitrate:24,
    speed:level==='A2'?.90:level==='B1'?.94:.98,
  })));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log(JSON.stringify(pairVoices().filter(j=>!existsSync(j.out))));
}
