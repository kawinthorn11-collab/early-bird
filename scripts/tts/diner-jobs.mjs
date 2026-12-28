// node scripts/tts/diner-jobs.mjs | ~/.cache/early-bird-tts/bin/python scripts/tts/kokoro_tts.py
import { readFileSync, mkdirSync } from 'node:fs';
const {menu, orders} = JSON.parse(readFileSync('content/diner.json','utf8'));
const guests = {pig:'will', shiba:'brian', husky:'george'};
const folder='public/denali/shift/';
mkdirSync(folder,{recursive:true});
const take=(id,voice,text)=>({voice,text,out:folder+id+'.webm'});
const jobs = Object.entries(menu).map(([id, name])=>take('diner-'+id,'liam',name+'.'));
for(const o of orders) {
  if (!/^diner-\d\d$/.test(o.id) || !guests[o.guest] || !o.line.includes(o.focus) ||
    o.tray.some(name=>!Object.hasOwn(menu,name))) throw Error('Check '+o.id);
  jobs.push(take(o.id+'-line',guests[o.guest],o.line),
    take(o.id+'-answer','liam',o.answer),take(o.id+'-meaning','chris',o.meaning));
}
const names=process.argv.slice(2);
const selected = names.length ? jobs.filter(job=>names.some(id=>job.out.endsWith('/'+id+'.webm'))) : jobs;
if (names.length && names.length!==selected.length) throw Error('Unknown or duplicate clip');
process.stdout.write(JSON.stringify(selected));
