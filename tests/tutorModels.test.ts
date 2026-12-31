import {Readable} from 'node:stream';
import assert from 'node:assert/strict';
import {tutor,tutorModelsFor} from '../server/api.mjs';

const keys=['TUTOR_FAST_MODELS','TUTOR_MODELS','TUTOR_WEEKLY_MODELS'];
const env=keys.map(k=>process.env[k]),original=globalThis.fetch;
const lightning='nvidia/nvidia/nemotron-3.5-lightning-30b-a3b';
const superModel='nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b';
try{
  for(const key of keys)delete process.env[key];
  assert.deepEqual(tutorModelsFor('fast'),[lightning,superModel]);
  assert.deepEqual(tutorModelsFor('meaning'),[lightning,superModel]);
  assert.deepEqual(tutorModelsFor('coach'),[superModel,lightning]);
  assert.deepEqual(tutorModelsFor('weekly'),[superModel]);
  const requests:string[]=[];
  globalThis.fetch=async(_url,init)=>{
    const job=JSON.parse(String(init?.body));
    requests.push(job.model);
    assert.equal(job.chat_template_kwargs.enable_thinking,false);
    if(requests.length===1)return new Response('Unavailable',{status:503});
    const part=(content:string)=>'data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\n';
    return new Response(part('Could you ')+part('repeat that?')+'data: [DONE]\n\n');
  };
  const body=Readable.from([Buffer.from(JSON.stringify({task:'fast',messages:[{role:'user',content:'One example please.'}]}))]);
  const headers=new Headers(),pieces:string[]=[];
  const response={statusCode:0,setHeader:(k:string,v:string)=>headers.set(k,v),write:(part:string)=>pieces.push(part),end:()=>{}};
  await tutor(body,response);
  assert.equal(response.statusCode,200);
  assert.deepEqual(requests,[lightning,superModel]);
  assert.equal(headers.get('x-tutor-model'),superModel);
  assert.equal(pieces.join(''),'Could you repeat that?');
  process.env.TUTOR_MODELS='nvidia/test-override';
  process.env.TUTOR_FAST_MODELS='nvidia/short-override,nvidia/short-override';
  assert.deepEqual(tutorModelsFor('coach'),['nvidia/test-override']);
  assert.deepEqual(tutorModelsFor('meaning'),['nvidia/short-override','nvidia/test-override']);
}finally{
  globalThis.fetch=original;
  keys.forEach((k,i)=>{if(env[i]===undefined)delete process.env[k];else process.env[k]=env[i]});
}
console.log('NIM tutor · streaming and model fallback with custom configuration passed');
