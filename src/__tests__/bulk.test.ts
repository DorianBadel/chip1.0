import { beforeEach, describe, expect, test } from '@rstest/core';

import { DAY_MS } from '../lib/dates.js';
import { createMockProvider, setProvider } from '../lib/provider/index.js';
import {
  _resetStore,
  boot,
  getState,
  moveManyToAlbum,
  moveManyToDefault,
  restoreMany,
  setFavoriteMany,
  shiftPhotoDates,
  stageTrashMany,
  updateSettings,
} from '../lib/store.js';

function looseIds(n: number): string[] {
  return Object.values(getState().photos)
    .filter((p) => p.albumIds.length === 0)
    .slice(0, n)
    .map((p) => p.id);
}

describe('bulk actions', () => {
  beforeEach(async () => {
    _resetStore();
    setProvider(createMockProvider({ count: 60, seed: 3 }));
    updateSettings({ confirmEmptyTrash: false });
    await boot();
  });

  test('staging many photos is undone in one tap', () => {
    const ids = looseIds(3);
    stageTrashMany(ids);
    expect(getState().trash).toEqual(expect.arrayContaining(ids));
    expect(getState().toast?.text).toBe('Moved 3 photos to trash');
    getState().toast?.action?.onTap();
    expect(getState().trash).toEqual([]);
  });

  test('restoring many leaves the rest staged', () => {
    const ids = looseIds(3);
    stageTrashMany(ids);
    restoreMany(ids.slice(0, 2));
    expect(getState().trash).toEqual([ids[2]]);
  });

  test('favoriting many skips ones already set and rolls back failures', async () => {
    const provider = createMockProvider({ count: 60, seed: 3 });
    setProvider(provider);
    const ids = looseIds(3);
    const calls: string[] = [];
    provider.setFavorite = (id) => {
      calls.push(id);
      return id === ids[1]
        ? Promise.reject(new Error('no'))
        : Promise.resolve();
    };
    await setFavoriteMany(ids, true);
    const s = getState();
    expect(s.photos[ids[0]!]!.isFavorite).toBe(true);
    expect(s.photos[ids[1]!]!.isFavorite).toBe(false);
    expect(s.photos[ids[2]!]!.isFavorite).toBe(true);
    expect(s.toast?.text).toBe('Could not update 1 photo');
    calls.length = 0;
    await setFavoriteMany(ids, true);
    expect(calls).toEqual([ids[1]]);
  });

  test('moving many into an album is one native call and undoes back', async () => {
    const provider = createMockProvider({ count: 60, seed: 3 });
    setProvider(provider);
    const calls: string[][] = [];
    const add = provider.addToAlbum.bind(provider);
    provider.addToAlbum = (ids, albumId) => {
      calls.push(ids);
      return add(ids, albumId);
    };
    const [a] = getState().albums;
    const ids = looseIds(4);
    const before = a!.count;
    await moveManyToAlbum(ids, a!.id);
    expect(calls).toEqual([ids]);
    let s = getState();
    for (const id of ids) expect(s.photos[id]!.albumIds).toEqual([a!.id]);
    expect(s.albums.find((x) => x.id === a!.id)!.count).toBe(before + 4);
    expect(s.recentAlbums[0]).toBe(a!.id);
    expect(s.toast?.text).toContain('Moved 4 photos to');
    s.toast?.action?.onTap();
    await new Promise((r) => setTimeout(r, 50));
    s = getState();
    for (const id of ids) expect(s.photos[id]!.albumIds).toEqual([]);
    expect(s.albums.find((x) => x.id === a!.id)!.count).toBe(before);
  });

  test('moving many out of different albums empties each of them', async () => {
    const [a, b] = getState().albums;
    const ids = looseIds(4);
    await moveManyToAlbum(ids.slice(0, 2), a!.id);
    await moveManyToAlbum(ids.slice(2), b!.id);
    const countA = getState().albums.find((x) => x.id === a!.id)!.count;
    const countB = getState().albums.find((x) => x.id === b!.id)!.count;
    await moveManyToDefault(ids);
    const s = getState();
    for (const id of ids) expect(s.photos[id]!.albumIds).toEqual([]);
    expect(s.albums.find((x) => x.id === a!.id)!.count).toBe(countA - 2);
    expect(s.albums.find((x) => x.id === b!.id)!.count).toBe(countB - 2);
  });

  test('a failed bulk album move rolls back', async () => {
    const provider = createMockProvider({ count: 60, seed: 3 });
    provider.addToAlbum = () => Promise.reject(new Error('declined'));
    setProvider(provider);
    const ids = looseIds(2);
    await moveManyToAlbum(ids, getState().albums[0]!.id);
    for (const id of ids) expect(getState().photos[id]!.albumIds).toEqual([]);
    expect(getState().toast?.text).toContain('declined');
  });

  test('shifting dates keeps the spacing and undoes', async () => {
    const ids = looseIds(3);
    const before = ids.map((id) => getState().photos[id]!.takenAt);
    expect(await shiftPhotoDates(ids, 2 * DAY_MS)).toBe(true);
    expect(ids.map((id) => getState().photos[id]!.takenAt)).toEqual(
      before.map((t) => t + 2 * DAY_MS),
    );
    expect(getState().stats.dated).toBe(3);
    getState().toast?.action?.onTap();
    await new Promise((r) => setTimeout(r, 50));
    expect(ids.map((id) => getState().photos[id]!.takenAt)).toEqual(before);
  });
});
