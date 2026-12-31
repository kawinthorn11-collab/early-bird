// The distractors are deliberately silent. Only the prompt and the model reply are recorded.
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function transferVoices(){
  const lines=JSON.parse(readFileSync('content/shift-transfer.json','utf8'));
  return Object.entries(lines).flatMap(([id,pair],index)=>
    ['line','reply'].map(part=>({
      voice:part==='reply'?'will':index%2?'george':'liam',
      text:pair[part].replaceAll('’',"'"), speed:.94,bitrate:24,
      out:'public/denali/transfer/'+id+'-'+part+'.webm',
    })));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  mkdirSync('public/denali/transfer',{recursive:true});
  const list=transferVoices();
  console.log(JSON.stringify(process.argv.includes('--all')?list:list.filter(j=>!existsSync(j.out))));
}
