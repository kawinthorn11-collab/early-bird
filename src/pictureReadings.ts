import { storyLines } from './storyTiming';

type Reading={pages:string[]; timing:number[][]; senses?:Record<number,Record<string,string>>};
const sources=import.meta.glob<Reading>('../content/picture-readings/pdf-*.json',{eager:true,import:'default'});
// Keep the publisher's folios. Page one and the final credits have no recording.
const readings=new Map<string,Reading>();
for(const [file,{pages,timing,senses}] of Object.entries(sources)){
  const id=file.slice(file.lastIndexOf('/')+1,-5);
  readings.set(id,{pages:['',...pages,''],timing:[[],...timing,[]],senses});
}

export function pictureReading(id:string) {
  return readings.get(id);
}

export function picturePage(id:string,page:number) {
  const book=readings.get(id);
  if (!book || !Number.isSafeInteger(page) || !book.timing[page-1]?.length) return;
  return {text:book.pages[page-1],timing:book.timing[page-1],src:'books/pictures/'+id+'/'+page+'.webm'};
}

export function pictureLine(id:string,page:number,sentence:string,offset?:number) {
  const recording=picturePage(id,page);
  if (!recording) return;
  const lines=storyLines(recording.text,recording.timing);
  return lines.find(l=>l.line===sentence && (offset===undefined || (offset>=l.start && offset<l.end)));
}
