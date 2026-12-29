import { audioKey } from './audio';
import { listeningGap } from './listeningRounds';

export const echoFile=(text:string)=>'echo/'+audioKey('echo',text)+'.webm';

export function speakingTime(seconds:number) {
  const ms=Number.isFinite(seconds) && seconds>0 ? seconds*1000 : 1700;
  return Math.min(5200, Math.max(1600, Math.round(ms*1.2+300)));
}

/** Leave a full turn after the final phrase as well. Nothing is recorded. */
export async function echoSequence(
  signal:AbortSignal,
  count:number,
  play:(index:number)=>Promise<number>,
  repeat:(index:number,ms:number)=>void,
  pause=listeningGap,
) {
  for (let i=0; i<count; i++) {
    if (signal.aborted) return;
    const seconds=await play(i);
    if (signal.aborted) return;
    const ms=speakingTime(seconds);
    repeat(i,ms);
    await pause(signal,ms);
  }
}
