import { beforeEach, describe, expect, test } from '@rstest/core';

import { monthKey } from '../lib/dates.js';
import { createMockProvider, setProvider } from '../lib/provider/index.js';
import {
  _resetStore,
  albumIcon,
  boot,
  type Collection,
  deleteAlbum,
  emptyTrash,
  getState,
  loadCollection,
  moveToAlbum,
  moveToDefault,
  restore,
  setAlbumIcon,
  setPhotoDate,
  sharePhotos,
  showAllAlbums,
  shownWith,
  stageTrash,
  stillListed,
  toggleAlbumShown,
  updateSettings,
} from '../lib/store.js';
import { defaultAlbumIcon } from '../ui/icons.js';

describe('store', () => {
  beforeEach(async () => {
    _resetStore();
    setProvider(createMockProvider({ count: 60, seed: 3 }));
    updateSettings({ confirmEmptyTrash: false });
    await boot();
  });

  test('boot loads months, albums and recent photos', () => {
    const s = getState();
    expect(s.booted).toBe(true);
    expect(s.permission).toBe('granted');
    expect(s.months.length).toBeGreaterThan(0);
    expect(s.albums.length).toBe(3);
    expect(Object.keys(s.photos).length).toBeGreaterThan(0);
  });

  test('recent albums are remembered, newest first, without repeats', async () => {
    const [a, b, c] = getState().albums;
    const ids = Object.values(getState().photos)
      .filter((p) => p.albumIds.length === 0)
      .map((p) => p.id);
    await moveToAlbum(ids[0]!, a!.id);
    await moveToAlbum(ids[1]!, b!.id);
    await moveToAlbum(ids[2]!, a!.id);
    await moveToAlbum(ids[3]!, c!.id);
    expect(getState().recentAlbums).toEqual([c!.id, a!.id, b!.id]);
  });

  test('default album icons follow the album name', () => {
    expect(defaultAlbumIcon('x', 'Trips')).toBe('plane');
    expect(defaultAlbumIcon('x', 'Hrana i piće')).toBe('food');
    expect(defaultAlbumIcon('x', 'Pivo')).toBe('beer');
    expect(defaultAlbumIcon('x', 'Pins')).toBe('pin');
    expect(defaultAlbumIcon('x', 'ScreenRecorder')).toBe('phone');
    expect(defaultAlbumIcon('x', 'Sony α')).toBe('camera');
    expect(defaultAlbumIcon('x', 'WhatsApp Images')).toBe('chat');
    expect(defaultAlbumIcon('x', 'Screenshots')).toBe('phone');
    expect(defaultAlbumIcon('x', 'Prijatelji')).toBe('people');
  });

  test('albums get a stable default icon until one is picked', () => {
    const id = getState().albums[0]!.id;
    const first = albumIcon(id);
    expect(albumIcon(id)).toBe(first);
    setAlbumIcon(id, 'plane');
    expect(albumIcon(id)).toBe('plane');
  });

  test('sharing leaves the library alone and reports failures', async () => {
    const id = Object.keys(getState().photos)[0]!;
    const before = getState().photos;
    await sharePhotos([id]);
    expect(getState().photos).toBe(before);
    expect(getState().toast).toBeNull();
    await sharePhotos(['missing']);
    expect(getState().toast?.text).toContain('Could not share');
  });

  test('staged trash is excluded from collections until emptied', async () => {
    const ids = await loadCollection({ kind: 'recent' });
    const victim = ids[0]!;
    stageTrash(victim);
    expect(getState().trash).toEqual([victim]);
    expect(await loadCollection({ kind: 'recent' })).not.toContain(victim);

    restore(victim);
    expect(await loadCollection({ kind: 'recent' })).toContain(victim);

    stageTrash(victim);
    await emptyTrash();
    expect(getState().trash).toEqual([]);
    expect(getState().photos[victim]).toBeUndefined();
    expect(getState().stats.trashed).toBe(1);
  });

  test('setPhotoDate moves the photo to another month', async () => {
    const ids = await loadCollection({ kind: 'recent' });
    const id = ids[0]!;
    const target = new Date(2024, 2, 15, 9, 30).getTime();
    expect(await setPhotoDate(id, target)).toBe(true);
    expect(getState().photos[id]!.takenAt).toBe(target);
    const march = await loadCollection({ kind: 'month', key: '2024-03' });
    expect(march).toContain(id);
    expect(getState().months.some((m) => m.key === monthKey(target))).toBe(
      true,
    );
  });

  test('boot caches every favorite so the home count is complete', async () => {
    const cached = Object.values(getState().photos).filter(
      (p) => p.isFavorite,
    ).length;
    const all = await loadCollection({ kind: 'favorites' });
    expect(all.length).toBeGreaterThan(0);
    expect(cached).toBe(all.length);
  });

  test('setPhotoDate keeps month totals intact', async () => {
    const total = () => getState().months.reduce((n, m) => n + m.count, 0);
    const before = total();
    const id = (await loadCollection({ kind: 'recent' }))[0]!;
    await setPhotoDate(id, new Date(2020, 0, 5).getTime());
    expect(total()).toBe(before);
  });

  test('moveToAlbum moves a photo out of its previous album', async () => {
    const ids = await loadCollection({ kind: 'recent' });
    const id = ids[1]!;
    const [first, second] = getState().albums;
    const count = (albumId: string) =>
      getState().albums.find((a) => a.id === albumId)!.count;
    await moveToAlbum(id, first!.id);
    const firstBefore = count(first!.id);
    const secondBefore = count(second!.id);
    await moveToAlbum(id, second!.id);
    expect(getState().photos[id]!.albumIds).toEqual([second!.id]);
    expect(count(first!.id)).toBe(firstBefore - 1);
    expect(count(second!.id)).toBe(secondBefore + 1);
    expect(await loadCollection({ kind: 'album', id: second!.id })).toContain(
      id,
    );
    expect(
      await loadCollection({ kind: 'album', id: first!.id }),
    ).not.toContain(id);
  });

  test('moveToDefault takes a photo out of its album', async () => {
    const id = (await loadCollection({ kind: 'recent' }))[1]!;
    const album = getState().albums[0]!;
    await moveToAlbum(id, album.id);
    const before = getState().albums[0]!.count;
    await moveToDefault(id);
    expect(getState().photos[id]!.albumIds).toEqual([]);
    expect(getState().albums[0]!.count).toBe(before - 1);
    expect(await loadCollection({ kind: 'album', id: album.id })).not.toContain(
      id,
    );
  });

  test('a moved photo stays in date lists but leaves its album', async () => {
    const recent = { kind: 'recent' } as const;
    const ids = await loadCollection(recent);
    const id = ids.find((x) => getState().photos[x]!.albumIds.length === 0)!;
    const [food, trips] = getState().albums;
    const listed = (c: Collection) => stillListed(c, getState().photos[id]!);
    await moveToAlbum(id, food!.id);
    expect(listed(recent)).toBe(true);
    expect(listed({ kind: 'favorites' })).toBe(true);

    // Inside an album: moving elsewhere or back to the default location both take it out.
    const inFood = { kind: 'album', id: food!.id } as const;
    expect(listed(inFood)).toBe(true);
    await moveToAlbum(id, trips!.id);
    expect(listed(inFood)).toBe(false);
    await moveToAlbum(id, food!.id);
    await moveToDefault(id);
    expect(listed(inFood)).toBe(false);
  });

  test('the album filter hides and shows albums', async () => {
    const id = (await loadCollection({ kind: 'recent' }))[1]!;
    const [food, trips] = getState().albums;
    await moveToAlbum(id, food!.id);
    const shown = () =>
      shownWith(getState().photos[id]!, getState().hiddenAlbums);
    expect(shown()).toBe(true);
    toggleAlbumShown(food!.id);
    expect(shown()).toBe(false);
    toggleAlbumShown(trips!.id);
    toggleAlbumShown(food!.id);
    expect(shown()).toBe(true);
    expect(getState().hiddenAlbums).toEqual([trips!.id]);
    showAllAlbums(false);
    expect(shown()).toBe(false);
    // Photos in no album always show.
    await moveToDefault(id);
    expect(shown()).toBe(true);
    showAllAlbums(true);
    expect(getState().hiddenAlbums).toEqual([]);
  });

  test('deleting an album moves its photos to the default location', async () => {
    const album = getState().albums[0]!;
    const members = await loadCollection({ kind: 'album', id: album.id });
    expect(members.length).toBeGreaterThan(0);
    setAlbumIcon(album.id, 'beer');
    toggleAlbumShown(album.id);
    expect(await deleteAlbum(album.id)).toBe(true);
    const s = getState();
    expect(s.albums.map((a) => a.id)).not.toContain(album.id);
    expect(s.albumIcons[album.id]).toBeUndefined();
    expect(s.hiddenAlbums).not.toContain(album.id);
    for (const id of members) {
      // Moved, not trashed: still cached, in no album, and not staged.
      expect(s.photos[id]!.albumIds).toEqual([]);
      expect(s.trash).not.toContain(id);
    }
    const all = await loadCollection({ kind: 'recent' });
    expect(all.length).toBeGreaterThan(0);
  });

  test('a failed album delete rolls back', async () => {
    const provider = createMockProvider({ count: 60, seed: 3 });
    provider.deleteAlbum = () => Promise.reject(new Error('declined'));
    setProvider(provider);
    const album = getState().albums[0]!;
    const members = await loadCollection({ kind: 'album', id: album.id });
    expect(await deleteAlbum(album.id)).toBe(false);
    expect(getState().albums.map((a) => a.id)).toContain(album.id);
    for (const id of members)
      expect(getState().photos[id]!.albumIds).toEqual([album.id]);
    expect(getState().toast?.text).toContain('declined');
  });
});
