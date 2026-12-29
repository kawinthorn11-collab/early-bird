import { audioKey } from './audio';
import { unitHeading } from './courseOutline';

export const campusRecording = (sentence:string) => 'bu/'+audioKey('campus',sentence)+'.webm';

export function campusUnit(id?:string) {
  if (!id) return;
  const unit=unitHeading(id);
  if (!unit) return;
  const code=id.split('-')[0];
  return {unit,code, title:code+' · '+unit.title_th,path:'/course/'+code+'/'+id};
}

export const campusSource = (scene?:string) => scene?.startsWith('bu-')?campusUnit(scene.slice(3)):undefined;
