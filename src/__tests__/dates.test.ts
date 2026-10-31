import { describe, expect, test } from '@rstest/core';

import {
  DAY_MS,
  dayLabel,
  daysInMonth,
  formatBytes,
  groupByDay,
  monthKey,
  monthLabel,
  summarizeMonths,
} from '../lib/dates.js';
import type { Photo } from '../lib/types.js';

const photo = (id: string, takenAt: number): Photo => ({
  id,
  uri: id,
  thumbUri: `${id}-thumb`,
  width: 1,
  height: 1,
  takenAt,
  modifiedAt: takenAt,
  isFavorite: false,
  mime: 'image/jpeg',
  sizeBytes: 1,
  albumIds: [],
  mediaType: 'image',
  durationMs: 0,
});

describe('dates', () => {
  test('monthKey and label', () => {
    const ms = new Date(2026, 9, 21, 12).getTime();
    expect(monthKey(ms)).toBe('2026-10');
    expect(monthLabel('2026-10')).toBe('Oct 2026');
    expect(monthLabel('2026-10', true)).toBe('October 2026');
  });

  test('dayLabel is relative', () => {
    const now = new Date(2026, 9, 21, 15).getTime();
    expect(dayLabel(now - 3_600_000, now)).toBe('Today');
    expect(dayLabel(now - DAY_MS, now)).toBe('Yesterday');
    expect(dayLabel(new Date(2026, 0, 5).getTime(), now)).toBe('Mon 5 Jan');
    expect(dayLabel(new Date(2025, 0, 5).getTime(), now)).toBe(
      'Sun 5 Jan 2025',
    );
  });

  test('daysInMonth handles leap years', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
  });

  test('groupByDay buckets consecutive photos', () => {
    const d = new Date(2026, 9, 21, 10).getTime();
    const groups = groupByDay([
      photo('a', d),
      photo('b', d - 1000),
      photo('c', d - DAY_MS),
    ]);
    expect(groups.map((g) => g.photos.length)).toEqual([2, 1]);
  });

  test('summarizeMonths picks the newest cover and sorts desc', () => {
    const oct = new Date(2026, 9, 10).getTime();
    const sep = new Date(2026, 8, 10).getTime();
    const months = summarizeMonths([
      photo('old', oct),
      photo('new', oct + 1000),
      photo('s', sep),
    ]);
    expect(months.map((m) => m.key)).toEqual(['2026-10', '2026-09']);
    expect(months[0]!.count).toBe(2);
    expect(months[0]!.coverUri).toBe('new-thumb');
  });

  test('formatBytes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2_500_000)).toBe('2.4 MB');
    expect(formatBytes(3.2e9)).toBe('3.0 GB');
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1023)).toBe('1023 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1_464_868)).toBe('1.4 MB');
    expect(formatBytes(52_428_800)).toBe('50 MB');
  });
});
