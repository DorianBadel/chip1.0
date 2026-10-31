import { describe, expect, test } from '@rstest/core';

import { fold, matchAlbums } from '../lib/albumMatch.js';
import type { Album } from '../lib/types.js';

const album = (id: string, title: string): Album => ({
  id,
  title,
  count: 0,
  kind: 'user',
});

const albums = [
  album('1', 'Weekend trip'),
  album('2', 'Trips'),
  album('3', 'Hrana i piće'),
  album('4', 'Strip club receipts'),
  album('5', 'Trip'),
];

const titles = (q: string) => matchAlbums(albums, q).map((a) => a.title);

describe('album matching', () => {
  test('an empty query keeps every album in order', () => {
    expect(matchAlbums(albums, '  ')).toEqual(albums);
  });

  test('exact, then prefix, then word prefix, then anywhere', () => {
    expect(titles('trip')).toEqual([
      'Trip',
      'Trips',
      'Weekend trip',
      'Strip club receipts',
    ]);
  });

  test('ignores case and accents', () => {
    expect(fold('  Piće ')).toBe('pice');
    expect(titles('PICE')).toEqual(['Hrana i piće']);
    expect(fold('Đurđevak')).toBe('durdevak');
  });

  test('no match returns nothing', () => {
    expect(titles('zzz')).toEqual([]);
  });
});
