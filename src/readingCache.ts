import {APP_CACHE,canStoreDrills,practiceUrl,preparePractice} from './drillCache';
import openHost from '../content/open-host.json';
import {openEdition,openPdfPath} from './openEdition';
import type {Book} from './reading';

export const PACK_PREFIX='early-bird-read-v1-';
export const PACK_CHANGED='eb-library-offline';
export type FileList=Record<string,[number,string]>;
export type ReaderManifest={entry:string;common:FileList;packs:Record<string,FileList>};
export type PackState='ready'|'refresh'|'missing';
const idPattern=/^(?:\d{4}|pdf-[a-z0-9-]{1,62})$/;
export function packable(b:Book){
  return idPattern.test(b.id)&&(!b.pdf||b.pdf.document==='picture'&&!!b.pdf.license||openEdition(b));
}
const hosted=(id:string)=>openHost.origin+'/'+openPdfPath(id);
export function openBookUrl(b:Book){
  return openEdition(b)?hosted(b.id):undefined;
}
export function editionIntegrity(b:Book){
  const pairs=b.pdf?.sha256.match(/../g);
  if(!pairs||pairs.length!==32)throw Error('Unknown edition');
  return 'sha256-'+btoa(String.fromCharCode(...pairs.map(pair=>parseInt(pair,16))));
}
export const bytesIn=(files:FileList)=>Object.values(files).reduce((s,p)=>s+p[0],0);
const image=/^(?:thumbs\/\d{4}\.webp|books\/\d{4}\/[0-9]+\.jpg)$/;
export function packUrls(id:string,list:FileList,asset:(file:string)=>string) {
  if(!idPattern.test(id)||!list||!Object.keys(list).length)throw Error('No public book');
  return Object.entries(list).map(([key,[size,integrity]])=>{
    const allowed=/^\d{4}$/.test(id)
      ? image.test(key)||key==='books/'+id+'/pages.json'||key==='books/'+id+'/'+id+'.pdf'||
        key.startsWith('books/'+id+'/')&&/^books\/\d{4}\/(?:\d+|question|answer|phrase)\.webm$/.test(key)
      : key===openPdfPath(id)||key==='books/covers/'+id+'.webp'||
        key==='books/pictures/'+id+'.pdf'||/^books\/voice\/[a-z0-9]+\.webm$/.test(key)||
        key.startsWith('books/pictures/'+id+'/')&&/^books\/pictures\/pdf-[a-z0-9-]+\/\d+\.webm$/.test(key);
    if(!allowed||!Number.isSafeInteger(size)||size<1||!/^sha256-[A-Za-z0-9+/]{43}=$/.test(integrity))throw Error('Unexpected book asset');
    return {url:key===openPdfPath(id)?hosted(id):asset(key),integrity};
  });
}
const currentEntry=()=>[...document.scripts].find(s=>s.type==='module' && s.src)?.src;
let loading:Promise<ReaderManifest>|undefined;
export function readerMedia(){
  return loading??=fetch(practiceUrl('reading-media.json'),{credentials:'omit',cache:'no-cache'}).then(async r=>{
    if(!r.ok)throw Error('Could not load the reader list');
    const m:ReaderManifest=await r.json();
    if(practiceUrl(m.entry)!==currentEntry())throw Error('Mixed reader versions');
    return m;
  }).catch(e=>{loading=undefined;throw e});
}
const marker=(id:string)=>practiceUrl('offline/reading-'+id);
const urls=async(cache:Cache)=>new Set((await cache.keys()).map(r=>r.url));
export async function readingPacks(){
  const result=new Map<string,PackState>();
  if(!canStoreDrills())return result;
  const names=(await caches.keys()).filter(k=>k.startsWith(PACK_PREFIX)&&idPattern.test(k.slice(PACK_PREFIX.length)));
  if(!names.length)return result;
  const app=await caches.open(APP_CACHE);
  const present=await urls(app);
  const home=await app.match(practiceUrl(''));
  const page=home&&await home.text();
  const shell=await app.match(marker('shell'));
  const saved=shell&&await shell.json() as {entry:string;files:string[]};
  const ready=saved&&practiceUrl(saved.entry)===currentEntry()&&page?.includes(saved.entry)&&saved.files.every(url=>present.has(url));
  await Promise.all(names.map(async name=>{
    const id=name.slice(PACK_PREFIX.length),cache=await caches.open(name);
    const entry=await cache.match(marker(id));
    if(!entry){result.set(id,'refresh');return}
    const payload=await entry.json() as {entry:string;files:string[]};
    const files=await urls(cache);
    result.set(id,ready&&saved.entry===payload.entry&&payload.files.length>0&&payload.files.every(url=>files.has(url))?'ready':'refresh');
  }));
  return result;
}
let shellInFlight:Promise<void>|undefined;
async function prepareReader(m:ReaderManifest){
  const app=await caches.open(APP_CACHE);
  const practice=await preparePractice(true);
  if(m.entry!==practice.entry)throw Error('Reload the current version');
  const existing=await urls(app);
  const files=Object.keys(m.common);
  for(const path of files){
    if(!/^(?:assets\/[\w.-]+\.(?:js|mjs|css|woff2)|assets\/library-print-[abcd]-[\w-]+\.webp|pdfjs\/(?:standard_fonts|wasm)\/[\w.-]+|(?:camp|thumbs)\/(?:pig|husky|shiba)-(?:listen|read|hello|win)\.webp|books\/(?:meanings|english-plus|reading-index)\.json)$/.test(path))throw Error('Unexpected file');
  }
  const need=files.filter(f=>!existing.has(practiceUrl(f))||!f.startsWith('assets/'));
  if(need.length)await app.addAll(need.map(f=>new Request(practiceUrl(f),{cache:'reload',credentials:'omit',integrity:m.common[f][1]})));
  await app.put(marker('shell'),Response.json({entry:m.entry,files:[...files,...practice.shell].map(practiceUrl)}));
}
export async function keepReading(b:Book,asset:(file:string)=>string){
  if(!canStoreDrills()||!packable(b))throw Error('This book is read online');
  const m=await readerMedia();
  if(!Object.hasOwn(m.packs,b.id))throw Error('Missing public files');
  const pkg=m.packs[b.id],pdf=pkg[openPdfPath(b.id)];
  if((openEdition(b)||pdf)&&(!openEdition(b)||!pdf||pdf[0]!==b.pdf!.bytes||pdf[1]!==editionIntegrity(b)))
    throw Error('Wrong public edition');
  const entries=packUrls(b.id,pkg,path=>new URL(asset(path),document.baseURI).href);
  await (shellInFlight??=prepareReader(m).finally(()=>{shellInFlight=undefined}));
  const key=PACK_PREFIX+b.id;
  const first=!await caches.has(key);
  const cache=await caches.open(key);
  try{
    // Browser transaction and Subresource Integrity protect against partial books and mixed releases.
    await cache.addAll(entries.map(({url,integrity})=>new Request(url,{integrity,mode:'cors',credentials:'omit',cache:'reload'})));
    await cache.put(marker(b.id),Response.json({entry:m.entry,files:entries.map(e=>e.url)}));
  }catch(err){
    if(first&&!await cache.match(marker(b.id)))await caches.delete(key);
    throw err;
  }
  dispatchEvent(new Event(PACK_CHANGED));
}
export async function removeReading(b:Book){
  if(!packable(b))return;
  await caches.delete(PACK_PREFIX+b.id);
  dispatchEvent(new Event(PACK_CHANGED));
}
// Public audio can use the original URL even when stored on a different approved origin.
// Use a local Blob to support browser byte range requests while offline.
export function localReadingVoice(file:string,url:string){
  if(!/^books\/(?:(?:\d{4}|pictures\/pdf-[\da-z-]+)\/(?:\d+|phrase|question|answer)|voice\/[a-z0-9]+)\.webm$/.test(file)||!canStoreDrills())return;
  return caches.match(new URL(url,document.baseURI).href,{ignoreVary:true}).then(r=>r?.ok?r.blob():undefined).catch(()=>undefined);
}
export async function offlinePdf(b:Book){
  if(!packable(b)||!canStoreDrills())return;
  const path=b.pdf?'books/pictures/'+b.id+'.pdf':'books/'+b.id+'/'+b.id+'.pdf';
  try{
    const item=await caches.match(openBookUrl(b)??practiceUrl(path),{cacheName:PACK_PREFIX+b.id,ignoreVary:true});
    if(item?.ok)return item;
  }catch{/* The browser may block CacheStorage in private mode. */}
}
