import { audioKey } from './audio';
import { unitHeading } from './courseOutline';
import counts from '../content/campus-term-counts.json';

export const campusRecording = (sentence:string) => 'bu/'+audioKey('campus',sentence)+'.webm';
export const termRecording = (sentence:string) => 'terms/'+audioKey('campus-term',sentence)+'.webm';
export function termIndex(id:string,part?:string) {
  const match=part && /^term-([1-9]\d?)$/.exec(part);
  if (!match || !Object.hasOwn(counts,id)) return;
  const n=Number(match[1]);
  if (n<=counts[id as keyof typeof counts]) return n-1;
}

export const termScene=(id:string,i:number)=>'bu-'+id+'-term-'+(i+1);
export function campusUnit(id?:string,term?:number) {
  if (!id) return;
  const unit=unitHeading(id);
  if (!unit) return;
  const code=id.split('-')[0];
  const path='/course/'+code+'/'+id;
  return {unit,code,term,title:code+' · '+unit.title_th,path:term===undefined?path:path+'/term-'+(term+1)};
}

export function campusSource(scene?:string) {
  if (!scene?.startsWith('bu-')) return;
  const match=/^bu-([A-Z0-9]+-U\d+)(?:-(term-\d+))?$/.exec(scene);
  if (!match) return;
  const i=termIndex(match[1],match[2]);
  if (match[2] && i===undefined) return;
  return campusUnit(match[1],i);
}

export function campusAudio(scene:string,sentence:string) {
  const ref=campusSource(scene);
  if (ref) return ref.term===undefined?campusRecording(sentence):termRecording(sentence);
}
