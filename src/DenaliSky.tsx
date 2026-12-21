import { asset } from './audio';

/** Original landscape, composed from the same spruce silhouettes on the ridge and trail. */
function Fir({ x, y, s=1, color }: { x:number; y:number; s?:number; color:string }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`} fill={color}>
    <path d="M-2 0v-15l-14 3 9-16-6 1 9-17-5 2 9-23 9 23-5-2 9 17-6-1 9 16-14-3V0Z"/>
    <path fill="#081d1e" opacity=".12" d="M0-64v49l16 3-9-16 6 1-9-17 5 2Z"/>
  </g>;
}

export function DenaliSky() {
  return <svg className="denali-sky" viewBox="0 0 420 180" aria-hidden="true" preserveAspectRatio="xMaxYMax slice">
    <defs>
      <linearGradient id="denali-sunrise" x2="0" y2="1">
        <stop stopColor="#79b9b4"/><stop offset=".58" stopColor="#ffdc9c"/><stop offset="1" stopColor="#ed9068"/>
      </linearGradient>
      <linearGradient id="denali-fade">
        <stop stopColor="#123f38"/><stop offset=".42" stopColor="#123f38" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <rect width="420" height="180" fill="url(#denali-sunrise)"/>
    <circle cx="338" cy="65" r="42" fill="#fff1bc" opacity=".24"/>
    <circle cx="338" cy="65" r="32" fill="#ffefab"/>
    <g fill="#fff6d7" opacity=".67">
      <path d="M350 55q7-9 15-7 13-13 24-3 13-2 20 9Z"/>
      <path d="M191 29q4-8 14-6 12-14 26-2 12-3 22 8Z"/>
      <path d="M296 77q9-8 20-4 4-6 11-4 5-5 11-2l13 9Z"/>
    </g>
    <path d="M3 110 87 81l31 12 27-18 53 26 31-19 65 25 37-9 14 3 47-28 12 4 25-17v120H0Z" fill="#648e8a"/>
    <path d="m78 131 78-54 11 3 31-27 12 4 11-9 25-16 13 9 10 1 20 26 9-4 38 35 39 17 45 2v62H50Z" fill="#396b6b"/>
    <path d="m96 120 60-43 11 3 31-27 12 4 11-9 25-16-6 20 3 7-23 15-27 28-3-14-38 24-13-1Z" fill="#96beb3"/>
    <path d="m156 77 11 3 31-27 12 4 11-9 25-16 13 9 10 1 20 26 9-4 38 35-40-22 2 6-21-11-18-17-4 5-9-20-18 24-9 2-26 18 11-20-15 8-19 16Z" fill="#fffae5"/>
    <path d="m196 85 29-25 5-11 16-17-9 20 2 5-17 7Z" fill="#fff4c4"/>
    <path d="m282 107-21-24-9-2-3-21-4 23-22 29 21-12 9-8Z" fill="#6f9a91"/>
    <path d="m0 129 102-24 88 7 40 12 39-18 18-6 32 7 46-15 67-10v106H0Z" fill="#28574e"/>
    <path d="M160 135c69-20 153-4 225-29l35 1v73H174Z" fill="#71afa0"/>
    <path d="m279 141 51-3m-78 14h57m-14 9 39-2m-50-30h22m-83 17 26-1m85-15 32-4" stroke="#ffecb4" strokeWidth="2" opacity=".56"/>
    <path d="M0 180v-83l90 2 51 12 43-2 102 38-84 5 75 28Z" fill="#18493f"/>
    {Array.from({length:22},(_,i)=><Fir key={i} x={180+i*5} y={118+i*1.36} s={(10+(i*31)%18)/65} color="#18493f"/>)}
    <path d="M286 180q36-31 67-28l20-10-55 2 102-34v70Z" fill="#113830"/>
    {[.44,.62,.48,.96,.72,1.4,1.17,1.74].map((s,i)=><Fir key={i} x={338+i*12} y={141-i*2} s={s} color="#113830"/>)}
    {[.75,1.37,.96,.69,1.29,.47,.66,.51].map((s,i)=><Fir key={i} x={123+i*15} y={131+i*5} s={s} color="#113830"/>)}
    <path d="M80 170q79-29 160 10H0" fill="#113830"/>
    <path d="M277 26q5-2 10 3 3-6 9-6m5-10q4 0 6 3 3-4 6-4" fill="none" stroke="#24554f" strokeWidth="2" strokeLinecap="round"/>
    <rect width="420" height="180" fill="url(#denali-fade)"/>
  </svg>;
}

export function Meadow() {
  return <div className="meadow" aria-hidden="true">
    <img alt="" loading="lazy" src={asset('denali/clearing.webp')} width="1336" height="1002"/>
  </div>;
}
