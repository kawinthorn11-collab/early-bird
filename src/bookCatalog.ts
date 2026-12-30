import { illustrationFile } from './sharedIllustrations';
import catalog from '../content/library.json';
import editions from '../content/editions.json';
import type { Book } from './reading';

export const PICTURE_BOOKS = catalog as Book[];
const allPdfs = editions as Book[];
export const PDF_BOOKS = allPdfs.filter(b => !b.alternateOf);
export const NARRATED_BOOKS = [...PICTURE_BOOKS,...PDF_BOOKS.filter(b=>b.pdf?.document==='picture')];
export const ALTERNATE_EDITIONS = allPdfs.filter(b => b.alternateOf);
/** Keep old bookmarks, loans and word links attached to their own page numbers. */
export function relatedEditions(b: Book) {
  if (!b.pdf) return [];
  const title = b.alternateOf ?? b.id;
  return allPdfs.filter(x => x !== b && (x.alternateOf ?? x.id) === title);
}
export const BOOKS = [...PICTURE_BOOKS, ...PDF_BOOKS];
export const findBook = (id: string) => BOOKS.find(b => b.id === id) ?? ALTERNATE_EDITIONS.find(b => b.id === id);
export const bookFile = (id: string, file: string) => import.meta.env.BASE_URL + illustrationFile('books/' + id + '/' + file);
export const bookCoverUrl = (b: Book) => b.cover
  ? import.meta.env.BASE_URL + 'books/' + b.cover
  : b.pdf
    ? import.meta.env.BASE_URL + 'books/covers/' + b.id + '.webp'
    : import.meta.env.PROD ? import.meta.env.BASE_URL + 'thumbs/' + b.id + '.webp' : bookFile(b.id, '0.jpg');
export const pdfUrl = (id: string) => findBook(id)?.pdf?.url ?? bookFile(id, id + '.pdf');

// Access policies can vary between titles on the same host, including ERIC.
export function needsPublisherReader(book:Book) {
  return !!book.pdf?.prefersRelay;
}

export const isTextbookRef = (b: Book) => !!b.pdf && !['illustrated','fiction'].includes(b.category) && b.pages > 250;
export const isMicroWarmup = (b: Book) => !b.pdf && !b.original && b.words < 80;
export const isVisualMagazine = (b: Book) =>
  !!b.pdf && (
    b.pdf.document === 'picture'
    || b.category === 'illustrated'
    || b.style === 'magazine'
    || b.style === 'recipe'
    || b.category === 'alaska'
    || b.pdf.publisher.includes('NASA')
    || b.pdf.publisher.includes('National Park')
    || b.pdf.publisher.includes('FDIC')
    || b.pdf.publisher.includes('Consumer Financial')
  );
export const isIllustratedBook = (b: Book) => !b.pdf || isVisualMagazine(b);

// Illustrated-first shelf ordering: engaging picture books & visual magazines first,
// followed by practical guides/workbooks, micro warmups, and long reference textbooks last.
export const DENALI_STORIES = PICTURE_BOOKS.filter(b => b.original);
export const FIELD_EDITION = PDF_BOOKS.filter(b => b.series === 'field');
export const WORKSHOP_BOOKS = PDF_BOOKS.filter(b => b.series === 'workshop')
  .sort((a,b)=>(b.volume??1)-(a.volume??1));
// One hand-picked starting point per interest. Mix shelves so an unfiltered
// search offers a picture, an everyday exchange and a work topic immediately.
const entrances=[
  'pdf-art-ia24','pdf-talk-sas67','pdf-guest-ee10','pdf-story-ia25',
  'pdf-money-saving-this-that','pdf-study-examt1','pdf-road-park-klgo0',
  'pdf-grow-va23','pdf-mind-wa-self-compassion34','pdf-trade-ref2564',
];
const newPdfs=PDF_BOOKS.filter(b=>b.series==='journey');
const byTopic=entrances.map(id=>newPdfs.find(b=>b.id===id)!).map(first=>
  [first,...newPdfs.filter(b=>b.category===first.category&&b!==first)
    .sort((a,b)=>a.level.localeCompare(b.level)||Number(needsPublisherReader(a))-Number(needsPublisherReader(b))||a.pages-b.pages)]);
export const JOURNEY_BOOKS=Array.from({length:Math.max(...byTopic.map(row=>row.length))},(_,i)=>
  byTopic.flatMap(row=>i<row.length?[row[i]]:[])).flat();
export const JOURNEY_TOPICS=byTopic.map(row=>({key:row[0].category,count:row.length}));
export const isFieldPick = (b: Book) => b.original || b.series === 'field';
const featuredIds = [
  '9101', 'pdf-art-ia24', '9102', 'pdf-talk-sas67', '9103', 'pdf-story-ia25',
  '9104', '9105', '9106',
  'pdf-supper', 'pdf-denali-tracks', 'pdf-cat-search', 'pdf-workplace-skills',
  'pdf-lake-clark', 'pdf-speak-up', 'pdf-each-payday', 'pdf-food-beverage-esl',
  '9107', '9108', '9109', '9110', '9111', '9112',
  'pdf-living-interview', 'pdf-money-get-paid', 'pdf-arches-desert', 'pdf-yellowstone-bison', 'pdf-housekeeping-esl', 'pdf-budget-basics',
  'pdf-download-pdf', 'pdf-astrobiology-comic-issue-1', 'pdf-denali',
  'pdf-journey-through-the-heliosph', 'pdf-hubble-focus-black-holes-int', 'pdf-kenai',
  'pdf-living-restaurant', 'pdf-to-boldly-go-ocean-explorati', '0296',
  'pdf-christmas-among-crevasses-ho', '0019', 'pdf-first-flight',
];

const richPictures = PICTURE_BOOKS.filter(b => !isMicroWarmup(b));
const warmupPictures = PICTURE_BOOKS.filter(isMicroWarmup);
const visualPdfs = PDF_BOOKS.filter(b => isVisualMagazine(b) && !isTextbookRef(b));
const practicalPdfs = PDF_BOOKS.filter(b => !isVisualMagazine(b) && !isTextbookRef(b));
const refTextbooks = PDF_BOOKS.filter(isTextbookRef);

const interleavedVisual = richPictures.flatMap((pic, i) => {
  const slot = Math.floor(i * visualPdfs.length / Math.max(1, richPictures.length));
  const nextSlot = Math.floor((i + 1) * visualPdfs.length / Math.max(1, richPictures.length));
  return [pic, ...visualPdfs.slice(slot, nextSlot)];
});

export const SHELF_ORDER: Book[] = [...new Set([
  ...featuredIds.map(findBook).filter((b): b is Book => !!b),
  ...interleavedVisual,
  ...practicalPdfs,
  ...warmupPictures,
  ...refTextbooks,
  ...BOOKS,
])];

/** Curated 3-5 minute illustrated reads for the top Netflix-style carousel. */
export const ILLUSTRATED_QUICK_PICKS: Book[] = [
  ...richPictures.filter(b => b.words >= 120 && b.words <= 650).slice(0, 10),
  ...visualPdfs.filter(b => b.pages <= 24).slice(0, 6),
];

/** Curated Denali, Alaska, Hospitality & Real-Life Work-and-Travel carousel. */
const denaliOrder = [
  'pdf-denali', 'pdf-kenai', 'pdf-more-water', 'pdf-room-service', 'pdf-hotel',
  'pdf-cooking', 'pdf-savings', 'pdf-co-op', '0296', '0019', '0021', '0124',
];
export const DENALI_PACK_BOOKS: Book[] = [
  ...new Set([
    ...denaliOrder.map(findBook).filter((b): b is Book => !!b),
    ...BOOKS.filter(b => ['alaska', 'service', 'kitchen'].includes(b.category) && !isTextbookRef(b)),
  ]),
].slice(0, 14);

export const TOPIC_SHORTCUTS = [
  { key: 'english', label: 'ภาษาอังกฤษ', icon: 'book' },
  { key: 'psychology', label: 'จิตวิทยา', icon: 'heart' },
  { key: 'money', label: 'การเงิน', icon: 'coin' },
] as const;
