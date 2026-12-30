import { JOURNEY_BOOKS, ALTERNATE_EDITIONS, SHELF_ORDER, WORKSHOP_BOOKS, needsPublisherReader, relatedEditions, isFieldPick, isVisualMagazine, isTextbookRef, isMicroWarmup } from './bookCatalog';
import { GENRES, STYLES, type Book } from './reading';
import type { Progress } from './types';

export const sections = {
  all: 'ทั้งหมด', journey: 'มาใหม่', workshop: 'ชุดฝึก PDF', denali: 'Denali Stories', recent: 'Denali และเล่มคัดสรร', audio: 'ภาพพร้อมเสียง',
  inline: 'อ่านในเว็บได้โดยไม่ต้องเข้าสู่ระบบ', pdf: 'PDF จากผู้จัดทำ', favorite: 'เล่มโปรด', reading: 'อ่านต่อ', finished: 'อ่านจบ',
  warmup: 'เรื่องสั้น 1 นาที', reference: 'ตำราเล่มใหญ่', visual: 'คู่มือภาพ',
};
export type Shelf = keyof typeof sections;
export const shelves = Object.keys(sections) as Shelf[];
export const workshopFormats = [
  ['picture','หนังสือภาพ'], ['text','ตำรา'], ['practice','คู่มือและแบบฝึก'],
] as const;
export type WorkshopFormat = typeof workshopFormats[number][0];
export function workshopFormat(book:Book):WorkshopFormat {
  const doc=book.pdf?.document;
  return doc==='picture' || doc==='text' ? doc : 'practice';
}
export const examGroups=[
  ['exams','เตรียมสอบ'],['toeic','TOEIC'],['toeic-bridge','TOEIC Bridge'],['ielts','IELTS'],
] as const;
export type ExamGroup = typeof examGroups[number][0];
export const examFilter=(b:Book,k:ExamGroup)=>!!b.pdf?.exam && (k==='exams'||b.pdf.exam===examGroups.find(([id])=>id===k)?.[1]);
export type Filters = { exam?:ExamGroup|''; format?: WorkshopFormat | ''; q: string; genre: string; style: string; level: string; shelf: Shelf; limit: number; sort: string };
export const defaults: Filters = { exam:'', format:'', q: '', genre: '', style: '', level: '', shelf: 'all', limit: 24, sort: 'pick' };

const aliases: Partial<Record<Book['category'], string>> = {
  illustrated:'นิทานภาพ การ์ตูน หนังสือภาพ picture book illustrated',
  fiction:'นิยาย เรื่องสั้น วรรณกรรม novel short stories classic',
  habits:'พัฒนาตัวเอง นิสัย สมาธิ self improvement goals habits',
  business:'ธุรกิจ การตลาด marketing business',
  academic:'ภาษาอังกฤษวิชาการ academic english university',
  travel:'เที่ยว ท่องเที่ยว วัฒนธรรม อเมริกา america travel',
  english: 'เรียนภาษาอังกฤษ grammar ภาษาอังกฤษพื้นฐาน ไวยากรณ์',
  money: 'การเงิน การออม ธุรกิจ finance financial เงิน budget savings',
  psychology: 'จิตวิทยา psychology mind',
  service: 'ร้านอาหาร restaurant งานบริการ บริการโรงแรม hotel hospitality',
  career: 'ทำงาน อาชีพ workplace job work and travel',
  alaska: 'เดนาลี อลาสก้า อะแลสกา denali alaska',
};

function normalize(s: string) {
  return s.toLowerCase().replace(/é/g, 'e').replace(/[’'ʻ]/g, '').replace(/[^ก-๙a-z0-9]+/g, ' ').trim();
}
const editions = [...SHELF_ORDER, ...ALTERNATE_EDITIONS];
export const shelfItems = (shelf:Shelf) =>
  shelf === 'journey' ? JOURNEY_BOOKS :
  shelf === 'workshop' ? WORKSHOP_BOOKS :
  shelf === 'reading' || shelf === 'finished' || shelf === 'favorite' ? editions : SHELF_ORDER;
const index = new Map(editions.map(b => [b.id, normalize([
  b.title, ...relatedEditions(b).map(x => x.title), b.category, GENRES[b.category], b.style, STYLES[b.style], aliases[b.category], b.level,
  b.hook, b.pdf?.exam, b.pdf?.exam?'ข้อสอบ ฝึกสอบ เตรียมสอบ':'', b.pdf?.publisher, b.pdf?.author, b.pdf?.illustrator, b.pdf?.term,
  b.pdf?.document==='picture' ? 'หนังสือภาพ รูปภาพ illustrated picture book เสียง audio' : '', b.pdf ? 'pdf' : 'pdf เสียง audio ภาพ',
  b.original ? 'denali stories เดนาลี อลาสก้า early bird pig shiba husky หมู ชิบะ ฮัสกี้' : '',
].join(' '))]));

export function onShelf(b: Book, shelf: Shelf, books: Progress['books']) {
  const m = books?.[b.id];
  switch (shelf) {
    case 'journey': return b.series==='journey';
    case 'workshop': return b.series === 'workshop';
    case 'denali': return !!b.original;
    case 'recent': return !!isFieldPick(b);
    case 'audio': return !b.pdf || b.pdf.document==='picture';
    case 'inline': return !needsPublisherReader(b);
    case 'pdf': return !!b.pdf;
    case 'favorite': return !!m?.favorite;
    case 'reading': return !!m?.at && !m.finished;
    case 'finished': return !!m?.finished;
    case 'warmup': return isMicroWarmup(b);
    case 'reference': return isTextbookRef(b);
    case 'visual': return isVisualMagazine(b) && !isTextbookRef(b);
    default: return true;
  }
}

export function searchBooks(f: Filters, books: Progress['books']) {
  const query = normalize(f.q).split(' ').filter(Boolean);
  const result = shelfItems(f.shelf).filter(b =>
    (!f.level || b.level === f.level) && (!f.genre || b.category === f.genre)
      && (!f.style || b.style === f.style) && onShelf(b, f.shelf, books)
      && (f.shelf!=='journey' || !f.exam || examFilter(b,f.exam))
      && (f.shelf!=='workshop' || !f.format || workshopFormat(b)===f.format)
      && query.every(word => index.get(b.id)?.includes(word)));
  if (f.sort === 'short') result.sort((a,b) => a.words - b.words || a.pages - b.pages);
  else if (f.sort === 'title') result.sort((a,b) => a.title.localeCompare(b.title));
  else if (f.sort === 'level') result.sort((a,b) => a.level.localeCompare(b.level) || a.words - b.words);
  else if (f.shelf === 'reading' || f.shelf === 'finished') result.sort((a,b) => (books?.[b.id]?.at ?? 0) - (books?.[a.id]?.at ?? 0));
  else if (f.shelf === 'favorite') result.sort((a,b) => (books?.[b.id]?.favoriteAt ?? 0) - (books?.[a.id]?.favoriteAt ?? 0));
  return result;
}
