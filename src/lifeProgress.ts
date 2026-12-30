export type Fork=0|1;
export type LifeAttempt={uid:string;started:number;at:number;path?:Fork;turn:number;heard:number;aided?:boolean;repaired?:boolean};
export type LifeStory={mask:number;run:LifeAttempt};
export type LifeProgress=Record<string,LifeStory>;
const integer=(t:number)=>Number.isSafeInteger(t)&&t>=0;
export function validLife(raw:unknown):raw is LifeProgress{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
  const entries=Object.entries(raw as LifeProgress);
  return entries.length<=60&&entries.every(([id,story])=>{
    const r=story?.run;
    return /^[a-z][a-z-]{1,42}$/.test(id)&&id!=='constructor'&&r&&typeof r.uid==='string'
      &&/^r[a-z0-9]+-[a-z0-9]+$/.test(r.uid)&&r.uid.length<=52&&integer(r.started)&&integer(r.at)
      &&integer(r.heard)&&integer(story.mask)&&story.mask<=3&&integer(r.turn)&&r.turn<=3
      &&(r.turn===0?r.path===undefined:r.path===0||r.path===1)
      &&(r.aided===undefined||typeof r.aided==='boolean')&&(r.repaired===undefined||typeof r.repaired==='boolean');
  });
}
export function joinLife(a:LifeProgress={},b:LifeProgress={}):LifeProgress{
  const out:LifeProgress={};
  for(const key of [...new Set([...Object.keys(a),...Object.keys(b)])].sort()){
    const left=a[key],right=b[key];
    if(!left||!right){out[key]=left??right;continue}
    const [winner]=[left.run,right.run].sort((x,y)=>y.started-x.started||y.uid.localeCompare(x.uid)||y.turn-x.turn||y.at-x.at||
      Number(y.repaired??false)-Number(x.repaired??false)||y.heard-x.heard||Number(y.path??-1)-Number(x.path??-1)||Number(y.aided??false)-Number(x.aided??false));
    out[key]={mask:left.mask|right.mask,run:winner};
  }
  return out;
}
