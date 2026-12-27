import catalog from '../content/library.json';
import editions from '../content/editions.json';
import type { Book } from './reading';

export const PICTURE_BOOKS = catalog as Book[];
export const PDF_BOOKS = editions as Book[];
export const BOOKS = [...PICTURE_BOOKS, ...PDF_BOOKS];
export const findBook = (id: string) => BOOKS.find(b => b.id === id);
export const bookFile = (id: string, file: string) => import.meta.env.BASE_URL + 'books/' + id + '/' + file;
export const bookCoverUrl = (b: Book) => b.cover
  ? import.meta.env.BASE_URL + 'books/' + b.cover
  : b.pdf
    ? import.meta.env.BASE_URL + 'books/covers/' + b.id + '.webp'
    : bookFile(b.id, '0.jpg');
export const pdfUrl = (id: string) => findBook(id)?.pdf?.url ?? bookFile(id, id + '.pdf');

export const isTextbookRef = (b: Book) => !!b.pdf && b.pages > 250;
export const isMicroWarmup = (b: Book) => !b.pdf && b.words < 80;
export const isVisualMagazine = (b: Book) =>
  !!b.pdf && (
    b.style === 'magazine'
    || b.style === 'recipe'
    || b.category === 'alaska'
    || b.pdf.publisher.includes('NASA')
    || b.pdf.publisher.includes('National Park')
    || b.pdf.publisher.includes('FDIC')
    || b.pdf.publisher.includes('Consumer Financial')
  );
export const isIllustratedBook = (b: Book) => !b.pdf || isVisualMagazine(b);

// Illustrated-first shelf ordering: engaging picture books & visual magazines first,
// followed by practical guides/workbooks, micro warmups, and heavy BU reference textbooks last.
const featuredIds = [
  'pdf-download-pdf', 'pdf-astrobiology-comic-issue-1', 'pdf-denali',
  'pdf-journey-through-the-heliosph', 'pdf-hubble-focus-black-holes-int', 'pdf-kenai',
  'pdf-guardians-ozone-heroes-lowre', 'pdf-to-boldly-go-ocean-explorati', '0296',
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
