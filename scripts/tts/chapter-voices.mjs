// Short, original questions and possible answers in the optional picture activity.
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function chapterVoices(){
  const scenes=JSON.parse(readFileSync('content/picture-talk.json','utf8'));
  return Object.entries(scenes).flatMap(([id,scene])=>['question','answer'].map(part=>({
    out:'public/camp/chapters/'+id+'-'+part+'.webm',
    text:scene[part], voice:part==='question'?'liam':'will',bitrate:24,speed:.92,
  })));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log(JSON.stringify(chapterVoices().filter(j=>!existsSync(j.out))));
}
