import type {Evidence} from './journey';

export const guestVoices=['us','uk','brisk'] as const;
export type GuestVoice=typeof guestVoices[number];
export const guestLabels={us:'อเมริกัน',uk:'อังกฤษ',brisk:'อเมริกันเร็ว'} as const;
export const isGuestVoice=(s:unknown):s is GuestVoice=>typeof s==='string'&&Object.hasOwn(guestLabels,s);
export const guestClip=(id:string,voice:GuestVoice)=>'denali/guests/'+id+'-'+voice+'.webm';
const unassisted=(row:Evidence)=>row.ok&&row.help==='first';
type Heard=Evidence&{guest:GuestVoice};

// Count only the first full listening encounter for a situation that day. An
// alternate reading after the answer is practice, never another test.
export function guestReport(history:Evidence[],day:string){
  const seen=new Set<string>();
  const rows=history.filter((e):e is Heard=>e.kind==='day'&&e.skill==='listen'&&
    e.day<=day&&isGuestVoice(e.guest)&&/^scene:[a-z0-9-]+$/.test(e.topic)&&e.help!=='self'&&e.help!=='skip')
    .sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id))
    .filter(e=>{
      const key=e.day+'/'+e.topic;
      if(seen.has(key))return false;
      seen.add(key);
      return true;
    });
  const stats=guestVoices.map(voice=>{
    const matches=rows.filter(row=>row.guest===voice);
    const right=matches.filter(unassisted).length;
    return {voice,n:matches.length,right,used:matches.filter(e=>e.help!=='first').length,
      pct:matches.length?Math.round(100*right/matches.length):null,
      situations:new Set(matches.map(e=>e.topic)).size};
  });
  // A few clips are too little evidence to label an accent. This only picks
  // the next practice recording, and a fast take is its own category.
  const enough=stats.every(s=>s.n>=4&&s.situations>=3);
  const ranked=stats.slice().sort((a,b)=>a.right/(a.n||1)-b.right/(b.n||1));
  const focus=enough&&ranked[0].right/ranked[0].n<.75&&
    ranked[2].right/ranked[2].n-ranked[0].right/ranked[0].n>=.2?ranked[0].voice:undefined;
  const lastByScene=new Map<string,Heard>();
  for(const row of rows)lastByScene.set(row.topic,row);
  const open=[...lastByScene.values()].filter(e=>e.day<day&&!unassisted(e)).sort((a,b)=>a.at-b.at);
  const retry=open[0]?.topic.slice('scene:'.length);
  const last=rows.at(-1)?.guest;
  return {stats,focus,retry,open:open.length,enough,last,n:rows.length,situations:lastByScene.size};
}
export type GuestReport=ReturnType<typeof guestReport>;

export function guestSequence(report:GuestReport,count:number,force?:GuestVoice){
  const used=report.stats.map(s=>({...s}));
  const sequence:GuestVoice[]=[];
  for(let i=0;i<count;i++){
    const last=sequence.at(-1)??report.last;
    const candidates=used.filter(s=>s.voice!==last).sort((a,b)=>a.n-b.n);
    const chosen=force??(report.focus&&last!==report.focus?report.focus:candidates[0].voice);
    sequence.push(chosen);
    used.find(s=>s.voice===chosen)!.n++;
  }
  return sequence;
}
