import type {Book} from './reading';

// Only reviewed, unchanged editions can be distributed with study packs.
// A public link or a guest being able to read a PDF does not grant permission to copy it.
export const OPEN_LIMIT=25*1024*1024;
export function openEdition(b:Book) {
  const f=b.pdf;
  if(!f?.collection || f.directOnly || !f.source || !f.author || !f.rights || !f.url.startsWith('https://') ||
     f.bytes>OPEN_LIMIT || !Number.isSafeInteger(f.bytes) || f.bytes<10000 || !/^[a-f0-9]{64}$/.test(f.sha256) ||
     b.series!=='journey' || !/^pdf-[a-z0-9-]{1,62}$/.test(b.id))return false;
  const url=new URL(f.url);
  if(url.search||url.hash||url.username||url.password||url.port||!url.pathname.toLowerCase().endsWith('.pdf'))return false;
  switch(f.collection){
    case 'classic':return url.hostname==='archive.org' && url.pathname.startsWith('/download/') &&
      f.source.startsWith('https://archive.org/details/') && !!f.year && f.year>=1800 && f.year<1926 &&
      f.rights.includes('Public domain in the United States');
    case 'halifax':return url.hostname==='saisia.ca' && f.publisher==='Halifax Immigrant Learning Centre' &&
      f.year===2007 && f.rights.includes('Reproducible for educational use only');
    case 'westcoast':return url.hostname==='thewestcoastreader.com' && f.author==='Joan Acosta' &&
      f.license==='https://creativecommons.org/licenses/by-nc-nd/2.5/ca/';
    case 'open':return url.hostname==='openlibrary-repo.ecampusontario.ca' &&
      /^https:\/\/creativecommons\.org\/licenses\/by(?:-nc)?(?:-sa|-nd)?\/[1-4]\.[05]\/(?:[a-z]{2}\/)?$/i.test(f.license??'');
    default:return false;
  }
}
export const openPdfPath=(id:string)=>'editions/'+id+'.pdf';
