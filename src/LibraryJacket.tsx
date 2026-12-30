import type { Book } from './reading';
import type { printDesign } from './libraryPrint';

const spines: Partial<Record<Book['category'], string>> = {
  habits:'GROWTH', academic:'STUDY', illustrated:'PICTURES', fiction:'FICTION', business:'BUSINESS',
  people: 'PEOPLE', animals: 'ANIMALS', play: 'PLAY', home: 'DAILY LIFE',
  english: 'ENGLISH', psychology: 'MIND', money: 'FINANCE', writing: 'WRITING', learning: 'STUDY',
  career: 'CAREER', alaska: 'ALASKA', service: 'SERVICE', kitchen: 'KITCHEN',
  nature: 'NATURE', travel: 'TRAVEL', space: 'SPACE', earth: 'EARTH', weather: 'WEATHER', ocean: 'OCEAN', flight: 'FLIGHT', culture: 'CULTURE',
};

export function LibraryJacket({book,design}:{book: Pick<Book,'title'|'category'>;design: ReturnType<typeof printDesign>}) {
  const { tint, sheet, position } = design;
  const imprint = spines[book.category] ?? 'ENGLISH';
  const length=book.title.length;
  return (
    <span className={`bound-cover bound-${book.category} bound-tint-${tint}`} lang="en">
      <span className="bound-imprint">{imprint}</span>
      <span className={'bound-title' + (length>51 ? ' is-longest' : length>32 ? ' is-long' : '')}>{book.title.replace(/ [•·] /g,': ')}</span>
      <span className={'bound-art bound-art-'+sheet} style={{backgroundPosition:position}}/>
      <span className="bound-kind">{design.kind}</span>
    </span>
  );
}
