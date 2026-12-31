// Record the prompt and both natural replies. Never play a distractor as a model.
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function transferVoices(){
  const lines=JSON.parse(readFileSync('content/shift-transfer.json','utf8'));
  const coach=JSON.parse(readFileSync('content/shift-reply-coach.json','utf8'));
  return Object.entries(lines).flatMap(([id,pair],index)=>
    ['line','reply','another'].map(part=>({
      voice:part==='reply'?'will':part==='another'?(index%2?'liam':'george'):(index%2?'george':'liam'),
      text:(part==='another'?coach[id].another:pair[part]).replaceAll('’',"'"), speed:.94,bitrate:24,
      out:'public/denali/transfer/'+id+'-'+part+'.webm',
    })));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  mkdirSync('public/denali/transfer',{recursive:true});
  const list=transferVoices();
  console.log(JSON.stringify(process.argv.includes('--all')?list:list.filter(j=>!existsSync(j.out))));
}
