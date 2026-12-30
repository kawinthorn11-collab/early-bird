import type { AudioRange } from './audio';
import type { Book } from './reading';
import { pictureReading } from './pictureReadings';
import { spokenTokens, storyLines } from './storyTiming';

export type ListeningEdition = {
  id:string; author:string; illustrator?:string; rights:string; file:string; adapted?:boolean;
  pages:[line:string,from:number,to:number][][];
};
type Item={
  book:Book; edition:ListeningEdition; page:number; line:string; number:number; range:AudioRange;
};
export type StoryMatch=Item & {from:number;to:number};
type Entry=Item & {tokens:ReturnType<typeof parts>};

function parts(text:string) {
  return Array.from(text.matchAll(spokenTokens),m=>({
    value:m[0].toLowerCase().replaceAll('é','e').replace(/['’]/g,''),
    start:m.index!,end:m.index!+m[0].length,
  }));
}

// The 15 licensed picture PDFs use the same folios and cues as the reader.
// A downloaded search index cannot add a PDF URL, voice or title.
function narratedPdf(book:Book):ListeningEdition | undefined {
  const pdf=book.pdf;
  const reading=pictureReading(book.id);
  if (!reading || pdf?.document!=='picture' || !pdf.author || !pdf.rights) return;
  return {id:book.id,author:pdf.author,illustrator:pdf.illustrator,rights:pdf.rights,file:book.id+'.pdf',
    pages:reading.pages.map((text,i)=>storyLines(text,reading.timing[i]).map(
      ({line,range})=>[line,range[0],range[1]] as [string,number,number]))};
}

// Validate the edition before allowing a fetched row to select a recording.
// Build once when the search page is opened, never during normal book browsing.
export function listeningIndex(data:ListeningEdition[], books:Book[]) {
  const editions=new Map(data.map(e=>[e.id,e]));
  const rows:Entry[]=[];
  for (const book of books) {
    const ed=book.pdf ? narratedPdf(book) : editions.get(book.id);
    if (!ed || ed.pages.length!==book.pages) throw Error('Invalid listening edition');
    ed.pages.forEach((lines,i)=>{
      if (book.pdf && (i===0 || i===book.pages-1)) return;
      if (!lines.length) throw Error('Missing page');
      lines.forEach(([line,start,end],j)=>{
        if (typeof line!=='string' || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)
          || start<0 || start>=end) throw Error('Invalid listening cue');
        rows.push({book,edition:ed,page:i+1,number:j+1,line,range:[start,end],tokens:parts(line)});
      });
    });
  }
  return rows;
}

// Match whole words, not "ice" inside "nice". Preserve original typography for the highlight.
export function listeningMatches(index:Entry[],query:string,level='') {
  const words=parts(query.trim());
  const matches:StoryMatch[]=[];
  if (!words.length || /[^\x00-\x7féÉ‘’“”–—…]/.test(query)) return matches;
  for (const row of index) {
    if (level && row.book.level!==level) continue;
    const {tokens}=row;
    for (let k=0;k<=tokens.length-words.length;k++) {
      if (words[0].value!==tokens[k].value || !words.every((w,j)=>w.value===tokens[k+j].value)) continue;
      matches.push({...row,from:tokens[k].start,to:tokens[k+words.length-1].end});
      break;
    }
  }
  // Begin with our work-and-travel dialogues, then shorter, easier examples.
  matches.sort((a,b)=>Number(!!b.book.original)-Number(!!a.book.original) ||
    a.book.level.localeCompare(b.book.level) || a.line.length-b.line.length);
  // Keep every page available, but show a range of speakers and stories before refrains.
  const seen=new Set<string>(), books=new Set<string>();
  const first:StoryMatch[]=[],more:StoryMatch[]=[],refrains:StoryMatch[]=[];
  for (const m of matches) {
    const key=m.line.toLowerCase().replace(/[^a-zé0-9]+/g,' ').trim();
    if (seen.has(key)) refrains.push(m);
    else if (books.has(m.book.id)) more.push(m);
    else { books.add(m.book.id); first.push(m); }
    seen.add(key);
  }
  return first.concat(more,refrains);
}
