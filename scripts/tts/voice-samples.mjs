import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function soundVoices(){
  const sounds=JSON.parse(readFileSync('content/voice-sounds.json','utf8'));
  return Object.values(sounds).map(({word})=>({
    out:'public/denali/sounds/'+word+'.webm',text:word,
    voice:'liam',speed:.9,pronunciation:true,bitrate:24,
  }));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  mkdirSync('public/denali/sounds',{recursive:true});
  console.log(JSON.stringify(soundVoices().filter(job=>!existsSync(job.out))));
}
