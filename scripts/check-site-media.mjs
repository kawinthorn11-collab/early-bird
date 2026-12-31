// Check the final Pages directory, including media generated or pruned by Vite.
// Source catalog tests alone cannot catch a missing WebP or stale audio manifest.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {execFileSync} from 'node:child_process';
import {openEdition,openPdfPath} from '../src/openEdition.ts';
import { createHash } from 'node:crypto';
import { storySupport } from './tts/story-support.mjs';
import { termSupport } from './tts/term-support.mjs';
import { termJobs } from './tts/term-jobs.mjs';
import { campusJobs } from './tts/campus-jobs.mjs';
import { pictureJobs } from './tts/picture-jobs.mjs';
import { readerJobs } from './tts/reader-jobs.mjs';
import { focusRecordings,guestSupport } from './practice-media.mjs';
import { sharedVoice } from '../src/voiceFile.ts';
import {guestVoices} from './tts/guest-voices.mjs';
import {transferVoices} from './tts/transfer-voices.mjs';
import {soundVoices} from './tts/voice-samples.mjs';
import {shiftVoices} from './tts/shift-voices.mjs';
import {chapterVoices} from './tts/chapter-voices.mjs';
import {pairVoices} from './tts/couple-voices.mjs';
import {roomVoices} from './rooms/voices.mjs';
import {cinemaVoices} from './cinema/voices.mjs';
import { echoJobs } from './tts/echo-jobs.mjs';

const dir = process.argv[2] ?? 'dist';
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const expected = new Set(['index.html', 'sheets/denali-replies.pdf', 'audio/focus-freq.mp3', 'books/meanings.json',
  'thumbs/denali.webp', 'camp/pete-punch-study.webp', 'camp/pete-punch-aurora.webp', 'denali/pete-punch.webp',
  'denali/interior.webp', 'denali/Pete-Punch-Phone.png',
  'books/english-plus.json', 'books/listening.json', 'books/catalog-all.csv', 'camp/denali.webp', 'pdfjs/LICENSE']);
for (const name of Object.values(json(join(dir, 'audio/manifest.json')))) expected.add('audio/' + name);
for(const {id} of json('content/cinema.json')){
  for(const suffix of ['mp4','webp','vtt'])expected.add('cinema/'+id+'.'+suffix);
}
for(const {id} of json('content/rooms.json')){
  expected.add('camp/rooms/'+id+'.webp');
  if(id!=='aurora')expected.add('camp/rooms/'+id+'-night.webp');
}
for(const id of ['tea','shelf','lantern','player','plant','leaf','sun','rose','lake'])expected.add('camp/rooms/'+id+'.webp');
for(const job of [...roomVoices(),...pairVoices()])expected.add(job.out.slice('public/'.length));
for(const job of cinemaVoices())expected.add(job.out.slice('public/'.length));
const {gloss,words,index} = termSupport();
if (JSON.stringify(json('content/campus-voices.json'))!==JSON.stringify(index)) {
  throw Error('Stale campus recordings. Run node scripts/tts/term-support.mjs index');
}
for (const {out} of [...termJobs().values(),...gloss.values(),...words.values()]) expected.add(out.slice('public/'.length));
for (const {out} of campusJobs().values()) expected.add(out.slice('public/'.length));
const story=storySupport();
if (JSON.stringify(json('content/story-voices.json'))!==JSON.stringify(story.index)) {
  throw Error('Stale read-along recordings. Run node scripts/tts/story-support.mjs index');
}
for (const {out} of [...story.gloss.values(),...story.words.values()]) expected.add(out.slice('public/'.length));
for (const pet of ['pig', 'shiba', 'husky']) {
  for (const pose of ['hello', 'hike', 'listen', 'read', 'win', 'hungry', 'menu', 'server', 'chef', 'mic', 'hug', 'sleep', 'parka']) {
    for (const folder of ['camp','thumbs']) expected.add(folder + '/' + pet + '-' + pose + '.webp');
  }
}
for(const key of ['aurora','dawn','snow','sunset']){
  expected.add('camp/light/'+key+'.webp');
  expected.add('thumbs/light-'+key+'.webp');
}
const assignments=json('content/chapter-scenes.json');
const stories=json('content/picture-talk.json');
const lessonIds=Object.keys(json('content/b2/fieldwork.json')).sort();
if(lessonIds.length!==246||JSON.stringify(lessonIds)!==JSON.stringify(Object.keys(assignments).sort()))throw Error('Lesson art coverage');
const scenes=new Set(Object.values(assignments));
if(scenes.size!==36||Object.keys(stories).length!==scenes.size)throw Error('Scene coverage');
for(const id of scenes){
  if(!stories[id]?.question||!stories[id].answer||!stories[id].alt)throw Error('Picture talk '+id);
  expected.add('camp/chapters/'+id+'.webp');
}
expected.add('cmudict-LICENSE.txt');
for(const {out} of [...shiftVoices(),...soundVoices(),...guestVoices(),...transferVoices()])expected.add(out.slice('public/'.length));
for(const {out} of chapterVoices())expected.add(out.slice('public/'.length));
for (const track of ['cafe', 'sky', 'trail']) expected.add('camp/' + track + '.mp3');
for (const scene of ['grammar', 'ielts', 'shift', 'slang', 'sound', 'talk', 'toeic', 'vocab']) expected.add('camp/scenes/' + scene + '.webp');

for (const pose of ['talk','think','wow','calm']) expected.add('art/marco-'+pose+'.png');
const shared=json('content/shared-illustrations.json');
const pics = json('content/b2/pics.json'), art = json('content/b2/art.json');
for (const id of Object.keys(json('content/b2/fieldwork.json'))) {
  expected.add('sheets/' + id + '.pdf');
  for (const key of ['course', 'meanings']) expected.add('denali/' + key + '/' + id + '.webm');
  for (const key of ['prompt', 'reply']) expected.add('denali/minute/' + id + '-' + key + '.webm');
  const illustrations = art[id]?.length ? art[id].map(file=>(shared[file]??file).replace(/\.jpg$/,'.webp')) : pics[id].filter(Boolean).map(p => 'pics/' + p.file.replace(/\.jpg$/, '.webp'));
  for (const file of illustrations) expected.add(file);
}
for (const {out} of echoJobs().values()) expected.add(out.slice('public/'.length));
expected.add('camp/diner-menu.webp');
const diner=json('content/diner.json');
for (const name of Object.keys(diner.menu)) expected.add('denali/shift/diner-'+name+'.webm');
for (const { id } of diner.orders) {
  for (const part of ['line','answer','meaning']) expected.add('denali/shift/'+id+'-'+part+'.webm');
}
for (const { id } of json('content/shift.json')) {
  for (const key of ['line', 'answer', 'meaning', 'next-line', 'next-answer']) expected.add('denali/shift/' + id + '-' + key + '.webm');
}
for (const { id, pages, original } of json('content/library.json')) {
  expected.add('thumbs/' + id + '.webp');
  const prefix = 'books/' + id + '/';
  for (const key of ['pages.json', id + '.pdf']) expected.add(prefix + key);
  const timing=json(join(dir,prefix+'pages.json')).timing;
  if (timing?.length!==pages || timing.some(page=>!page.length || page.length%2)) {
    throw Error('Missing read-along timing for '+id);
  }
  for (let n = 1; n <= pages; n++) {
    const image=prefix + n + '.jpg';
    expected.add(shared[image]??image);
    expected.add(prefix + n + '.webm');
  }
  if (original) for (const key of ['phrase', 'question', 'answer']) expected.add(prefix + key + '.webm');
}
const editions = json('content/editions.json');
for (const { out } of [...pictureJobs(editions),...readerJobs(editions)]) expected.add(out.slice('public/'.length));
for (const { id, pdf, cover } of editions) {
  if (cover) expected.add('books/' + cover);
  if (pdf.url.startsWith('https://files.eric.ed.gov/')) expected.add('books/spacing/' + id + '.json');
}

const files = new Map();
function walk(folder) {
  for (const entry of readdirSync(join(dir, folder), { withFileTypes: true })) {
    const path = folder + entry.name;
    if (entry.isDirectory()) walk(path + '/');
    else if (entry.isFile()) files.set(path, statSync(join(dir, path)).size);
  }
}
walk('');
const practice=json(join(dir,'practice-media.json'));
if (!readFileSync(join(dir,'index.html'),'utf8').includes(practice.entry) || !practice.shell.includes(practice.entry)) {
  throw Error('Practice shell and deployment differ');
}
for (const path of practice.shell) {
  if (!/^assets\/[\w.-]+\.(?:css|js|woff2)$/.test(path)) throw Error('Unexpected practice asset '+path);
  expected.add(path);
}
execFileSync(process.execPath,['scripts/books/open-host.mjs','check'],{stdio:'inherit'});
const media=json(join(dir,'reading-media.json'));
const eligible=[...json('content/library.json'),...editions.filter(b=>b.pdf.document==='picture'||openEdition(b))];
if(media.entry!==practice.entry||Object.keys(media.packs).length!==eligible.length)throw Error('Book packs do not match the catalogue');
for(const b of eligible){
  const pack=media.packs[b.id];
  if(!pack||!Object.keys(pack).length)throw Error('No study pack '+b.id);
  for(const key of Object.keys(pack))if(!key.startsWith('editions/'))expected.add(key);
  if(openEdition(b)){
    const item=pack[openPdfPath(b.id)];
    if(!item||item[0]!==b.pdf.bytes||item[1]!=='sha256-'+Buffer.from(b.pdf.sha256,'hex').toString('base64'))throw Error('Unverified remote PDF '+b.id);
  }
}
console.log('Verified '+eligible.length+' book packs.');
const recordings=[...expected].filter(p=>/^(?:echo|denali\/(?:course|meanings|minute|sounds|guests|transfer))\/.+\.webm$/.test(p));
recordings.push(...focusRecordings(),...guestSupport());
if (!recordings.length || Object.keys(practice.audio).length!==recordings.length) throw Error('Incomplete practice audio manifest');
for (const path of recordings) {
  const digest='sha256-'+createHash('sha256').update(readFileSync(join(dir,path))).digest('base64');
  if (digest!==practice.audio[path]) throw Error('Mismatched recording '+path);
}
console.log('Offline practice: '+practice.shell.length+' app files, '+recordings.length+' verified recordings.');
const missing = [...expected].filter(path => !files.get(path));
if (missing.length) throw Error(missing.length + ' missing/empty site files:\n' + missing.slice(0, 30).join('\n'));
for (const book of json('content/editions.json').filter(b=>b.pdf.document==='picture')) {
  const bytes=readFileSync(join(dir,'books/pictures',book.id+'.pdf'));
  if (bytes.length!==book.pdf.bytes || createHash('sha256').update(bytes).digest('hex')!==book.pdf.sha256) {
    throw Error('Unexpected picture edition '+book.id);
  }
}
if (!files.get('books/pictures/CREDITS.md')) throw Error('Missing picture credits');
for(const sheet of ['a','b','c','d']){
  if(![...files.keys()].some(file=>file.startsWith('assets/library-print-'+sheet+'-') && file.endsWith('.webp'))){
    throw Error('Missing library jacket illustrations '+sheet);
  }
}
for (const [path,target] of Object.entries(shared)) {
  const dest=target.startsWith('art/')?target.replace(/\.jpg$/,'.webp'):target;
  if (!files.has(dest) || files.has(path)) throw Error('Invalid shared image '+path);
  if (path.startsWith('books/') && !readFileSync(join('public',path)).equals(readFileSync(join(dir,dest)))) {
    throw Error('Page image changed '+path);
  }
}
const bytes = [...files.values()].reduce((a, b) => a + b, 0);
console.log('Verified ' + expected.size + ' required paths in ' + files.size + ' files, ' + (bytes / 1e6).toFixed(1) + ' MB.');
const hostedBytes = [...files].filter(([file])=>sharedVoice(file)).reduce((n,[,size])=>n+size,0);
console.log('Pages budget after voice verification: '+((bytes-hostedBytes)/1e6).toFixed(1)+' MB');
if (bytes-hostedBytes > 1_000_000_000) throw Error('Pages build exceeds 1 GB.');
if (bytes > 1_000_000_000 && process.env.VITE_SHARED_VOICES!=='1')
  console.warn('This is a full local build. Use the verified Pages workflow for deployment.');
