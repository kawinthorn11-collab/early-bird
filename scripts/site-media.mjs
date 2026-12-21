// Ship the same scene selection as src/pics.ts. Keep source photos and pre-rendered
// slow recordings intact locally, including the ones replaced by a newer illustration.
import { cpSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { audioKey } from './lib.mjs';

const json=file=>JSON.parse(readFileSync(file,'utf8'));

export function planPublicFiles() {
  const omit=new Set();
  const art=json('content/b2/art.json');
  const pictures=json('content/b2/pics.json');
  const visible=new Set();
  for (const [id,photos] of Object.entries(pictures)) {
    for (const photo of photos) if (photo) {
      const file='pics/'+photo.file;
      (art[id]?.length ? omit : visible).add(file);
    }
  }
  for (const file of visible) omit.delete(file);

  // speak() uses playbackRate when a slow key is absent. Remove only derivatives
  // with a playable master. The slower version now reuses the cached master.
  const manifest=json('public/audio/manifest.json');
  const slow=new Set();
  const keep=new Set();
  const add=(voice,line)=>{
    const source=audioKey(voice,line);
    const second=audioKey(voice,line,true);
    keep.add(source);
    if(manifest[second] && manifest[source] && existsSync('public/audio/'+manifest[source])) slow.add(second);
  };
  const dir='content/b2/episodes';
  for (const filename of readdirSync(dir)) {
    if (!filename.endsWith('.json')) continue;
    for (const scene of json(dir+'/'+filename).scenes) {
      for (const line of scene.say) keep.add(audioKey(/[ก-๙]/.test(line)?'ake':'liam',line));
      if (scene.k==='examples') for(const [line] of scene.items) add(scene.v || 'will',line.replaceAll('**',''));
      if (scene.k==='dialogue') for(const [i,line] of scene.turns) add(scene.cast[i].v,line);
    }
  }
  for (const key of slow) if (!keep.has(key)) {
    omit.add('audio/'+manifest[key]);
    delete manifest[key];
  }
  for (const file of Object.values(manifest)) omit.delete('audio/'+file);
  return {omit,manifest};
}

export function stagePublicFiles(dir) {
  const {omit,manifest}=planPublicFiles();
  const source=resolve('public');
  cpSync(source,dir,{recursive:true,filter:file=>{
    const path=relative(source,file).split(sep).join('/');
    return path!=='audio/manifest.json' && !path.endsWith('.DS_Store') && !omit.has(path);
  }});
  writeFileSync(resolve(dir,'audio/manifest.json'),JSON.stringify(manifest));
}
