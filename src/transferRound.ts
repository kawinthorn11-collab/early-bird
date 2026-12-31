import conversations from '../content/shift-transfer.json';
import {arrange} from './answerTools';
import {restaurantPhrases,guestWords} from './guestWords';
import {todayISO} from './dates';
import type {Progress} from './types';

export const encounters=restaurantPhrases.map(source=>({
  ...conversations[source.scene as keyof typeof conversations],source,
}));
const byId=new Map(encounters.map(pair=>[pair.source.scene,pair]));
export type Encounter=(typeof encounters)[number];
export type TransferResult='first'|'help'|'again';

// Only resolve IDs from the public catalogue. A deep link never supplies recording names.
export const encounter=(id?:string)=>id?byId.get(id):undefined;

export function transferOrder(p:Progress,scene?:string,day=todayISO()){
  const target=encounter(scene);
  const saved=guestWords(p,day).all.map(w=>w.scene!);
  const prioritised=new Set(saved);
  const remaining=encounters.map(c=>c.source.scene).filter(id=>!prioritised.has(id));
  const all=arrange(saved,day+'-saved').concat(arrange(remaining,day+'-more'));
  if(!target)return all;
  return [target.source.scene,...all.filter(id=>id!==target.source.scene)];
}

export function transferOptions(c:Encounter,seed:string){
  return arrange([c.reply,c.other],seed);
}
export function transferResult(c:Encounter,said:string,plays:number,read:boolean):TransferResult{
  return said!==c.reply?'again':plays===1&&!read?'first':'help';
}
export function transferSummary(results:TransferResult[]){
  const first=results.filter(x=>x==='first').length;
  const help=results.filter(x=>x==='help').length;
  return {first,help,again:results.length-first-help};
}
