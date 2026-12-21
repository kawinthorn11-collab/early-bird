import catalog from '../content/library.json';
import editions from '../content/editions.json';
import type { Book } from './reading';

export const PICTURE_BOOKS = catalog as Book[];
export const PDF_BOOKS = editions as Book[];
export const BOOKS = [...PICTURE_BOOKS, ...PDF_BOOKS];
export const findBook = (id: string) => BOOKS.find(b => b.id === id);
export const bookFile = (id: string, file: string) => import.meta.env.BASE_URL + 'books/' + id + '/' + file;
export const pdfUrl = (id: string) => findBook(id)?.pdf?.url ?? bookFile(id, id + '.pdf');

// Keep picture stories and publisher editions interleaved even as their counts change.
const featured = ['pdf-home-school', 'pdf-attention', 'pdf-savings', PICTURE_BOOKS[0].id,
  'pdf-more-water', 'pdf-denali', 'pdf-procrastination', 'pdf-co-op', 'pdf-tenses',
  'pdf-academic-writing', 'pdf-learn-online', 'pdf-social-psychology'];
const boundary = (n: number) => Math.floor(n * PDF_BOOKS.length / PICTURE_BOOKS.length);
export const SHELF_ORDER = [...new Set([
  ...featured.map(findBook).filter((b): b is Book => !!b),
  ...PICTURE_BOOKS.flatMap((b, i) => [b, ...PDF_BOOKS.slice(boundary(i), boundary(i + 1))]),
])];

export const TOPIC_SHORTCUTS = [
  { key: 'english', label: 'ภาษาอังกฤษ', icon: 'book' },
  { key: 'psychology', label: 'จิตวิทยา', icon: 'heart' },
  { key: 'money', label: 'การเงิน', icon: 'coin' },
] as const;
