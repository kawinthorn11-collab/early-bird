import { Icon } from './Icon';
import { go } from './ui';

export function CourseTabs({active, week}:{active:'map'|'videos'|'roles'|'find';week?:number}) {
  const suffix=week?'/'+week:'';
  return <nav className="way-toggle" aria-label="มุมมองบทเรียน">
    <button aria-pressed={active==='map'} onClick={()=>go('/path'+suffix)}><Icon name="trail" size={18}/> แผนที่</button>
    <button aria-pressed={active==='videos'} onClick={()=>go('/path/videos')}><Icon name="play" size={16}/> คลิป</button>
    <button aria-pressed={active==='roles'} onClick={()=>go('/path/roles')}><Icon name="speech" size={17}/> สวมบท</button>
    <button aria-pressed={active==='find'} onClick={()=>go('/path/find'+suffix)}><Icon name="search" size={17}/> ค้นหา</button>
  </nav>;
}
