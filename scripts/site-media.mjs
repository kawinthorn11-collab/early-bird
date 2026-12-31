// Ship the same scene selection as src/pics.ts. Keep source photos and pre-rendered
// slow recordings intact locally, including the ones replaced by a newer illustration.
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { sharedIllustrations } from './shared-illustrations.mjs';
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
  // The original Thai narrators in 400ee342 and f6b1aafe were superseded.
  // Only the old scene.say keys absent from current content are archived.
  // A returning line wins over this list. The source MP3s stay in public/audio.
  const archive=Object.values(json('scripts/archived-narration.json')).flat();
  for (const key of [...slow,...archive]) if (manifest[key] && !keep.has(key)) {
    omit.add('audio/'+manifest[key]);
    delete manifest[key];
  }
  for (const file of Object.values(manifest)) omit.delete('audio/'+file);
  return {omit,manifest};
}

export async function stagePublicFiles(dir) {
  const {omit,manifest}=planPublicFiles();
  const source=resolve('public');
  const shared=sharedIllustrations();
  if (JSON.stringify(shared)!==JSON.stringify(json('content/shared-illustrations.json'))) {
    throw Error('Illustrations changed. Check the new files before running node scripts/shared-illustrations.mjs --write.');
  }
  // Production shelves use thumbs/<id>.webp. The complete original cover remains
  // in each downloadable PDF and the source tree. All reading pages keep their JPGs.
  const covers=new Set(json('content/editions.json').filter(b=>b.cover).map(b=>'books/'+b.cover));
  cpSync(source,dir,{recursive:true,filter:file=>{
    const path=relative(source,file).split(sep).join('/');
    if (Object.hasOwn(shared,path)) return false;
    if (/^denali\/pete-punch-ch[123]\.webp$/.test(path)) return false;
    if (/^books\/\d{4}\/0\.jpg$/.test(path) || /^art\/.+\.jpg$/.test(path)) return false;
    if (path.startsWith('books/covers/') && !covers.has(path)) return false;
    // Source-only portraits are retained in Git for older accounts and historical exports.
    return !path.startsWith('pics/') && path!=='avatars' && path!=='audio/manifest.json' && !path.endsWith('.DS_Store') && !omit.has(path);
  }});
  writeFileSync(resolve(dir,'audio/manifest.json'),JSON.stringify(manifest));
  // Ship web-optimized copies of lesson photos. Keep dimensions, attributions and originals intact.
  const {loadImage, createCanvas} = await import('@napi-rs/canvas');
  // Small displays use derivatives. Full-size art, book downloads and the sources stay intact.
  mkdirSync(resolve(dir,'thumbs'),{recursive:true});
  const thumbs = [
    ['camp/denali.webp','denali',1152],
    ...['aurora','dawn','snow','sunset'].map(key=>['camp/light/'+key+'.webp','light-'+key,1152]),
    ...json('content/library.json').map(b => ['books/'+b.id+'/0.jpg',b.id,300]),
    ...readdirSync(resolve(source,'camp')).filter(f=>/^(pig|shiba|husky)-.*\.webp$/.test(f))
      .map(f=>['camp/'+f,f.slice(0,-5),190]),
  ];
  async function thumbnailNext() {
    while (thumbs.length) {
      const [file,name,width] = thumbs.pop();
      const image = await loadImage(resolve(source,file));
      const w = Math.min(width,image.width), h = Math.round(w*image.height/image.width);
      const canvas = createCanvas(w,h);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image,0,0,w,h);
      writeFileSync(resolve(dir,'thumbs',name+'.webp'),await canvas.encode('webp',84));
      canvas.width = canvas.height = 1;
    }
  }
  const photos = readdirSync(resolve(source,'pics')).filter(file => file.endsWith('.jpg') && !omit.has('pics/'+file))
    .map(file=>'pics/'+file);
  photos.push(...new Set(Object.values(json('content/b2/art.json')).flat().filter(file=>file.endsWith('.jpg') && !Object.hasOwn(shared,file))));
  async function encodeNext() {
    let file;
    while ((file = photos.pop())) {
      const image = await loadImage(resolve(source,file));
      const canvas = createCanvas(image.width,image.height);
      canvas.getContext('2d').drawImage(image,0,0);
      const data = await canvas.encode('webp', 80);
      writeFileSync(resolve(dir,file.replace(/\.jpg$/,'.webp')),data);
      canvas.width = canvas.height = 1;
    }
  }
  await Promise.all([encodeNext(), encodeNext(), encodeNext(), thumbnailNext()]);
}
