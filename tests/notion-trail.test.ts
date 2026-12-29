import assert from 'node:assert/strict';
import worker from '../worker/index.js';
import { addDays } from '../src/dates';
import campusPrompts from '../content/campus-listening.json';
import firstShift from '../content/b2/first-shift.json';
import scenes from '../content/shift.json';
import editions from '../content/editions.json';
const today = new Date(Date.now()+7*3600e3).toISOString().slice(0,10);
const origin='https://example.test';
const env={APP_ORIGINS:origin};
// Keep this suite's simulated client separate from the other Notion client in the same test Worker.
const post = (entry:object,db='example')=>worker.fetch(new Request('https://test.invalid/log',{
  method:'POST',headers:{origin,'CF-Connecting-IP':'192.0.2.41','content-type':'application/json'},body:JSON.stringify({db,token:'test',entry}),
}),env);
const event={
  key:'practice:final-3/'+today, round:2, lesson:'Reservations', date:today, kind:'ผ่านหน่วย', due:addDays(today,1), next:'Listen again',
  path:'/check/3', response:'PRIVATE RESPONSE', feeling:'😐 เฉย ๆ', note:'PRIVATE NOTE', chat:'PRIVATE CHAT', own:'PRIVATE GLOSS',
};
const prev=globalThis.fetch;
const base='https://kawinthorn11-collab.github.io/early-bird/#';
const original={'บทที่เรียน':{},'วันที่':{},'เสร็จ':{},Streak:{},'ประเภท':{select:{options:[{name:'custom'}]}},'รายละเอียด':{},'หมายเหตุ':{}};
try {
  let created:any;
  let props:any={...original};
  const calls:string[]=[];
  let patchForbidden=false;
  let pages=0;
  globalThis.fetch=async (url,init)=>{
    const path=String(url).replace('https://api.notion.com/v1','');
    calls.push((init?.method??'GET')+' '+path);
    const body=init?.body?JSON.parse(String(init.body)):{};
    assert.doesNotMatch(JSON.stringify(body), /PRIVATE/);
    if(path.endsWith('/query')){
      assert.equal(body.filter.property,'รหัสกิจกรรม');
      assert.equal(body.page_size,1);
      const key=body.filter.rich_text.equals;
      assert.equal(key,'2:'+event.key);
      if (!props['รหัสกิจกรรม']) return Response.json({message:'missing property'},{status:400});
      return Response.json({results:created?[{id:'stored'}]:[]});
    }
    if(init?.method==='GET') return Response.json({properties:props});
    if(init?.method==='PATCH') {
      if(patchForbidden)return Response.json({message:'denied'},{status:403});
      for(const k of Object.keys(original))assert.ok(!Object.hasOwn(body.properties,k),'no replacement '+k);
      props={...props,...body.properties};
      return Response.json({properties:props});
    }
    assert.equal(path,'/pages');
    pages++;
    created=body.properties;
    return Response.json({id:'stored'});
  };
  assert.equal((await post(event)).status,200);
  assert.equal(pages,1);
  assert.equal(created['ประเภท'].select.name,'ผ่านหน่วย');
  assert.equal(created['รอบเรียน'].number,2);
  assert.equal(created['รหัสกิจกรรม'].rich_text[0].text.content,'2:'+event.key);
  assert.equal(created['นัดทวน'].date.start,event.due);
  assert.equal(created['เปิดแบบฝึก'].url,base+event.path);
  assert.equal(created['ฝึกต่อ'].rich_text[0].text.content,event.next);
  assert.equal(created['ทวนแล้ว'].checkbox,false);
  assert.equal(created['หมายเหตุ'],undefined);
  assert.equal(created['ความรู้สึก'],undefined);
  assert.equal(props['ประเภท'].select.options[0].name,'custom');
  for(const k of ['นัดทวน','เปิดแบบฝึก','ทวนแล้ว','ฝึกต่อ','รอบเรียน','รหัสกิจกรรม'])assert.ok(props[k]);
  calls.length=0;
  created['ทวนแล้ว'].checkbox=true;
  assert.deepEqual(await (await post(event)).json(),{page:'stored',existing:true});
  assert.equal(pages,1);
  assert.equal(created['ทวนแล้ว'].checkbox,true);
  assert.deepEqual(calls,['POST /databases/example/query']);
  for(const path of [...firstShift.map(item=>'/path/roles/denali/'+item.key),'/path/roles/G03-1','/path/roles/T03-2','/path/roles/I46-3','/path/review','/guide/1','/guide/12','/mini/welcome','/unit/12','/ep/C01','/ep/C01/minute','/ep/V35/minute','/mock/M01','/clip/0l5c_7w-aUI','/words/review',
    '/course/GE011/GE011-U1/term-1','/course/GE011/GE011-U1/term-8',
    ...Object.keys(campusPrompts).map(id=>'/course/'+id.split('-')[0]+'/'+id),
    ...scenes.map(r=>'/mini/'+r.id),...editions.map(b=>'/read/'+b.id+'/9')]) {
    // Vary the synthetic address so this URL-allowlist test is independent of the IP rate limiter.
    created=null;
    const r=await worker.fetch(new Request('https://unit.invalid/log',{method:'POST',headers:{
      origin,'content-type':'application/json','CF-Connecting-IP':'fixture-'+path,
    },body:JSON.stringify({db:'example',token:'test',entry:{...event,path}})}),env);
    assert.equal(r.status,200,path);
    assert.equal(created['เปิดแบบฝึก'].url,base+path);
  }
  for(const path of ['/course/GE011/GE011-U1/term-9','/course/GE011/GE011-U1/term-0','/course/GE011/GE011-U1/term-01',
    '/course/GE011/GE011-U1/term-1/profile','/course/GE011/GE011-U1/term-1?note=private',
    '/course/GE011/GE011-U1?private=1','/course/GE012/GE011-U1','/course/GE011/GE011-U999','/course/GE011/GE011-U1/extra','/course/constructor/constructor',
    '/path/roles/denali/C01-1','/path/roles/denali/T03-2?text=private','/path/roles/G03-1?text=private','/path/roles/T03-4','/path/roles/G02-1/../','/path/roles/note','/ep/C01/minute?q=x','/ep/C01/minute/../','/ep/C001/minute','/path/review/../','/path/review?x=1','/read/pdf-../4','/check/13','/check/0','/read/1234?x=11','https://x.invalid/','/mini/../../','//shift/aaa']) {
    created=null;
    assert.equal((await post({...event,path,due:'2026-02-31'})).status,200);
    assert.equal(created['เปิดแบบฝึก'],undefined);
    assert.equal(created['นัดทวน'],undefined);
  }
  const before=calls.length;
  assert.equal((await post({...event,key:'bad key'})).status,400);
  assert.equal((await post(event,'../x')).status,400);
  assert.equal(calls.length,before);
  created=null;
  props={...original};
  patchForbidden=true;
  assert.equal((await post(event)).status,200);
  assert.equal(created['รอบเรียน'],undefined);
  assert.match(created['รายละเอียด'].rich_text[0].text.content,/Listen again/);
  assert.equal(created['รายละเอียด'].rich_text[1].text.link.url,base+event.path);
  const examine = ()=>worker.fetch(new Request('https://test.invalid/log-status',{
    method:'POST',headers:{origin,'CF-Connecting-IP':'192.0.2.41','content-type':'application/json'},body:JSON.stringify({db:'demo',token:'test'}),
  }),env);
  const schema:Record<string,{type:string}>={};
  const readPaths:string[]=[];
  globalThis.fetch=async (url,init)=>{
    readPaths.push(init?.method+' '+String(url).split('/databases/').pop());
    if(String(url).endsWith('/query')){
      const filter=JSON.parse(String(init?.body)).filter;
      assert.equal(filter.rich_text.equals,'system:connection-check');
      return Response.json({results:[], cursor:'private metadata'});
    }
    return Response.json({properties:schema, title:'private workspace name'});
  };
  assert.deepEqual(await (await examine()).json(),{state:'template'});
  for(const [column,type] of Object.entries({
    'บทที่เรียน':'title','วันที่':'date','เสร็จ':'checkbox',Streak:'number','ระดับ':'select',
    'เวลาที่ใช้ (นาที)':'number','คะแนนควิซ (%)':'number','วันในเส้นทาง':'number',
  })) schema[column]={type};
  assert.deepEqual(await (await examine()).json(),{state:'legacy'});
  for(const [column,type] of Object.entries({
    'รอบเรียน':'number','นัดทวน':'date','ฝึกต่อ':'rich_text','เปิดแบบฝึก':'url',
    'ทวนแล้ว':'checkbox','รหัสกิจกรรม':'rich_text','ประเภท':'select','รายละเอียด':'rich_text',
  })) schema[column]={type};
  const checked=await examine();
  assert.deepEqual(await checked.json(),{state:'ready'});
  assert.equal(checked.headers.get('Cache-Control'),'private, no-store');
  schema['นัดทวน']={type:'rich_text'};
  assert.deepEqual(await (await examine()).json(),{state:'template'});
  assert.deepEqual(readPaths,['GET demo','GET demo','GET demo','POST demo/query','GET demo']);
  const network=calls.length;
  let attempted=false;
  globalThis.fetch=async (url)=>{
    if(String(url).endsWith('/pages')) attempted=true;
    return Response.json({message:'please wait'},{status:429,headers:{'Retry-After':'9'}});
  };
  const limited=await post(event);
  assert.equal(limited.status,429);
  assert.equal(limited.headers.get('Retry-After'),'9');
  assert.equal(attempted,false);
  assert.equal(calls.length,network);
} finally { globalThis.fetch=prev; }
console.log('Notion preserves manual fields, adds only missing columns, resolves retries and permits internal exercise links');
