// Merge only byte-identical images in production. Keep the source paths in the editor.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function sharedIllustrations() {
  const json=path=>JSON.parse(readFileSync('content/'+path+'.json','utf8'));
  const books=json('library').flatMap(b=>Array.from({length:b.pages},(_,i)=>'books/'+b.id+'/'+(i+1)+'.jpg'));
  const art=new Set(Object.values(json('b2/art')).flat().filter(path=>path.endsWith('.jpg')));
  const copy={};
  for(const items of [books,art]) {
    const seen=new Map();
    for(const file of [...items].sort()) {
      const data=readFileSync('public/'+file);
      const key=createHash('sha256').update(data).digest('hex');
      if(seen.has(key)) {
        const original=seen.get(key);
        if(!readFileSync('public/'+original).equals(data)) throw Error('Different content for '+file);
        copy[file]=original;
      } else seen.set(key,file);
    }
  }
  return copy;
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href) {
  const entries=sharedIllustrations();
  const file='content/shared-illustrations.json';
  const data=JSON.stringify(entries,null,2)+'\n';
  if(process.argv.includes('--write')) writeFileSync(file,data);
  else if(data!==readFileSync(file,'utf8')) throw Error('Check the illustrated pages, then refresh '+file);
  console.log(Object.keys(entries).length+' duplicate illustrations share the same bytes.');
}
