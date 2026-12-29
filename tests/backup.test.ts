import assert from 'node:assert/strict';
import { backupEntries } from '../src/db';
import { PROGRESS_KEY, STUDY_ROUND, emptyProgress } from '../src/freshStart';

const p=emptyProgress();
p.xp=47;
const example = 'data:audio/webm;codecs=opus;base64,YWJj';
const envelope=(data:object)=>JSON.stringify({app:'bu-english',v:1,data});
const json=envelope({[PROGRESS_KEY]:p,'rec2:one':{__blob:example},'recmeta:2':[{id:'one'}],
  'checklist:2':{1:true},'rec:old':{__blob:example},progress:{xp:0},settings:{theme:'light'}});
const items=new Map(await backupEntries(json));
assert.deepEqual(items.get(PROGRESS_KEY),p);
assert.deepEqual(items.get('settings'),{theme:'light'});
assert.equal(await (items.get('rec2:one') as Blob).text(),'abc');
assert.ok(!items.has('rec:old') && !items.has('progress'));
const legacy=await backupEntries(envelope({progress:{...p,round:1}}));
assert.equal((legacy[0][1] as typeof p).round,STUDY_ROUND);
const second={...p,round:2,xp:1200,pet:{name:'Pepper',ate:[]}};
const prior=new Map(await backupEntries(envelope({'progress:2':second})));
assert.equal((prior.get(PROGRESS_KEY) as typeof p).xp,0);
assert.equal((prior.get(PROGRESS_KEY) as typeof p).pet?.name,'Pepper');
assert.equal(prior.has('progress:2'),false);
const mixed=new Map(await backupEntries(envelope({'progress:2':second,[PROGRESS_KEY]:p})));
assert.deepEqual(mixed.get(PROGRESS_KEY),p);
assert.equal(mixed.has('progress:2'),false);
await assert.rejects(backupEntries(envelope({'progress:2':p})));
await assert.rejects(backupEntries(envelope({'progress:4':{...p,round:4},[PROGRESS_KEY]:p})));
for(const bad of ['', '{}',envelope({}), envelope({[PROGRESS_KEY]:{...p,days:null}}),
  envelope({[PROGRESS_KEY]:{...p,round:STUDY_ROUND+1}}),
  envelope({[PROGRESS_KEY]:p,settings:false}),
  envelope({[PROGRESS_KEY]:p,'rec2:one':{__blob:'https://invalid.example/path'}}),
  envelope({[PROGRESS_KEY]:p,'rec2:one':{__blob:'data:audio/webm;base64,>>>!'}})]) {
  await assert.rejects(backupEntries(bad));
}
console.log('✓ restore validates progress, settings and embedded recordings before writing');
