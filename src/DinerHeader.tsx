import type {CSSProperties,ReactNode} from 'react';
import {Companion} from './Companion';
import {practiceUrl} from './drillCache';

// CSS custom property URLs resolve against the compiled stylesheet under assets/.
const dinerArt=()=>({
  '--diner-day':'url("'+practiceUrl('camp/rooms/diner.webp')+'")',
  '--diner-night':'url("'+practiceUrl('camp/rooms/diner-night.webp')+'")',
} as CSSProperties);

export function DinerHeader({children,pose='listen'}:{children:ReactNode;pose?:'listen'|'read'|'win'}){
  return <header className="listening-room" style={dinerArt()}>
    <div>{children}</div><Companion pose={pose} size={115}/>
  </header>;
}
