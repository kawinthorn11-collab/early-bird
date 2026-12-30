// Publish a separate, immutable, audio-only Workers Static Assets deployment.
// Stage from a verified public build, never the private recording directory.
import {readFileSync,writeFileSync,existsSync,mkdirSync,copyFileSync,readdirSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join,resolve} from 'node:path';
import {sharedVoice} from '../src/voiceFile.ts';

const [mode,target]=process.argv.slice(2);
if (!['pack','pages','verify','describe'].includes(mode)) throw Error('Use pack, describe, verify or pages');
const digest=createHash('sha256');
const voices=readdirSync('dist',{recursive:true}).filter(sharedVoice).sort();
let bytes=0;
for (const file of voices) {
  const data=readFileSync(join('dist',file));
  if(data.length<256 || !data.equals(readFileSync(join('public',file)))) throw Error('Invalid recording '+file);
  digest.update(file+'\n'+createHash('sha256').update(data).digest('hex')+'\n');
  bytes+=data.length;
}
const release={sha256:digest.digest('hex'),count:voices.length,bytes};
console.log(JSON.stringify(release));
if(mode==='describe')process.exit();
const config=JSON.parse(readFileSync('content/voice-host.json','utf8'));
if (Object.keys(release).some(k=>release[k]!==config[k])) throw Error('Voice release differs. Stage on a new voice host first.');
if(mode==='pack'){
  if(!target || existsSync(target) || resolve(target).startsWith(process.cwd()+'/')) throw Error('Choose a new staging directory outside the project');
  for(const f of voices){
    const path=join(target,f);
    mkdirSync(dirname(path),{recursive:true});
    copyFileSync(join('dist',f),path);
  }
  writeFileSync(join(target,'release.json'),JSON.stringify(release));
  writeFileSync(join(target,'_headers'),'/*\n  Access-Control-Allow-Origin: *\n  Access-Control-Expose-Headers: Content-Length, Content-Range, Accept-Ranges\n  Cross-Origin-Resource-Policy: cross-origin\n  Cache-Control: public, max-age=31536000, immutable\n  X-Content-Type-Options: nosniff\n  X-Robots-Tag: noindex\n');
  process.exit();
}

const get=async(path,range=false)=>{
  let response;
  for (let i=0; i<4; i++){
    try{
      response=await fetch(config.origin+'/'+path,{signal:AbortSignal.timeout(15000),headers:range?{Range:'bytes=10-49'}:{}});
      if(response.ok)return response;
    }catch{}
    await new Promise(ok=>setTimeout(ok,600*(i+1)));
  }
  throw Error('Voice host not ready '+path+' '+response?.status);
};
const remote=await (await get('release.json')).json();
if(Object.keys(release).some(k=>release[k]!==remote[k]))throw Error('Wrong voice release on host');
const buckets=['audio/','books/pictures/','books/0','books/9'];
for (const prefix of buckets) {
  const file=voices.find(v=>v.startsWith(prefix));
  if(!file)throw Error('Missing sample for '+prefix);
  const full=await get(file);
  const data=Buffer.from(await full.arrayBuffer());
  if(!data.equals(readFileSync(join('dist',file))) || full.headers.get('access-control-allow-origin')!=='*')throw Error('Mismatch/CORS '+file);
  const range=await get(file,true);
  if(range.status!==206 || !Buffer.from(await range.arrayBuffer()).equals(data.subarray(10,50)))throw Error('Seeking unavailable '+file);
}
if(mode==='pages') {
  // Run only after the full build and asset checks. Never prune an unconfigured build.
  const entry=JSON.parse(readFileSync('dist/practice-media.json','utf8')).entry;
  const html=readFileSync('dist/index.html','utf8');
  if(!html.includes(config.origin) || !readFileSync(join('dist',entry),'utf8').includes(config.origin) &&
     !readdirSync('dist/assets').filter(f=>f.endsWith('.js')).some(f=>readFileSync('dist/assets/'+f,'utf8').includes(config.origin)))
    throw Error('Local-only build, refusing to remove media');
  for(const file of voices) unlinkSync(join('dist',file));
}
console.log(mode+' passed',voices.length,'remote recordings,',bytes,'bytes');
