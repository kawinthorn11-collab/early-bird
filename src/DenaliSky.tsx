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
    <svg className="cabin" viewBox="0 0 212 152">
      <ellipse cx="96" cy="131" rx="94" ry="11" fill="#85b699" opacity=".28"/>
      <Fir x={174} y={127} s={1.28} color="#79ae92"/><Fir x={40} y={120} s={1.53} color="#69a384"/>
      <Fir x={24} y={128} s={.88} color="#3a8069"/>
      <path d="M48 95h107v34H48z" fill="#bb774e"/>
      <path d="M76 62h9v27h-9z" fill="#865c42"/>
      <path d="m37 99 26-34h75l-20 34Z" fill="#bd3842"/>
      <path d="m103 93 33-30 26 36v30h-59Z" fill="#e6ad67"/>
      <path d="M103 101 135 64l33 37" fill="none" stroke="#8b3038" strokeWidth="8" strokeLinejoin="round"/>
      <path d="M60 109h14v12H60zm23 0h11v12H83z" fill="#ffe8a3"/>
      <path d="M125 129v-22h17v22m-10-35h6v6h-6Z" fill="#755441"/>
      <path d="M77 55c0-11-17-11-13-24s32-2 21-22" fill="none" stroke="#95b3b7" strokeWidth="5" strokeLinecap="round" opacity=".44"/>
      <Fir x={162} y={138} s={.82} color="#33715a"/><Fir x={56} y={135} s={.54} color="#33715a"/>
    </svg>
    <svg className="pond" viewBox="0 0 166 170">
      <path d="M165 83Q141 79 121 92C105 102 79 94 56 105C16 122 78 122 53 137S42 160 83 161Q123 165 170 141Z" fill="#9dd6d2"/>
      <path d="M152 103q-60 12-77 5m60 24h-24m-57 19h37m8-28h-19" fill="none" stroke="#f4fce6" strokeWidth="4" strokeLinecap="round"/>
      <path d="M0 112q17-17 43-9t50-4q23-8 32-3Q108 112 57 113Z" fill="#95bd91"/>
      <Fir x={89} y={101} s={1.12} color="#81b290"/><Fir x={57} y={110} s={1.54} color="#528f74"/><Fir x={39} y={111} s={.79} color="#79ab80"/>
    </svg>
    <svg className="copse" viewBox="0 0 112 145">
      <ellipse cx="55" cy="133" rx="43" ry="6" fill="#85b699" opacity=".36"/>
      <Fir x={33} y={130} s={1.55} color="#70a78b"/><Fir x={63} y={134} s={1.12} color="#38765c"/><Fir x={88} y={136} s={.62} color="#93bc9a"/>
    </svg>
    {[[19,9],[14,49],[75,51],[91,92],[85,12],[90,8],[24,94]].map(([x,y],i)=><i key={i} style={{left:x+'%',top:y+'%'}}/>)}
  </div>;
}
