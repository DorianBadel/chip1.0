/**
 * Inline SVG icon set (24x24, 1.8px strokes, currentColor).
 * Rendered through the Lynx `<svg content>` element so no image assets are needed.
 */

const wrap = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const icons = {
  back: wrap('<path d="M15 5l-7 7 7 7"/>'),
  close: wrap('<path d="M6 6l12 12M18 6L6 18"/>'),
  chevron: wrap('<path d="M9 5l7 7-7 7"/>'),
  arrow: wrap('<path d="M7 17L17 7M9 7h8v8"/>'),
  arrowRight: wrap('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  trash: wrap('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  restore: wrap('<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/>'),
  album: wrap(
    '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 15l5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.5"/>',
  ),
  albumAdd: wrap(
    '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M12 9v6M9 12h6"/>',
  ),
  calendar: wrap(
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  ),
  heart: wrap(
    '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  ),
  heartFilled: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>`,
  info: wrap('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  settings: wrap(
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  ),
  check: wrap('<path d="M5 12l5 5 9-10"/>'),
  plus: wrap('<path d="M12 5v14M5 12h14"/>'),
  minus: wrap('<path d="M5 12h14"/>'),
  undo: wrap('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  grid: wrap(
    '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  ),
  clock: wrap('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  sun: wrap(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  ),
  sparkle: wrap('<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>'),
  play: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"/></svg>`,
  pause: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg>`,
  share: wrap(
    '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  ),
  up: wrap('<path d="M12 19V5M5 12l7-7 7 7"/>'),
  down: wrap('<path d="M12 5v14M19 12l-7 7-7-7"/>'),
  lock: wrap(
    '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  ),
  warning: wrap('<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17h.01"/>'),
  /* Album icons: extra pictograms an album can wear on the viewer's bottom bar. */
  star: wrap(
    '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  ),
  bolt: wrap('<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>'),
  leaf: wrap(
    '<path d="M5 19C5 10 10 5 20 4c-1 10-6 15-15 15z"/><path d="M5 19l8-8"/>',
  ),
  home: wrap('<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>'),
  plane: wrap('<path d="M3 13l18-8-6 16-3-7z"/><path d="M12 14l9-9"/>'),
  camera: wrap(
    '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  ),
  music: wrap(
    '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  ),
  gift: wrap(
    '<rect x="4" y="9" width="16" height="11"/><path d="M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6 .9 6-1.5S14 5 12 9"/>',
  ),
  flag: wrap('<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>'),
  bookmark: wrap('<path d="M6 3h12v18l-6-4-6 4z"/>'),
  cup: wrap(
    '<path d="M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v2M12 3v2"/>',
  ),
  mountain: wrap('<path d="M2 20l7-12 4 6 3-4 6 10z"/>'),
  pin: wrap(
    '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  ),
  briefcase: wrap(
    '<rect x="3" y="7" width="18" height="13" rx="1"/><path d="M9 7V4h6v3M3 13h18"/>',
  ),
  chat: wrap('<path d="M4 5h16v11H9l-5 4z"/>'),
  download: wrap('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  phone: wrap(
    '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
  ),
  paw: wrap(
    '<circle cx="6" cy="10" r="1.8"/><circle cx="10" cy="6" r="1.8"/><circle cx="14" cy="6" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12 11c-3 0-5.5 3.5-5.5 6 0 2 2 2.5 5.5 2.5s5.5-.5 5.5-2.5c0-2.5-2.5-6-5.5-6z"/>',
  ),
  car: wrap(
    '<path d="M3 16v-4l2.5-5h13l2.5 5v4z"/><path d="M3 12h18"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/>',
  ),
  people: wrap(
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  ),
  beer: wrap(
    '<path d="M5 8h10v12H5z"/><path d="M15 11h2.5a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H15M8.5 11v6M11.5 11v6"/><path d="M5 8a2.5 2.5 0 0 1 2.5-4 3 3 0 0 1 5 0A2.5 2.5 0 0 1 15 8"/>',
  ),
  wine: wrap('<path d="M8 3h8v5a4 4 0 0 1-8 0z"/><path d="M12 12v8M8 21h8"/>'),
  food: wrap(
    '<path d="M5 3v5a2 2 0 0 0 4 0V3M7 3v18"/><path d="M17 21V3c-2 1.5-3 4-3 7v3h3"/>',
  ),
  pizza: wrap(
    '<path d="M12 21L3 6a14 14 0 0 1 18 0z"/><circle cx="10" cy="9.5" r="1"/><circle cx="14" cy="12.5" r="1"/>',
  ),
  cake: wrap(
    '<path d="M4 21h16v-8H4z"/><path d="M4 16c2 1.5 4 1.5 5.3 0 1.4 1.5 4 1.5 5.4 0 1.3 1.5 3.3 1.5 5.3 0M12 13V9M12 6.5V5"/>',
  ),
  ball: wrap(
    '<circle cx="12" cy="12" r="9"/><path d="M12 8l3.5 2.5-1.3 4H9.8l-1.3-4zM12 8V3.5M15.5 10.5l4.5-1.5M14.2 14.5l2.8 4M9.8 14.5l-2.8 4M8.5 10.5L4 9"/>',
  ),
  bike: wrap(
    '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-8h5l3 8M10 8l2 8H6M14 5h2.5"/>',
  ),
  gym: wrap('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>'),
  book: wrap(
    '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
  ),
  film: wrap(
    '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
  ),
  game: wrap(
    '<path d="M6 8h12a4 4 0 0 1 4 4v1a4 4 0 0 1-7 2.6H9A4 4 0 0 1 2 13v-1a4 4 0 0 1 4-4z"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="16" cy="11.5" r=".8"/><circle cx="18" cy="13.5" r=".8"/>',
  ),
  palette: wrap(
    '<path d="M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5S14 15 15 15h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  ),
  tree: wrap('<path d="M12 3l6 8h-3l4 6H5l4-6H6z"/><path d="M12 17v4"/>'),
  snow: wrap(
    '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
  ),
  fire: wrap(
    '<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-1.5-2-1.5-3C7 9.5 6 12 6 15a6 6 0 0 0 6 6z"/>',
  ),
  moon: wrap('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  globe: wrap(
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"/>',
  ),
  city: wrap(
    '<path d="M3 21h18M5 21V8h6v13M11 21V3h8v18M8 11v.01M8 14v.01M8 17v.01M14 7h2M14 11h2M14 15h2"/>',
  ),
  boat: wrap('<path d="M3 15l2 5h14l2-5zM12 15V3l6 9h-6"/>'),
  train: wrap(
    '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M9 21l1-4M15 21l-1-4"/><circle cx="9" cy="13.5" r=".8"/><circle cx="15" cy="13.5" r=".8"/>',
  ),
  baby: wrap(
    '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="11" r=".8"/><circle cx="15" cy="11" r=".8"/><path d="M9.5 15a3.5 3.5 0 0 0 5 0M12 3a2 2 0 0 0 0 4"/>',
  ),
  bag: wrap('<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2"/>'),
  medical: wrap('<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'),
  grad: wrap('<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v6"/>'),
};

export type IconName = keyof typeof icons;

/** Icons an album can pick from, grouped loosely. Order is the picker's order. */
export const ALBUM_ICONS: IconName[] = [
  // people & life
  'people',
  'heart',
  'baby',
  'paw',
  'home',
  'gift',
  'cake',
  // food & drink
  'food',
  'pizza',
  'cup',
  'beer',
  'wine',
  // places & travel
  'plane',
  'car',
  'train',
  'boat',
  'bike',
  'pin',
  'globe',
  'city',
  // nature & seasons
  'mountain',
  'tree',
  'leaf',
  'sun',
  'snow',
  'fire',
  'moon',
  // hobbies
  'ball',
  'gym',
  'music',
  'film',
  'game',
  'palette',
  'book',
  'camera',
  // work & admin
  'briefcase',
  'grad',
  'medical',
  'bag',
  'bookmark',
  'calendar',
  'lock',
  // phone stuff
  'phone',
  'chat',
  'download',
  // generic
  'album',
  'star',
  'sparkle',
  'bolt',
  'flag',
];

/**
 * Album-name word starts (English and Croatian) that suggest an icon. First match wins,
 * so narrower groups come before broader ones.
 */
const NAME_ICONS: Array<[IconName, string[]]> = [
  ['phone', ['screenshot', 'snimk', 'screen']],
  [
    'chat',
    ['whatsapp', 'telegram', 'viber', 'messenger', 'signal', 'chat', 'discord'],
  ],
  ['download', ['download', 'preuzet', 'preuzim']],
  ['pin', ['pins', 'pinterest', 'map', 'karta', 'lokacij', 'location']],
  [
    'camera',
    [
      'camera',
      'kamera',
      'dcim',
      'sony',
      'canon',
      'nikon',
      'fuji',
      'gopro',
      'dslr',
      'foto',
      'photo',
      'instagram',
      'snapchat',
    ],
  ],
  ['beer', ['beer', 'pivo', 'piva', 'pub', 'bar', 'brewery', 'pivovar', 'cug']],
  ['wine', ['wine', 'vino', 'vina', 'cocktail', 'koktel', 'drink']],
  ['pizza', ['pizz']],
  [
    'cake',
    ['cake', 'torta', 'torte', 'kolač', 'kolac', 'dessert', 'desert', 'slatk'],
  ],
  [
    'food',
    [
      'food',
      'hrana',
      'hrane',
      'jelo',
      'jela',
      'recipe',
      'recept',
      'restoran',
      'restaurant',
      'kuhanj',
      'cooking',
      'dinner',
      'lunch',
      'ručak',
      'rucak',
      'brunch',
    ],
  ],
  ['cup', ['coffee', 'kava', 'kave', 'cafe', 'kafić', 'kafic', 'tea', 'čaj']],
  [
    'gift',
    [
      'birthday',
      'christmas',
      'party',
      'rođendan',
      'rodjendan',
      'božić',
      'bozic',
      'zabav',
      'proslav',
      'gift',
      'poklon',
    ],
  ],
  ['baby', ['baby', 'beba', 'bebe', 'kid', 'djec', 'dijete', 'klinc']],
  [
    'paw',
    [
      'pet',
      'dog',
      'cat',
      'ljubim',
      'pas',
      'psi',
      'mačk',
      'mack',
      'maca',
      'vet',
    ],
  ],
  [
    'people',
    [
      'friend',
      'family',
      'people',
      'prijatelj',
      'obitelj',
      'ekipa',
      'društvo',
      'drustvo',
      'selfie',
    ],
  ],
  [
    'heart',
    [
      'love',
      'wedding',
      'ljubav',
      'vjenčanj',
      'vjencanj',
      'cura',
      'dečko',
      'decko',
    ],
  ],
  [
    'plane',
    [
      'trip',
      'travel',
      'holiday',
      'vacation',
      'putovanj',
      'izlet',
      'ljetovanj',
      'odmor',
      'flight',
    ],
  ],
  [
    'boat',
    ['boat', 'brod', 'sail', 'jedren', 'cruise', 'krstarenj', 'otok', 'island'],
  ],
  ['train', ['train', 'vlak', 'metro', 'interrail']],
  ['bike', ['bike', 'bicikl', 'cycling']],
  ['car', ['car', 'auto', 'motor', 'roadtrip']],
  [
    'city',
    [
      'city',
      'grad',
      'zagreb',
      'split',
      'rijeka',
      'osijek',
      'zadar',
      'london',
      'paris',
      'pariz',
      'rome',
      'rim',
      'beč',
      'bec',
      'vienna',
      'berlin',
      'urban',
      'architect',
      'arhitekt',
    ],
  ],
  ['globe', ['world', 'svijet', 'abroad', 'inozem', 'erasmus']],
  ['snow', ['snow', 'snijeg', 'winter', 'zima', 'ski', 'skij']],
  ['mountain', ['mountain', 'hik', 'planin']],
  [
    'sun',
    ['beach', 'summer', 'plaž', 'plaz', 'more', 'ljeto', 'sunset', 'zalazak'],
  ],
  ['tree', ['forest', 'šuma', 'suma', 'tree']],
  [
    'leaf',
    [
      'nature',
      'garden',
      'park',
      'priroda',
      'vrt',
      'cvijeć',
      'cvijec',
      'flower',
      'plant',
      'biljk',
    ],
  ],
  [
    'fire',
    ['fire', 'vatra', 'roštilj', 'rostilj', 'bbq', 'grill', 'camp', 'kamp'],
  ],
  [
    'moon',
    ['night', 'noć', 'noc', 'club', 'klub', 'izlaz', 'stars', 'zvijezd'],
  ],
  [
    'ball',
    [
      'sport',
      'football',
      'nogomet',
      'soccer',
      'basket',
      'košark',
      'kosark',
      'tennis',
      'tenis',
      'utakmic',
      'match',
      'padel',
      'odbojk',
    ],
  ],
  [
    'gym',
    [
      'gym',
      'fitness',
      'workout',
      'teretan',
      'trening',
      'training',
      'dance',
      'ples',
      'bachata',
      'salsa',
      'kizomb',
      'tango',
    ],
  ],
  [
    'music',
    ['music', 'concert', 'festival', 'glazb', 'koncert', 'gig', 'svirk'],
  ],
  [
    'film',
    [
      'video',
      'film',
      'movie',
      'kino',
      'cinema',
      'serij',
      'series',
      'reel',
      'tiktok',
    ],
  ],
  [
    'game',
    [
      'game',
      'gaming',
      'igr',
      'playstation',
      'xbox',
      'steam',
      'nintendo',
      'dnd',
    ],
  ],
  [
    'palette',
    [
      'art',
      'drawing',
      'crtež',
      'crtez',
      'umjetn',
      'design',
      'dizajn',
      'paint',
      'wallpaper',
      'pozadin',
      'midjourney',
      'illustration',
      'ilustracij',
      'inspo',
      'inspiration',
      'inspiracij',
    ],
  ],
  [
    'book',
    [
      'book',
      'knjig',
      'read',
      'čitanj',
      'citanj',
      'study',
      'učenj',
      'ucenj',
      'notes',
      'bilješk',
      'biljesk',
    ],
  ],
  [
    'grad',
    [
      'school',
      'škola',
      'skola',
      'faks',
      'college',
      'university',
      'graduation',
      'diplom',
      'matura',
    ],
  ],
  [
    'medical',
    [
      'medical',
      'health',
      'zdravlj',
      'doktor',
      'doctor',
      'bolnic',
      'hospital',
      'xray',
      'rendgen',
      'nalaz',
    ],
  ],
  [
    'bag',
    [
      'shop',
      'kupovin',
      'fashion',
      'moda',
      'outfit',
      'odjeć',
      'odjec',
      'clothes',
      'style',
      'stil',
    ],
  ],
  [
    'home',
    [
      'home',
      'house',
      'kuća',
      'kuca',
      'stan',
      'dom',
      'apartment',
      'interior',
      'interijer',
    ],
  ],
  [
    'briefcase',
    ['work', 'office', 'job', 'posao', 'ured', 'business', 'biznis'],
  ],
  [
    'bookmark',
    [
      'doc',
      'receipt',
      'dokument',
      'račun',
      'racun',
      'scan',
      'skeni',
      'saved',
      'spremljen',
    ],
  ],
  ['star', ['best', 'favo', 'top', 'najbolj']],
];

/** An album's icon until the user picks one: a match for its name, else "random" but stable for its id. */
export function defaultAlbumIcon(albumId: string, title = ''): IconName {
  const words = title.toLowerCase().split(/[^a-z0-9À-ɏ]+/);
  for (const [icon, stems] of NAME_ICONS)
    if (words.some((w) => stems.some((s) => w.startsWith(s)))) return icon;
  let h = 0;
  for (let i = 0; i < albumId.length; i++)
    h = (Math.imul(h, 31) + albumId.charCodeAt(i)) >>> 0;
  return ALBUM_ICONS[h % ALBUM_ICONS.length]!;
}

/** The Chip mark: a potato chip in two strokes — ruffled outline and a fold line. */
export const CHIP_LOGO = wrap(
  '<path d="M7 6c2-2 3 0 5-1s3-2 5 0 3 5 2.5 8-1.5 5.5-4.5 7-6 0-8-2S3 12.5 4 10s1.5-2.5 3-4Z"/><path d="M9.5 9c2 2 3.5 5 4 9"/>',
);
