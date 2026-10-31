import type { MonthSummary, Photo } from './types.js';

export const DAY_MS = 86_400_000;

export const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
export const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function startOfMonth(year: number, month1: number): number {
  return new Date(year, month1 - 1, 1).getTime();
}

export function endOfMonth(year: number, month1: number): number {
  return new Date(year, month1, 1).getTime();
}

export function monthKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function parseMonthKey(key: string): { year: number; month: number } {
  const [y, m] = key.split('-');
  return { year: Number(y), month: Number(m) };
}

export function monthLabel(key: string, long = false): string {
  const { year, month } = parseMonthKey(key);
  return `${(long ? MONTHS_LONG : MONTHS_SHORT)[month - 1]} ${year}`;
}

export function dayLabel(ms: number, now = Date.now()): string {
  const d0 = startOfDay(ms);
  const today = startOfDay(now);
  if (d0 === today) return 'Today';
  if (d0 === today - DAY_MS) return 'Yesterday';
  const d = new Date(ms);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return `${WEEKDAYS_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}${
    sameYear ? '' : ` ${d.getFullYear()}`
  }`;
}

export function timeLabel(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function fullDateLabel(ms: number): string {
  const d = new Date(ms);
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()} · ${timeLabel(ms)}`;
}

/** Video length as `m:ss`, or `h:mm:ss` past an hour. */
export function durationLabel(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000) || 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(year, month1, 0).getDate();
}

/** Group photos (already sorted newest first) into day buckets. */
export function groupByDay(
  photos: Photo[],
): { day: number; photos: Photo[] }[] {
  const out: { day: number; photos: Photo[] }[] = [];
  for (const p of photos) {
    const day = startOfDay(p.takenAt);
    const last = out[out.length - 1];
    if (last && last.day === day) last.photos.push(p);
    else out.push({ day, photos: [p] });
  }
  return out;
}

/** Derive month summaries from a photo list (mock provider, and after local edits). */
export function summarizeMonths(photos: Photo[]): MonthSummary[] {
  const map = new Map<string, MonthSummary & { newest: number }>();
  for (const p of photos) {
    const key = monthKey(p.takenAt);
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      if (p.takenAt > existing.newest) {
        existing.newest = p.takenAt;
        existing.coverUri = p.thumbUri;
      }
    } else {
      const { year, month } = parseMonthKey(key);
      map.set(key, {
        key,
        year,
        month,
        count: 1,
        coverUri: p.thumbUri,
        newest: p.takenAt,
      });
    }
  }
  return [...map.values()]
    .sort((a, b) => (a.key < b.key ? 1 : -1))
    .map(({ newest: _newest, ...m }) => m);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}

/** Group photos (already sorted newest first) into month buckets. */
export function groupByMonth(
  photos: Photo[],
): { key: string; start: number; photos: Photo[] }[] {
  const out: { key: string; start: number; photos: Photo[] }[] = [];
  for (const p of photos) {
    const key = monthKey(p.takenAt);
    const last = out[out.length - 1];
    if (last && last.key === key) last.photos.push(p);
    else {
      const { year, month } = parseMonthKey(key);
      out.push({ key, start: startOfMonth(year, month), photos: [p] });
    }
  }
  return out;
}
