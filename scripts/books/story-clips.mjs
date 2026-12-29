// Node 22.18+ can load the same sentence splitter as the in-app reader.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { audioKey } from '../lib.mjs';
import { storyLines } from '../../src/storyTiming.ts';

const read=f=>JSON.parse(readFileSync(f,'utf8'));

export function storyClips() {
  const index={}, library=[], seen=new Map();
  let sentences=0;
  for (const book of read('content/library.json')) {
    const ed=read('public/books/'+book.id+'/pages.json');
    const pages=[];
    library.push({id:book.id,author:ed.author,illustrator:ed.illustrator,rights:ed.rights,file:ed.file,adapted:ed.adapted,pages});
    for (const [i,text] of ed.pages.entries()) {
      const lines=storyLines(text,ed.timing?.[i]);
      if (!lines.length) throw Error('Missing story timing '+book.id+' page '+(i+1));
      sentences+=lines.length;
      pages.push(lines.map(({line,range})=>[line,...range]));
      for (const {line,range} of lines) {
        const signature=book.id+'|'+(i+1)+'|'+line;
        const key=audioKey('story',signature);
        // A repeated sentence on the same page uses its first reading in the notebook.
        if (seen.get(key)===signature) continue;
        if (seen.has(key)) throw Error('Story cue collision '+key);
        seen.set(key,signature);
        index[key]=range;
      }
    }
  }
  return {sentences,index,library};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {index,sentences,library}=storyClips();
  writeFileSync('public/books/listening.json',JSON.stringify(library)+'\n');
  writeFileSync('content/story-clips.json',JSON.stringify(index)+'\n');
  console.log(sentences,'sentences,',Object.keys(index).length,'distinct page cues');
}
