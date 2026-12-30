export const normalize=(line:string)=>line.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/’/g,"'").replace(/[^a-z0-9']+/g,' ').trim();
export function arrange(list:string[],seed:string){
  const items=[...new Set(list.filter(Boolean))];
  let r=Array.from(seed).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,5);
  for(let i=items.length-1;i>0;i--){r=(Math.imul(r,1664525)+1013904223)>>>0;const j=r%(i+1);[items[i],items[j]]=[items[j],items[i]]}
  return items;
}
