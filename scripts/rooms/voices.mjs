// Original room clues, vocabulary and captions for the memory album.
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function roomVoices(){
  const rooms=JSON.parse(readFileSync('content/rooms.json','utf8')),jobs=[];
  for(const {id,line,items}of rooms){
    jobs.push({out:'public/camp/say/'+id+'.webm',text:line,voice:'liam',speed:.93,bitrate:24});
    for(const [i,item]of items.entries()){
      for(const key of ['clue','word','sentence','meaning']){
        const text=item[key]+(['meaning','word'].includes(key)?'.':'');
        jobs.push({out:'public/camp/say/'+id+'-'+i+'-'+key+'.webm',text,
          voice:key==='meaning'?'will':key==='clue'?'george':'liam',speed:.91,bitrate:24,
          pronunciation:key==='word'&&!item.word.includes(' ')});
      }
    }
  }
  return jobs;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log(JSON.stringify(roomVoices().filter(j=>!existsSync(j.out))));
}
