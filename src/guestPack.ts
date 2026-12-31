import {guestClip,guestVoices} from './guestPractice';
import sounds from '../content/voice-sounds.json';
import {rounds,shiftAudio} from './microPractice';
import {saveRecordings, type DrillManifest} from './drillCache';

// The speaking lab uses the same 18 short contrasts in both download types.
export const labSamples=Object.values(sounds).map(s=>'denali/sounds/'+s.word+'.webm');
export const guestReadings=rounds.flatMap(({id})=>guestVoices.map(v=>guestClip(id,v)));
export const guestExtras=rounds.flatMap(({id})=>
  (['line','answer','meaning'] as const).map(part=>shiftAudio(id,part)));
const owned=[...guestReadings,...guestExtras];
export const guestFiles=[...owned,...labSamples];
export const hasGuestFiles=(files:Set<string>)=>owned.some(file=>files.has(file));
export const storedGuests=(files:Set<string>)=>hasGuestFiles(files)?guestFiles.filter(f=>files.has(f)):[];
export function removableGuests(files:Set<string>,keepExamples:boolean){
  return (keepExamples?owned:guestFiles).filter(file=>files.has(file));
}
export const packSize=guestFiles.length;

// Batches are atomic. A failed transfer can be resumed without losing earlier batches.
// Only the public readings in the lesson catalogue can enter this download.
export async function keepGuestAudio(
  cache:Pick<Cache,'addAll'>, files:Set<string>, audio:DrillManifest['audio'],
  report:(completed:number)=>void, signal:AbortSignal, url?:(file:string)=>string,
){
  const missing=guestFiles.filter(file=>!files.has(file));
  let count=packSize-missing.length;
  report(count);
  for(let i=0;i<missing.length;i+=12){
    if(signal.aborted)return;
    const batch=missing.slice(i,i+12);
    await saveRecordings(cache,batch,audio,url);
    count+=batch.length;
    report(count);
  }
}
