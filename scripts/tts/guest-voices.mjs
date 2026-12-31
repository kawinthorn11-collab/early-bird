// Rebuild only missing files. All three readings use the public line, never a learner's voice.
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function guestVoices(){
  const scenes=JSON.parse(readFileSync('content/shift.json','utf8'));
  const styles=[['us','brian',.94],['uk','george',.94],['brisk','brian',1.13]];
  // Leave a little more room for the reduced auxiliary at the start of these requests.
  const clearStart={wait:1.04,split:1.04,swap:1.08,shuttle:1.04,break:1.08};
  return scenes.flatMap(({id,line})=>styles.map(([key,voice,speed])=>({
    voice,text:line.replaceAll('’',"'"),speed:key==='brisk'?clearStart[id]??speed:speed,bitrate:24,
    out:'public/denali/guests/'+id+'-'+key+'.webm',
  })));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  mkdirSync('public/denali/guests',{recursive:true});
  const list=guestVoices();
  console.log(JSON.stringify(process.argv.includes('--all')?list:list.filter(j=>!existsSync(j.out))));
}
