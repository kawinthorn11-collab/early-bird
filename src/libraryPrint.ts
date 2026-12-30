import type { Book } from './reading';

// The four sheets contain sixteen original illustrations each, in row-major order.
// Names keep the subject choices readable. Publisher covers use their own images.
const pictures=[
  'piggy', 'paycheck', 'storybook', 'lamp',
  'lake', 'trail', 'shell', 'sprout',
  'cafe', 'hotel', 'cake', 'dinner',
  'notebook', 'briefcase', 'chairs', 'denali',
  'wallet', 'bank', 'savings', 'plane',
  'compass', 'knot', 'sail', 'bridge',
  'telephone', 'letter', 'clock', 'telescope',
  'bakery', 'grocery', 'train', 'rent',
  'satellite', 'planet', 'saturn', 'rocket',
  'glacier', 'wave', 'rainbow', 'river',
  'mailbox', 'typewriter', 'palette', 'radio',
  'towels', 'cloche', 'bus', 'city',
  'soup', 'cat', 'football', 'coach',
  'heart', 'shoes', 'goat', 'meadow',
  'jump', 'brush', 'porch', 'mittens',
  'fire', 'fruit', 'cow', 'prints',
] as const;
type Picture=typeof pictures[number];

const storyArt:Record<string,Picture>={
  'pdf-supper':'soup','pdf-cat-search':'cat','pdf-soccer-star':'football','pdf-leaving-home':'coach',
  'pdf-feelings':'heart','pdf-school-clothes':'shoes','pdf-animal-sounds':'goat','pdf-weather-book':'meadow',
  'pdf-my-body':'jump','pdf-hair-styles':'brush','pdf-little-brother':'porch','pdf-two':'mittens',
  'pdf-fire-light':'fire','pdf-making-amends':'fruit','pdf-tingi':'cow','pdf-denali-tracks':'prints',
};

function selectArt(book:Book,seed:number):Picture {
  if (Object.hasOwn(storyArt,book.id)) return storyArt[book.id];
  const subject=(book.title+' '+book.pdf?.term).toLowerCase();
  const pick=(...options:Picture[])=>options[seed%options.length];
  switch(book.category){
    case 'money':
      if(/paycheck|payroll|tax|math|income|accounting|debt|calcula/.test(subject)) return 'paycheck';
      if(/card|spending|expense|payment|purchase/.test(subject)) return 'wallet';
      if(/bank|college|trade|financial service|account/.test(subject)) return 'bank';
      if(/saving|budget|goals|pension|investment/.test(subject)) return pick('piggy','savings','rent');
      if(/food|grocer|price/.test(subject)) return 'grocery';
      if(/bill|cost of living/.test(subject)) return 'rent';
      return pick('paycheck','wallet','savings','piggy','bank');
    case 'business':
      if(/social|digital|marketing|media/.test(subject))return pick('telephone','radio','grocery');
      return pick('briefcase','letter','bank','bridge','city');
    case 'academic':
      if(book.pdf?.exam)return /listen/.test(subject)?'radio':/writ/.test(subject)?'typewriter':'notebook';
      return pick('lamp','typewriter','notebook','letter');
    case 'habits':
    case 'psychology':
      if(/procrastinat/.test(subject)) return pick('clock','trail','compass');
      if(/self-esteem|belief|self-evaluation|progress/.test(subject)) return pick('sprout','trail','shell');
      if(/assertiv|communication|compliment/.test(subject)) return pick('chairs','telephone','bridge');
      if(/anxiety|anxious|tension|worry/.test(subject)) return pick('lake','sail','bridge','knot');
      if(/perfect|rules|negative/.test(subject)) return pick('knot','shell','lake');
      return pick('shell','sail','bridge','sprout','lake','plane','compass');
    case 'career':
      if(/communicat|talk|listen|speaking/.test(subject)) return pick('telephone','chairs');
      if(/interview/.test(subject)) return 'chairs';
      if(/writ|letter|email/.test(subject)) return 'letter';
      return pick('briefcase','compass','notebook');
    case 'service':
      if(/housekeep|cleaning|linen/.test(subject)) return 'towels';
      if(/room service|steward|water, madam/.test(subject)) return 'cloche';
      return /food|restaurant|beverage/.test(subject) ? 'cafe' : 'hotel';
    case 'kitchen':
      if(/dessert|pastry/.test(subject)) return 'cake';
      if(/baking|baker|grain|bread/.test(subject)) return 'bakery';
      return pick('grocery','dinner');
    case 'culture':
      if(/landsat/.test(subject)) return 'satellite';
      if(/america$|coming to america/.test(subject)) return 'city';
      return /dinner/.test(subject)?'dinner':'cake';
    case 'writing': return pick('notebook','typewriter','letter');
    case 'learning': return pick('lamp','compass','clock','notebook');
    case 'english':
      if(/post office/.test(subject)) return 'mailbox';
      if(/invitation/.test(subject)) return 'letter';
      if(/school/.test(subject)) return 'bus';
      if(/listening|improvement/.test(subject)) return 'radio';
      if(/oregon/.test(subject)) return 'river';
      if(/calling|communicat|partner/.test(subject)) return 'telephone';
      if(/market|department/.test(subject)) return 'grocery';
      if(/speed reading/.test(subject)) return 'storybook';
      return pick('storybook','lamp','notebook','plane','clock');
    case 'illustrated':
    case 'fiction':return 'storybook';
    case 'travel':
      if(book.pdf?.publisher.includes('National Park'))return pick('trail','denali','lake','compass','river');
      return /transport/.test(subject)?'train':/map/.test(subject)?'compass':'rent';
    case 'alaska': return 'denali';
    case 'nature': return pick('trail','lake','denali');
    case 'earth':
      if(/glacier|crevasse/.test(subject)) return 'glacier';
      return pick('satellite','river','planet');
    case 'ocean': return 'wave';
    case 'weather': return 'rainbow';
    case 'space':
      if(/coloring/.test(subject)) return 'palette';
      if(/mars/.test(subject)) return 'satellite';
      if(/saturn|solar system/.test(subject)) return 'saturn';
      if(/launch/.test(subject)) return 'rocket';
      return 'telescope';
    default: return 'storybook';
  }
}

function editionKindLabel(book: Book) {
  if (!book.pdf) return 'ILLUSTRATED';
  if (book.pdf.document === 'picture') return 'PICTURE BOOK';
  if (book.pdf.document === 'activity') return 'ACTIVITY';
  if (book.pdf.document === 'module') return 'WORKBOOK';
  if (book.style === 'textbook') return 'TEXTBOOK';
  if (book.style === 'magazine') return 'VISUAL MAG';
  if (book.category === 'alaska') return 'ALASKA GUIDE';
  if (book.style === 'recipe') return 'COOKBOOK';
  if (book.style === 'report') return 'REPORT';
  if (book.pages > 250) return 'REFERENCE';
  if (book.style === 'guide') return 'GUIDE';
  return 'WORKBOOK';
}

export function printDesign(book:Book) {
  const seed=parseInt(book.pdf!.sha256.slice(0,4),16);
  const index=pictures.indexOf(selectArt(book,seed));
  // The tints have independent seeds so neighbouring volumes can share a scene.
  return { kind:editionKindLabel(book), sheet:['a','b','c','d'][Math.floor(index/16)], tint:seed%3,
    position:(index%4)*100/3+'% '+(Math.floor(index/4)%4)*100/3+'%' };
}
