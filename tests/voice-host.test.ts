import assert from 'node:assert/strict';
import worker, {byteSpan} from '../voice-worker/index.js';
import {sharedVoice} from '../src/voiceFile';

for(const name of ['audio/1008t25.mp3','books/pictures/pdf-supper/3.webm','books/9101/answer.webm']) assert(sharedVoice(name));
for(const name of ['audio/focus-freq.mp3','audio/../other.mp3','books/secret/2.webm','books/9101/1.webm?user','rec2:audio/ab.mp3','speech.webm']) assert(!sharedVoice(name));
assert.deepEqual(byteSpan('bytes=-2',9),{start:7,end:8});
assert.deepEqual(byteSpan('bytes=2-',9),{start:2,end:8});
assert.deepEqual(byteSpan('bytes=0-999',9),{start:0,end:8});
assert.equal(byteSpan('bytes=-0',9),false);
assert.equal(byteSpan('bytes=10-11',9),false);
assert.equal(byteSpan('bytes=1-2,4-7',9),null);
const env={ASSETS:{fetch:async(req:Request)=>{
  assert(!req.headers.has('authorization'));assert(!new URL(req.url).search);
  return new Response(req.method==='HEAD'?null:'12345',{headers:{ETag:'"a"','Content-Length':'5'}})
}}};
for(const [method,range,status,body,ir] of [
  ['HEAD','',200,''],['GET','bytes=1-2',206,'23'],['GET','bytes=4-5',206,'5'],
  ['GET','bytes=6-',416,''],['POST','',405,''],['OPTIONS','',204,''],['GET','bytes=4-5',200,'12345','"b"'],
] as const) {
  const r=await worker.fetch(new Request('https://example.org/audio/a.mp3?x=1',{method,headers:{range,'If-Range':ir||'','authorization':'unused'}}),env);
  assert.equal(r.status,status);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'),'*');
  assert.equal(await r.text(),body);
  if(status===206) assert.equal(r.headers.get('Content-Length'),String(body.length));
}
console.log('Public voice host • bounded files, CORS, byte range and cache validators');
