// Convert a single consented take to bounded mono audio. Strip container metadata.
// Use a fresh WAV on playback. A partner's bytes are never decoded as arbitrary media.
import {CLIP_MAX,VOICE_HZ} from './coupleModel';

export function encodeSamples(samples:Float32Array){
  const n=Math.min(samples.length,CLIP_MAX/2);
  if(n<1600)throw Error('เสียงสั้นเกินไป');
  const bytes=new Uint8Array(n*2),writer=new DataView(bytes.buffer);
  for(let i=0;i<n;i++){
    const x=Math.max(-1,Math.min(1,samples[i]));
    writer.setInt16(i*2,Math.round(x*(x<0?32768:32767)),true);
  }
  let value='';
  for(let i=0;i<bytes.length;i+=8192)value+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(value);
}

export async function encodeTake(blob:Blob){
  const ac=new OfflineAudioContext(1,1,VOICE_HZ);
  const decoded=await ac.decodeAudioData(await blob.arrayBuffer());
  const renderer=new OfflineAudioContext(1,Math.max(1,Math.min(decoded.length,CLIP_MAX/2)),VOICE_HZ);
  const play=renderer.createBufferSource();
  play.buffer=decoded;play.connect(renderer.destination);
  play.start();
  return encodeSamples((await renderer.startRendering()).getChannelData(0));
}

export function asWav(pcm:string){
  if(!pcm||pcm.length>CLIP_MAX*4/3)throw Error('เสียงยาวเกินกำหนด');
  const raw=atob(pcm),n=raw.length;
  if(n<3200||n%2)throw Error('อ่านไฟล์เสียงไม่ได้');
  const bytes=new Uint8Array(n+44),v=new DataView(bytes.buffer);
  const put=(at:number,text:string)=>{for(let i=0;i<text.length;i++)bytes[at+i]=text.charCodeAt(i)};
  put(0,'RIFF');v.setUint32(4,36+n,true);put(8,'WAVEfmt ');
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
  v.setUint32(24,VOICE_HZ,true);v.setUint32(28,VOICE_HZ*2,true);
  v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,n,true);
  put(44,raw);
  return new Blob([bytes],{type:'audio/wav'});
}
