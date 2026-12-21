// The rendered PDF stays untouched. This is the optional, selectable listening text.
export function readingBlocks(lines: string, book: string) {
  const cleaned=lines.split(/\r?\n/).map(raw=>raw.replace(/[-_]{6,}/g, ' ').trim()).filter(Boolean);
  // Duplicated title layers, folios and long horizontal rules otherwise get read aloud.
  const body=cleaned.map((line,i)=>{
    if (i===cleaned.length-1 && (/^\d{1,4}$/.test(line) || /^.+\s[|•]\s*\d{1,4}$/.test(line))) return '';
    const heading=i===0 && (/^([A-Z][A-Z '-]{3,})\s+\1$/.test(line) ||
      cleaned.at(-1)?.startsWith(line+' | '));
    if (heading) line=line.replace(/^([A-Z][A-Z '-]{3,})\s+\1$/, '$1');
    if (book==='pdf-home-school') line=line.replace(/\bHernameisNiki\b/g,'Her name is Niki');
    if (heading && line.length<60 && /[a-zA-Z]$/.test(line) && /^[A-Z]/.test(cleaned[1] ?? '')) line+='.';
    return line;
  }).join('\n').replace(/([a-z])-\s*\n\s*([a-z])/gi,'$1$2').replace(/\s+/g,' ')
    .replace(/\s+([,.!?])/g,'$1').trim();

  const sentences = typeof Intl.Segmenter==='function'
    ? Array.from(new Intl.Segmenter('en',{granularity:'sentence'}).segment(body),x=>x.segment)
    : body.split(/(?<=[.!?])\s+/);
  const blocks:string[]=[];
  let chunk='';
  for(const text of sentences){
    const sentence = text.trim();
    if(!sentence)continue;
    if(chunk && chunk.length+sentence.length>430){blocks.push(chunk);chunk='';}
    // Tables and scans may have no sentence boundaries.
    for(const word of sentence.split(' ')){
      if(chunk && chunk.length+word.length>430){blocks.push(chunk);chunk='';}
      chunk+= (chunk?' ':'')+word;
    }
  }
  if(chunk)blocks.push(chunk);
  return blocks;
}
