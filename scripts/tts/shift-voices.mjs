// Original everyday orders. Different voices for the two tables and the server.
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function shiftVoices(){
  const sets=JSON.parse(readFileSync('content/shift-check.json','utf8'));
  return sets.flatMap(({id,level,voice,second,lines,follow,model,reply})=>{
    const rate={A2:.9,B1:.98,B2:1.055}[level];
    const line=(text,key,speaker,speed=rate)=>({out:'public/denali/check/'+id+'-'+key+'.webm',text,voice:speaker,speed,bitrate:24});
    return [
      ...lines.map((text,i)=>line(text,i,i===1&&level!=='A2'?second:voice)),
      line(follow,'ask',voice),
      line(model,'model',voice==='liam'?'will':'liam',.92),
      line(reply,'reply',voice,.94),
    ];
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  mkdirSync('public/denali/check',{recursive:true});
  console.log(JSON.stringify(shiftVoices().filter(job=>!existsSync(job.out))));
}
