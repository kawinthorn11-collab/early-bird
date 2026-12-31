// Fit a short, known English line to a second recording on the device.
// The path locates a playback window only. It cannot grade phonemes or fluency.
const sampleRate=16000,hop=160,width=400,fft=512,bands=18;
const hann=Float32Array.from({length:width},(_,n)=>.5-.5*Math.cos(2*Math.PI*n/(width-1)));
const rev=Int16Array.from({length:fft},(_,n)=>{
  let flip=0;
  for(let i=fft;i>1;i>>=1){flip=(flip<<1)|(n&1);n>>=1}
  return flip;
});
const cos=Float32Array.from({length:fft/2},(_,n)=>Math.cos(-2*Math.PI*n/fft));
const sin=Float32Array.from({length:fft/2},(_,n)=>Math.sin(-2*Math.PI*n/fft));
const bins=Array.from({length:bands+2},(_,i)=>Math.round(fft/sampleRate*700*(Math.pow(1+7550/700,i/(bands+1))-1)));
function spectrum(samples:Float32Array,offset:number,re:Float32Array,im:Float32Array){
  re.fill(0);im.fill(0);
  let energy=0;
  for(let i=0;i<width;i++){
    const x=samples[i+offset];
    re[rev[i]]=(x-.957*(samples[i+offset-1]??0))*hann[i];
    energy+=x*x;
  }
  for(let n=2;n<=fft;n*=2){
    const half=n/2;
    for(let start=0;start<fft;start+=n){
      for(let k=0;k<half;k++){
        const a=start+k,b=a+half,t=k*fft/n;
        const r=cos[t]*re[b]-sin[t]*im[b],j=sin[t]*re[b]+cos[t]*im[b];
        re[b]=re[a]-r;im[b]=im[a]-j;
        re[a]+=r;im[a]+=j;
      }
    }
  }
  for(let k=1;k<fft/2;k++)re[k]=re[k]*re[k]+im[k]*im[k];
  const bank=new Float32Array(bands);
  for(let b=0;b<bands;b++){
    const left=bins[b],center=bins[b+1],right=bins[b+2];
    let value=0;
    for(let k=left+1;k<=center;k++)value+=re[k]*(k-left)/(center-left);
    for(let k=center+1;k<right;k++)value+=re[k]*(right-k)/(right-center);
    bank[b]=Math.log(1e-7+value/(right-left));
  }
  return {bank,rms:Math.sqrt(energy/width)};
}

function frames(samples:Float32Array){
  if(samples.length<sampleRate*.35||samples.length>sampleRate*46)return;
  const re=new Float32Array(fft),im=new Float32Array(fft),rows=[];
  for(let i=0;i+width<=samples.length;i+=hop)rows.push(spectrum(samples,i,re,im));
  const levels=rows.map(r=>r.rms).sort((a,b)=>a-b);
  const peak=levels[Math.floor(levels.length*.96)],floor=levels[Math.floor(levels.length*.14)];
  if(!Number.isFinite(peak)||peak<.002||floor>peak*.58)return;
  const cutoff=Math.max(.001,Math.min(peak*.27,floor*2.5),peak*.052);
  const on=rows.map(r=>r.rms>=cutoff),active=on.map((v,i)=>!!(v&&(on[i-1]||on[i+1])));
  const start=active.findIndex(Boolean),end=active.lastIndexOf(true);
  if(end-start<20)return;
  const center=new Float32Array(bands);
  let n=0;
  for(let i=start;i<=end;i++)if(active[i]){
    for(let b=0;b<bands;b++)center[b]+=rows[i].bank[b];
    n++;
  }
  if(n<16)return;
  const cols=rows.slice(start,end+1).map(({bank},i)=>{
    if(!active[i+start])return null;
    let mean=0,norm=1e-8;
    for(let k=0;k<bands;k++){bank[k]-=center[k]/n;mean+=bank[k]}
    for(let k=0;k<bands;k++){bank[k]-=mean/bands;norm+=bank[k]**2}
    for(let k=0;k<bands;k++)bank[k]/=Math.sqrt(norm);
    return bank;
  });
  return {cols,start,active};
}
function cost(a:Float32Array|null,b:Float32Array|null){
  if(!a||!b)return a===b ? .02 : 1.05;
  let dot=0;
  for(let k=0;k<a.length;k++)dot+=a[k]*b[k];
  return Math.max(0,1-dot);
}

export type ClipMap={path:number[];difference:number[];active:boolean[];from:number;mean:number};
export function matchRecording(reference:Float32Array,take:Float32Array):ClipMap|null{
  const a=frames(reference),b=frames(take);
  if(!a||!b)return null;
  const n=a.cols.length,m=b.cols.length;
  if(n*m>3_000_000||m/n>2.45||m/n<.47)return null;
  // Banded dynamic time warping, with a modest penalty for slowing or skipping frames.
  const trace=new Uint8Array(n*m),limit=Math.ceil(m*.25)+12;
  let prev=new Float32Array(m+1).fill(Infinity),here=prev.slice();
  prev[0]=0;
  for(let i=0;i<n;i++){
    here.fill(Infinity);
    const base=Math.floor(m*i/n);
    for(let j=Math.max(0,base-limit);j<Math.min(m,base+limit+1);j++){
      const left=here[j]+.13,up=prev[j+1]+.13;
      let best=prev[j],mode=0;
      if(up<best){best=up;mode=1}
      if(left<best){best=left;mode=2}
      trace[i*m+j]=mode;
      here[j+1]=best+cost(a.cols[i],b.cols[j]);
    }
    [prev,here]=[here,prev];
  }
  if(!Number.isFinite(prev[m]))return null;
  const path:number[]=[],difference:number[]=[];
  let i=n-1,j=m-1,sum=0,voiced=0;
  while(i>=0&&j>=0){
    const d=cost(a.cols[i],b.cols[j]);
    if(a.cols[i]&&b.cols[j]){sum+=d;voiced++}
    const step=trace[i*m+j];
    if(step!==2){path[i]=b.start+j+1;difference[i]=d;i--}
    if(step!==1)j--;
  }
  const mean=sum/voiced;
  // Large bends can force a superficially similar sound from an unrelated
  // sentence into the window. Penalise the average displacement from a
  // constant-rate take, after trimming silence and normalising both lengths.
  const drift=path.reduce((sum,y,x)=>sum+Math.abs((y-b.start-1)/(m-1)-x/(n-1)),0)/n;
  if(voiced<.56*Math.min(n,m)||!Number.isFinite(mean+drift)||mean+drift>.36)return null;
  return {path,difference,active:b.active,from:a.start+1,mean};
}
export function mappedExcerpt(map:ClipMap|null,range:readonly [number,number]){
  if(!map||!Number.isSafeInteger(range[0])||!Number.isSafeInteger(range[1])||range[0]<0)return null;
  const {path,from,difference,active}=map;
  const first=Math.max(0,range[0]-from),last=Math.min(path.length-1,range[1]-from);
  if(last<=first+5)return null;
  const length=last-first,measured=path[last]-path[first];
  if(measured<Math.max(6,.4*length)||measured>length*2.9)return null;
  let error=0,gap=0,longest=0,audible=0;
  for(let i=first;i<=last;i++)error+=difference[i];
  if(error/(length+1)>.69)return null;
  for(let i=path[first];i<path[last];i++){
    if(active[i])audible++;
    gap=active[i]?0:gap+1;
    longest=Math.max(longest,gap);
  }
  if(audible<Math.max(5,measured*.27))return null;
  return {from:Math.max(0,path[first]-7),end:Math.min(active.length,path[last]+7),silence:longest};
}
