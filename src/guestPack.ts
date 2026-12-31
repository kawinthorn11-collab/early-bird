import {guestClip,guestVoices} from './guestPractice';
import sounds from '../content/voice-sounds.json';
import {rounds,shiftAudio} from './microPractice';
import {transferAudio} from './shiftAudio';
import {saveRecordings, type DrillManifest} from './drillCache';

// The speaking lab uses the same 18 short contrasts in both download types.
export const labSamples=Object.values(sounds).map(s=>'denali/sounds/'+s.word+'.webm');
export const guestReadings=rounds.flatMap(({id})=>guestVoices.map(v=>guestClip(id,v)));
export const guestExtras=rounds.flatMap(({id})=>
  (['line','answer','meaning'] as const).map(part=>shiftAudio(id,part)));
// Preserve the original 378-file pack and keep it playable during an upgrade.
export const guestCore=[...guestReadings,...guestExtras,...labSamples];
export const conversations=rounds.flatMap(({id})=>
  (['line','reply'] as const).map(part=>transferAudio(id,part)));
// Append the second voice after the 498 previously available recordings so a
// partial download always makes the prompts and first replies available first.
export const otherReplies=rounds.map(({id})=>transferAudio(id,'another'));
export const transferRecordings=[...conversations,...otherReplies];
const owned=[...guestReadings,...guestExtras,...transferRecordings];
export const guestFiles=[...guestCore,...transferRecordings];
export const coreReady=(files:Set<string>)=>guestCore.every(file=>files.has(file));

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
