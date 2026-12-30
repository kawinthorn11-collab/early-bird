// Only originals and reviewed editions with explicit educational or open rights are eligible for offline study.
import {openEdition,openPdfPath} from '../src/openEdition.ts';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {readerJobs} from './tts/reader-jobs.mjs';
const json=path=>JSON.parse(readFileSync(path,'utf8'));
export function writeBookMedia(dir,bundle) {
  const practice=json(join(dir,'practice-media.json'));
  const names=new Set(['Library','Reader','PdfSpread','Words','MemoryPage','ListeningLibrary','StoryQueue','BookRoom','ReadAlong']);
  const common=new Set(['books/meanings.json','books/english-plus.json','books/reading-index.json']);
  for(const name of ['pig','shiba','husky'])for(const pose of ['hello','read','listen','win']){
    for(const prefix of ['camp','thumbs'])common.add(prefix+'/'+name+'-'+pose+'.webp');
  }
  const add=name=>{
    if(common.has(name)||practice.shell.includes(name))return;
    common.add(name);
    const c=bundle[name];
    if(c?.type==='chunk'){
      for(const path of c.imports)add(path);
      for(const path of c.viteMetadata?.importedCss??[])add(path);
    }
  };
  for(const c of Object.values(bundle)){
    if(/^assets\/library-print-[abcd]-[\w-]+\.webp$/.test(c.fileName))add(c.fileName);
    if(c.type==='chunk'&&names.has(c.name)||c.fileName.endsWith('.mjs')&&c.fileName.includes('pdf.worker.min'))add(c.fileName);
  }
  for(const folder of ['standard_fonts','wasm'])for(const name of readdirSync(join(dir,'pdfjs',folder)))add('pdfjs/'+folder+'/'+name);
  for(const name of ['Library','Reader','PdfSpread']){
    if(![...common,...practice.shell].some(k=>bundle[k]?.name===name))throw Error('No offline reader for '+name);
  }
  if(![...common].some(k=>k.includes('pdf.worker.min')))throw Error('Missing PDF worker');
  const aliases=json('content/shared-illustrations.json');
  function list(files){
    const media={};
    for(const file of files){
      const buf=readFileSync(join(dir,file));
      media[file]=[buf.length,'sha256-'+createHash('sha256').update(buf).digest('base64')];
    }
    return media;
  }
  const packs={};
  for(const b of json('content/library.json')){
    const prefix='books/'+b.id+'/';
    const files=[prefix+'pages.json',prefix+b.id+'.pdf','thumbs/'+b.id+'.webp'];
    for(let i=1;i<=b.pages;i++){
      const jpg=prefix+i+'.jpg';files.push(aliases[jpg]??jpg,prefix+i+'.webm');
    }
    if(b.original)for(const file of ['phrase','answer','question'])files.push(prefix+file+'.webm');
    packs[b.id]=list(files);
  }
  for(const b of json('content/editions.json').filter(b=>b.pdf.document==='picture')){
    if(!b.pdf.license||!b.pdf.author||!b.pdf.illustrator)throw Error('No permission record for '+b.id);
    const prefix='books/pictures/'+b.id;
    const files=[prefix+'.pdf',...readerJobs([b]).map(f=>f.out.slice('public/'.length))];
    for(let i=2;i<b.pages;i++)files.push(prefix+'/'+i+'.webm');
    packs[b.id]=list(files);
  }
  for(const b of json('content/editions.json').filter(b=>b.pdf.collection)){
    if(!openEdition(b))throw Error('Unapproved edition '+b.id);
    const files=readerJobs([b]).map(f=>f.out.slice('public/'.length));
    if(b.cover)files.push('books/'+b.cover);
    packs[b.id]={
      [openPdfPath(b.id)]:[b.pdf.bytes,'sha256-'+Buffer.from(b.pdf.sha256,'hex').toString('base64')],
      ...list(files),
    };
  }
  writeFileSync(join(dir,'reading-media.json'),JSON.stringify({entry:practice.entry,common:list(common),packs}));
}
