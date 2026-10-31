import type { Album } from './types.js';

/** Lower-case and strip accents, so "piv" finds "Pivo" and "pice" finds "Piće". */
export function fold(s: string): string {
  const lower = s.trim().toLowerCase();
  const bare =
    typeof lower.normalize === 'function'
      ? lower.normalize('NFD').replace(/[̀-ͯ]/g, '')
      : lower;
  // NFD leaves these as single letters.
  return bare.replace(/đ/g, 'd').replace(/ł/g, 'l').replace(/ø/g, 'o');
}

/**
 * Albums whose title matches what was typed, best first: the exact title, then
 * titles starting with it, then a word starting with it, then anywhere in the
 * title. Ties keep the albums' own order. An empty query matches everything.
 */
export function matchAlbums(albums: Album[], query: string): Album[] {
  const q = fold(query);
  if (!q) return albums;
  const rank = (title: string): number => {
    const t = fold(title);
    if (t === q) return 0;
    if (t.startsWith(q)) return 1;
    if (t.split(/\s+/).some((w) => w.startsWith(q))) return 2;
    if (t.includes(q)) return 3;
    return -1;
  };
  return albums
    .map((a, i) => ({ a, i, r: rank(a.title) }))
    .filter((x) => x.r >= 0)
    .sort((x, y) => x.r - y.r || x.i - y.i)
    .map((x) => x.a);
}
