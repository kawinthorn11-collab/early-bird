// Static release of intact, credited PDFs whose terms allow educational distribution.
// Run with Node 22.18+ or 24. Stage outside the repository. No sign-in, cookies, or private files.
import {readFileSync,copyFileSync,writeFileSync,mkdirSync,existsSync,constants} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {openEdition,openPdfPath} from '../../src/openEdition.ts';

const [mode,source,target]=process.argv.slice(2);
const load=path=>JSON.parse(readFileSync(path,'utf8'));
const digest=data=>createHash('sha256').update(data).digest('hex');
const entries=load('content/editions.json').filter(b=>b.pdf.collection).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const credits=entries.map(b=>{
  if(!openEdition(b))throw Error('Check the rights record for '+b.id);
  const {source,url,author,year,rights,publisher,license,bytes,sha256,collection}=b.pdf;
  return {file:openPdfPath(b.id),title:b.title,author,publisher,source,url,year,rights,license,collection,bytes,sha256};
});
if(!credits.length||new Set(credits.map(c=>c.sha256)).size!==entries.length)throw Error('Check the edition list');
const license=JSON.stringify({notice:'Early Bird. Noncommercial educational reading. Unmodified PDFs. All original credits, notices, licenses and exceptions apply. See each source for details.',credits},null,2)+'\n';
const release={sha256:digest(license),count:credits.length,bytes:credits.reduce((s,b)=>s+b.bytes,0)};
const name='early-bird-shelf-'+release.sha256.slice(0,10);
console.log(name,JSON.stringify(release));
if(mode==='describe')process.exit();
if(mode==='stage'){
  if(!source||!target||existsSync(target)||resolve(target).startsWith(process.cwd()+'/'))throw Error('Use stage <verified pdf cache> <new external directory>');
  const assets=join(target,'static');
  mkdirSync(join(assets,'editions'),{recursive:true});
  for(const b of entries){
    const file=join(source,b.id+'.pdf');
    const content=readFileSync(file);
    if(content.length!==b.pdf.bytes||digest(content)!==b.pdf.sha256||content.toString('ascii',0,5)!=='%PDF-')throw Error('Wrong file '+b.id);
    copyFileSync(file,join(assets,openPdfPath(b.id)),constants.COPYFILE_FICLONE);
  }
  writeFileSync(join(assets,'credits.json'),license);
  writeFileSync(join(assets,'release.json'),JSON.stringify(release));
  writeFileSync(join(assets,'_headers'),'/*\n  Access-Control-Allow-Origin: *\n  Access-Control-Expose-Headers: Content-Length, Accept-Ranges, Content-Range, ETag\n  Cross-Origin-Resource-Policy: cross-origin\n  Cache-Control: public, max-age=31536000, immutable\n  X-Content-Type-Options: nosniff\n  X-Robots-Tag: noindex\n');
  writeFileSync(join(target,'wrangler.toml'),'name = "'+name+'"\ncompatibility_date = "2026-11-01"\nworkers_dev = true\npreview_urls = false\n[assets]\ndirectory = "./static"\nnot_found_handling = "none"\nhtml_handling = "none"\n');
  console.log('Ready',target);process.exit();
}
const config=load('content/open-host.json');
if(!config.origin.startsWith('https://'+name+'.')||!/^https:\/\/early-bird-shelf-[a-f0-9]{10}\.[a-z0-9-]+\.workers\.dev$/.test(config.origin)||
   Object.keys(release).some(k=>config[k]!==release[k]))throw Error('Unverified release or credits changed. Stage and verify a fresh release.');
if(mode==='check')process.exit();
if(!['verify','verify-all'].includes(mode))throw Error('Use describe, stage, check, verify, or verify-all');
const pathUrl=file=>config.origin+'/'+file;
async function fetchChecked(file,check) {
  let err;
  for(let attempt=0;attempt<4;attempt++){
    try{
      const r=await fetch(pathUrl(file),{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(120000),headers:{Origin:'https://kawinthorn11-collab.github.io'}});
      if(!r.ok||r.headers.get('Access-Control-Allow-Origin')!=='*')throw Error('HTTP/CORS '+r.status);
      await check(r);
      return;
    }catch(e){err=e;if(attempt<3)await new Promise(ok=>setTimeout(ok,1000*(attempt+1)))}
  }
  throw Error(file+': '+err);
}
await fetchChecked('credits.json',async r=>{if(digest(await r.text())!==release.sha256)throw Error('Changed credits')});
await fetchChecked('release.json',async r=>{if(JSON.stringify(await r.json())!==JSON.stringify(release))throw Error('Remote release differs')});
const queue=mode==='verify-all'?credits.slice():[...new Set(credits.map(c=>c.collection))].map(group=>credits.filter(c=>c.collection===group).sort((a,b)=>a.bytes-b.bytes)[0]);
let count=0,size=0;
const verify=async()=>{
  for(let b;(b=queue.shift());){
    await fetchChecked(b.file,async r=>{
      if(!/application\/pdf/i.test(r.headers.get('Content-Type')??''))throw Error('Wrong MIME');
      const hash=createHash('sha256');
      let bytes=0;
      for await(const chunk of r.body){bytes+=chunk.length;hash.update(chunk)}
      if(bytes!==b.bytes||hash.digest('hex')!==b.sha256)throw Error('Different PDF');
    });
    size+=b.bytes;
    if(++count%20===0)console.log('Verified',count,size);
  }
};
await Promise.all([verify(),verify()]);
console.log('Verified public PDFs',count,size);
