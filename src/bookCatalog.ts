import catalog from '../content/library.json';
import type { Book } from './reading';

export const BOOKS = catalog as Book[];
export const findBook = (id: string) => BOOKS.find(b => b.id === id);
export const bookFile = (id: string, file: string) => import.meta.env.BASE_URL + 'books/' + id + '/' + file;
export const pdfUrl = (id: string) => bookFile(id, id + '.pdf');
