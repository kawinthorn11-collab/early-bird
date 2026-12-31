import {keepGuestAudio,removableGuests,hasGuestFiles,labSamples} from './guestPack';
import { APP_CACHE, DRILL_CACHE, DRILL_CHANGED, listDrillFiles, practiceUrl, preparePractice, recordedIds, saveRecordings } from './drillCache';
import { minuteLessons, minuteVoice } from './minutePractice';
import { courseVoice, meaningVoice } from './lessonMedia';
import { focusVoice } from './drillRadio';
import { echoFile } from './echoPractice';
import { episodeById } from './studyOutline';
import { avatarSrc, type AvatarId } from './avatars';

// The 18 short examples are shared by every lesson. Store one copy with the first pack.
export {labSamples};
function baseFiles(id:string) {
  if (!Object.hasOwn(minuteLessons,id)) return [];
  return [courseVoice(id),meaningVoice(id),minuteVoice(id,'prompt'),minuteVoice(id,'reply'),
    ...new Set(minuteLessons[id].chunks.map(echoFile))];
}

export function drillFiles(id:string) {
  const files=baseFiles(id);
  if (!files.length) return [];
  const focus=focusVoice(id);
  return focus ? [...files,focus] : files;
}

// Packs saved before the radio update remain playable even before the first online visit.
export function readyDrills(files:Set<string>) {
  return recordedIds(files).filter(id=>Object.hasOwn(minuteLessons,id) && baseFiles(id).every(f=>files.has(f)));
}

export function removableFiles(id:string, ids:string[]) {
  // Phrases such as “Thank you.” may belong to several lessons on this device.
  const keep=new Set(ids.filter(other=>other!==id).flatMap(drillFiles));
  return drillFiles(id).filter(f=>!keep.has(f));
}

async function storeScreenArt(avatar:AvatarId,track?:string){
  const ui=await caches.open(APP_CACHE);
  const art=[...(track?[practiceUrl('camp/scenes/'+track+'.webp')]:[]),practiceUrl('thumbs/denali.webp'),practiceUrl('camp/denali.webp'),
    ...(['listen','read','win','hello'] as const).flatMap(p=>[avatarSrc(avatar,p),avatarSrc(avatar,p,true)])];
  if(!track)art.push(practiceUrl('camp/rooms/diner.webp'),practiceUrl('camp/rooms/diner-night.webp'));
  const missing=new Set(art.map(file=>new URL(file,document.baseURI).href));
  for (const r of await ui.keys()) missing.delete(r.url);
  if (missing.size) await ui.addAll([...missing]);
}

async function storeDrill(id:string,avatar:AvatarId) {
  const ep=episodeById(id);
  if (!ep) throw Error('Unknown lesson');
  const manifest=await preparePractice();
  await storeScreenArt(avatar,ep.track);
  const cache=await caches.open(DRILL_CACHE);
  const saved=await listDrillFiles();
  const examples=labSamples.filter(f=>!saved.has(f));
  await saveRecordings(cache,[...drillFiles(id),...examples],manifest.audio);
  dispatchEvent(new Event(DRILL_CHANGED));
}

async function dropDrill(id:string) {
  const files=await listDrillFiles();
  const ids=recordedIds(files);
  const remove=removableFiles(id,ids);
  if(!ids.some(other=>other!==id)&&!hasGuestFiles(files))remove.push(...labSamples);
  const cache=await caches.open(DRILL_CACHE);
  for (const path of remove) await cache.delete(practiceUrl(path));
  dispatchEvent(new Event(DRILL_CHANGED));
}

// A deletion must not race a new download which uses the same short recording.
let pending=Promise.resolve();
function serialize(run:()=>Promise<void>) {
  const work=()=>navigator.locks?.request ? navigator.locks.request(DRILL_CACHE,run) : run();
  const change=pending.then(work);
  pending=change.catch(()=>{});
  return change;
}

export function updateDrill(id:string,avatar?:AvatarId) {
  return serialize(()=>avatar ? storeDrill(id,avatar) : dropDrill(id));
}

export async function refreshDrills() {
  const {audio}=await preparePractice();
  return serialize(async()=>{
    // Inspect storage inside the lock. Don't restore a pack another tab just deleted.
    const files=await listDrillFiles();
    const ready=readyDrills(files);
    if(!ready.length)return;
    const missing=[...ready.map(focusVoice),...labSamples].filter((f):f is string=>!!f && !files.has(f));
    if (!missing.length) return;
    const cache=await caches.open(DRILL_CACHE);
    for (let i=0;i<missing.length;i+=8) await saveRecordings(cache,missing.slice(i,i+8),audio);
  });
}

// Pack changes use the same single-writer lock as the one-minute drills.
export function downloadGuests(avatar:AvatarId,report:(n:number)=>void,signal:AbortSignal){
  return serialize(async()=>{
    if(signal.aborted)return;
    const {audio}=await preparePractice(true);
    await storeScreenArt(avatar);
    const cache=await caches.open(DRILL_CACHE);
    try{await keepGuestAudio(cache,await listDrillFiles(),audio,report,signal)}
    finally{dispatchEvent(new Event(DRILL_CHANGED))}
  });
}

export function removeGuests(){
  return serialize(async()=>{
    const cache=await caches.open(DRILL_CACHE);
    try{
      const saved=await listDrillFiles();
      const files=removableGuests(saved,recordedIds(saved).length>0);
      for(let i=0;i<files.length;i+=12)
        await Promise.all(files.slice(i,i+12).map(file=>cache.delete(practiceUrl(file))));
    }finally{dispatchEvent(new Event(DRILL_CHANGED))}
  });
}
