import { APP_CACHE, DRILL_CACHE, DRILL_CHANGED, listDrillFiles, practiceUrl, preparePractice, recordedIds, saveRecordings } from './drillCache';
import { minuteLessons, minuteVoice } from './minutePractice';
import { courseVoice, meaningVoice } from './lessonMedia';
import { echoFile } from './echoPractice';
import { episodeById } from './studyOutline';
import { avatarSrc, type AvatarId } from './avatars';

export function drillFiles(id:string) {
  if (!Object.hasOwn(minuteLessons,id)) return [];
  return [courseVoice(id),meaningVoice(id),minuteVoice(id,'prompt'),minuteVoice(id,'reply'),
    ...new Set(minuteLessons[id].chunks.map(echoFile))];
}

export function readyDrills(files:Set<string>) {
  return recordedIds(files).filter(id=>Object.hasOwn(minuteLessons,id) && drillFiles(id).every(f=>files.has(f)));
}

export function removableFiles(id:string, ids:string[]) {
  // Phrases such as “Thank you.” may belong to several lessons on this device.
  const keep=new Set(ids.filter(other=>other!==id).flatMap(drillFiles));
  return drillFiles(id).filter(f=>!keep.has(f));
}

async function storeDrill(id:string,avatar:AvatarId) {
  const ep=episodeById(id);
  if (!ep) throw Error('Unknown lesson');
  const manifest=await preparePractice();
  const ui=await caches.open(APP_CACHE);
  const art=[practiceUrl('camp/scenes/'+ep.track+'.webp'),practiceUrl('thumbs/denali.webp'),practiceUrl('camp/denali.webp'),
    ...(['listen','read','win','hello'] as const).flatMap(p=>[avatarSrc(avatar,p),avatarSrc(avatar,p,true)])];
  const missing=new Set(art.map(file=>new URL(file,document.baseURI).href));
  for (const r of await ui.keys()) missing.delete(r.url);
  if (missing.size) await ui.addAll([...missing]);
  const cache=await caches.open(DRILL_CACHE);
  await saveRecordings(cache,drillFiles(id),manifest.audio);
  dispatchEvent(new Event(DRILL_CHANGED));
}

async function dropDrill(id:string) {
  const files=await listDrillFiles();
  const remove=removableFiles(id,recordedIds(files));
  const cache=await caches.open(DRILL_CACHE);
  for (const path of remove) await cache.delete(practiceUrl(path));
  dispatchEvent(new Event(DRILL_CHANGED));
}

// A deletion must not race a new download which uses the same short recording.
let pending=Promise.resolve();
export function updateDrill(id:string,avatar?:AvatarId) {
  const run=()=>avatar ? storeDrill(id,avatar) : dropDrill(id);
  const work=()=>navigator.locks?.request ? navigator.locks.request(DRILL_CACHE,run) : run();
  const change=pending.then(work);
  pending=change.catch(()=>{});
  return change;
}
