// Prepare small, stable pronunciation cues for the actual lesson vocabulary.
// Use the matching CMUdict checkout (see README). No dictionary download at runtime.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const commit='74790861f652b15e4ac49015a90074ad62a27690';
const folder=process.argv[2],dest=process.argv[3]??'content/voice-lex.json';
if(!folder)throw Error('Pass the local folder containing cmudict.dict.');
const dict=readFileSync(join(folder,'cmudict.dict'));
if(createHash('sha256').update(dict).digest('hex')!=='81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22')throw Error('Expected CMUdict '+commit);
const read=f=>JSON.parse(readFileSync(f,'utf8'));
const lines=[...read('content/shift.json'),...Object.values(read('content/b2/fieldwork.json'))];
const words=new Set(lines.flatMap(({line})=>line.toLowerCase().replaceAll('’',"'").match(/[a-z]+(?:'[a-z]+)*/g)??[]));
const entries=new Map();
for(const raw of dict.toString('utf8').split('\n')){
  const [key,...phones]=raw.split('#')[0].trim().split(/\s+/);
  const word=key.replace(/\(\d+\)$/,'');
  if(!words.has(word)||!phones.length)continue;
  const vowel=p=>/[012]$/.test(p);
  const syllables=phones.filter(vowel);
  if(!syllables.length)continue;
  const primary=syllables.findIndex(p=>p.endsWith('1'));
  const parts={
    beats:primary>=0&&syllables.length>1&&syllables.filter(p=>p.endsWith('1')).length===1?[syllables.length,primary+1].join('/'):null,
    coda:phones.slice(phones.findLastIndex(vowel)+1).join(' '),
    vowel:vowel(phones[0])?1:0,
  };
  if(!entries.has(word))entries.set(word,[]);
  entries.get(word).push(parts);
}
// Do not choose between distinct noun/verb stress patterns or optional syllables.
const stable=(variants,key)=>variants.every(v=>v[key]===variants[0][key])?variants[0][key]:null;
const lex=Object.fromEntries([...entries.keys()].sort().map(word=>{
  const values=entries.get(word);
  const coda=stable(values,'coda');
  const final=values.map(v=>v.coda.split(' ').at(-1));
  const ending=coda??(final.every(x=>x===final[0])?final[0]:null);
  return [word,[stable(values,'beats'),ending,stable(values,'vowel')]];
}));
const doc={source:'https://github.com/cmusphinx/cmudict/tree/'+commit,words:lex};
writeFileSync(dest,JSON.stringify(doc)+'\n');
console.log('CMUdict cues',entries.size,'of',words.size,'distinct tokens for',lines.length,'spoken lines.');
