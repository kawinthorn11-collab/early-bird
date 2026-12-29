import { useEffect } from 'react';
import { useStore } from './store';
import { Icon } from './Icon';
import { unitHeading } from './courseOutline';
import { campusDraft, campusLabel, latestCampus } from './campusProgress';
import { listState, openFromList, scrollStudy } from './ui';
import './campus-resume.css';

export default function CampusResume() {
  const {p}=useStore();
  const id=latestCampus(p,id=>!!unitHeading(id));
  useEffect(()=>{
    const {filters,y}=listState('/',{campus:false});
    if (filters.campus && y!==undefined) {
      const frame=requestAnimationFrame(()=>scrollStudy(y));
      return ()=>cancelAnimationFrame(frame);
    }
  },[]);
  if (!id) return null;
  const draft=campusDraft(p,id)!;
  const code=id.split('-')[0];
  return <button className="camp-resume-bu" onClick={()=>openFromList('/',{campus:true},'/course/'+code+'/'+id)}>
    <Icon name="book" size={21}/>
    <span><small>เรียน BU ต่อ · {code} · {campusLabel(draft)}</small>
      <b>{unitHeading(id)?.title_th}</b></span>
    <Icon name="next" size={19}/>
  </button>;
}
