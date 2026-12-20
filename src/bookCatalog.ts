import catalog from '../content/library.json';
import editions from '../content/editions.json';
import type { Book } from './reading';

export const PICTURE_BOOKS = catalog as Book[];
export const PDF_BOOKS = editions as Book[];
export const BOOKS = [...PICTURE_BOOKS, ...PDF_BOOKS];
export const findBook = (id: string) => BOOKS.find(b => b.id === id);
export const bookFile = (id: string, file: string) => import.meta.env.BASE_URL + 'books/' + id + '/' + file;
export const pdfUrl = (id: string) => findBook(id)?.pdf?.url ?? bookFile(id, id + '.pdf');
