/**
 * App state: a single observable object plus a `useStore` selector hook.
 * No external state library; `useSyncExternalStore` from ReactLynx is enough.
 */
import { useSyncExternalStore } from '@lynx-js/react';
import { defaultAlbumIcon, type IconName } from '../ui/icons.js';
import {
  DAY_MS,
  endOfMonth,
  monthKey,
  parseMonthKey,
  startOfDay,
  startOfMonth,
} from './dates.js';
import { getProvider } from './provider/index.js';
import { getJSON, setJSON } from './storage.js';
import type {
  Album,
  MonthSummary,
  PermissionStatus,
  Photo,
  PhotoQuery,
} from './types.js';

export type Collection =
  | { kind: 'today' }
  | { kind: 'recent' }
  | { kind: 'month'; key: string }
  | { kind: 'album'; id: string }
  | { kind: 'favorites' }
  | { kind: 'trash' };

export type Route =
  | { name: 'home' }
  | { name: 'grid'; collection: Collection }
  | { name: 'viewer'; collection: Collection; ids: string[]; index: number }
  | { name: 'albums' }
  | { name: 'settings' };

export interface Settings {
  /** Swipe-up action in the viewer. The opposite direction gets the other action. */
  swipeUp: 'trash' | 'favorite';
  gridColumns: 3 | 4;
  confirmEmptyTrash: boolean;
  /** Number of days that count as "Recent" on the home screen. */
  recentDays: number;
  haptics: boolean;
}

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; onTap: () => void };
}

export interface State {
  booted: boolean;
  permission: PermissionStatus;
  stack: Route[];
  photos: Record<string, Photo>;
  months: MonthSummary[];
  albums: Album[];
  /** Photo ids staged for deletion. Nothing leaves the device until `emptyTrash`. */
  trash: string[];
  /** Photos taken on today's calendar day in earlier years (for the Today tile). */
  onThisDay: string[];
  /** Running tally for the stats tile (persisted). */
  stats: { trashed: number; bytesFreed: number; sorted: number; dated: number };
  settings: Settings;
  /** Albums photos were last moved into, newest first (persisted). Quick-move buttons in the viewer. */
  recentAlbums: string[];
  /** Icons the user picked for albums (persisted). Unpicked albums use `defaultAlbumIcon`. */
  albumIcons: Record<string, IconName>;
  /** Albums whose photos the date lists, Favorites and Trash hide (persisted). New albums show. */
  hiddenAlbums: string[];
  toast: Toast | null;
  busy: boolean;
}

const DEFAULT_SETTINGS: Settings = {
  swipeUp: 'trash',
  gridColumns: 3,
  confirmEmptyTrash: true,
  recentDays: 7,
  haptics: true,
};

let state: State = {
  booted: false,
  permission: 'undetermined',
  stack: [{ name: 'home' }],
  photos: {},
  months: [],
  albums: [],
  trash: [],
  onThisDay: [],
  stats: { trashed: 0, bytesFreed: 0, sorted: 0, dated: 0 },
  settings: DEFAULT_SETTINGS,
  recentAlbums: [],
  albumIcons: {},
  hiddenAlbums: [],
  toast: null,
  busy: false,
};

const listeners = new Set<() => void>();

export function getState(): State {
  return state;
}

function set(patch: Partial<State> | ((s: State) => Partial<State>)): void {
  const next = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...next };
  for (const l of listeners) l();
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}

/* ----------------------------- persistence ------------------------------ */

const KEY_TRASH = 'chip.trash';
const KEY_SETTINGS = 'chip.settings';
const KEY_STATS = 'chip.stats';
const KEY_RECENT_ALBUMS = 'chip.recentAlbums';
const KEY_ALBUM_ICONS = 'chip.albumIcons';
const KEY_HIDDEN_ALBUMS = 'chip.hiddenAlbums';

function persist() {
  setJSON(KEY_TRASH, state.trash);
  setJSON(KEY_SETTINGS, state.settings);
  setJSON(KEY_STATS, state.stats);
  setJSON(KEY_RECENT_ALBUMS, state.recentAlbums);
  setJSON(KEY_ALBUM_ICONS, state.albumIcons);
  setJSON(KEY_HIDDEN_ALBUMS, state.hiddenAlbums);
}

/* ------------------------------ navigation ------------------------------ */

export const nav = {
  push(route: Route) {
    set((s) => ({ stack: [...s.stack, route] }));
  },
  replace(route: Route) {
    set((s) => ({ stack: [...s.stack.slice(0, -1), route] }));
  },
  pop() {
    set((s) => (s.stack.length > 1 ? { stack: s.stack.slice(0, -1) } : {}));
  },
  reset() {
    set({ stack: [{ name: 'home' }] });
  },
  current(): Route {
    return state.stack[state.stack.length - 1]!;
  },
};

/* ---------------------------- hardware back ----------------------------- */

type BackHandler = () => boolean;
const backHandlers: BackHandler[] = [];

/**
 * Screens with transient UI (open sheets, a search field…) register a handler
 * that returns `true` when it consumed the back press. Newest wins.
 */
export function registerBackHandler(h: BackHandler): () => void {
  backHandlers.push(h);
  return () => {
    const i = backHandlers.indexOf(h);
    if (i >= 0) backHandlers.splice(i, 1);
  };
}

/** Android hardware/gesture back: close transient UI, then pop, then leave the app. */
export function goBack(): void {
  for (let i = backHandlers.length - 1; i >= 0; i--) {
    if (backHandlers[i]!()) return;
  }
  if (state.stack.length > 1) {
    nav.pop();
    return;
  }
  if (typeof NativeModules !== 'undefined') NativeModules.ChipApp?.exit();
}

/* -------------------------------- toasts -------------------------------- */

let toastSeq = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export function showToast(
  text: string,
  action?: Toast['action'],
  ms = 3200,
): void {
  if (toastTimer) clearTimeout(toastTimer);
  const id = ++toastSeq;
  set({ toast: { id, text, action } });
  toastTimer = setTimeout(() => {
    if (state.toast?.id === id) set({ toast: null });
  }, ms);
}

export function hideToast(): void {
  set({ toast: null });
}

/* ------------------------------- queries -------------------------------- */

export function queryFor(
  c: Collection,
  settings: Settings = state.settings,
  now = Date.now(),
): PhotoQuery {
  switch (c.kind) {
    case 'today':
      return { from: startOfDay(now) };
    case 'recent':
      return { from: startOfDay(now) - (settings.recentDays - 1) * DAY_MS };
    case 'month': {
      const [y, m] = c.key.split('-').map(Number) as [number, number];
      return { from: startOfMonth(y, m), to: endOfMonth(y, m) };
    }
    case 'album':
      return { albumId: c.id };
    case 'favorites':
      return { favoritesOnly: true };
    case 'trash':
      return {};
  }
}

export function collectionTitle(c: Collection): string {
  switch (c.kind) {
    case 'today':
      return 'Today';
    case 'recent':
      return 'Recent';
    case 'month':
      return c.key;
    case 'album':
      return state.albums.find((a) => a.id === c.id)?.title ?? 'Album';
    case 'favorites':
      return 'Favorites';
    case 'trash':
      return 'Trash';
  }
}

function mergePhotos(list: Photo[]) {
  set((s) => {
    const photos = { ...s.photos };
    for (const p of list) photos[p.id] = p;
    return { photos };
  });
}

/** Load the photos of a collection into the store and return their ids, excluding staged trash. */
/** Same calendar day as `now` in every earlier year the library covers. */
export function onThisDayRanges(
  now = Date.now(),
  months: MonthSummary[] = state.months,
): PhotoQuery[] {
  const d = new Date(now);
  const years = new Set(months.map((m) => m.year));
  const out: PhotoQuery[] = [];
  for (const y of [...years].sort((a, b) => b - a)) {
    if (y >= d.getFullYear()) continue;
    const from = new Date(y, d.getMonth(), d.getDate()).getTime();
    out.push({ from, to: from + DAY_MS });
  }
  return out;
}

async function loadOnThisDay(): Promise<Photo[]> {
  const provider = getProvider();
  const lists = await Promise.all(
    onThisDayRanges().map((q) => provider.getPhotos(q)),
  );
  return lists.flat();
}

export async function loadCollection(c: Collection): Promise<string[]> {
  if (c.kind === 'trash') return state.trash.filter((id) => state.photos[id]);
  let list = await getProvider().getPhotos(queryFor(c));
  if (c.kind === 'today') {
    // Today also surfaces this day in previous years.
    const past = await loadOnThisDay();
    set({ onThisDay: past.map((p) => p.id) });
    list = [...list, ...past];
  }
  mergePhotos(list);
  const staged = new Set(state.trash);
  return list.map((p) => p.id).filter((id) => !staged.has(id));
}

export async function refreshOverview(): Promise<void> {
  const provider = getProvider();
  const [months, albums] = await Promise.all([
    provider.getMonths(),
    provider.getAlbums(),
  ]);
  set({ months, albums });
  // Warm the cache for the home tiles. Their counts are derived from the
  // cache, so every tile's photos must be loaded, not only the ones opened.
  const [recent, past, favorites] = await Promise.all([
    provider.getPhotos(queryFor({ kind: 'recent' })),
    loadOnThisDay(),
    provider.getPhotos(queryFor({ kind: 'favorites' })),
  ]);
  mergePhotos([...recent, ...past, ...favorites]);
  set({ onThisDay: past.map((p) => p.id) });
}

/* --------------------------------- boot --------------------------------- */

export async function boot(): Promise<void> {
  const [trash, settings, stats, recentAlbums, albumIcons, hiddenAlbums] =
    await Promise.all([
      getJSON<string[]>(KEY_TRASH, []),
      getJSON<Settings>(KEY_SETTINGS, DEFAULT_SETTINGS),
      getJSON<State['stats']>(KEY_STATS, state.stats),
      getJSON<string[]>(KEY_RECENT_ALBUMS, []),
      getJSON<Record<string, IconName>>(KEY_ALBUM_ICONS, {}),
      getJSON<string[]>(KEY_HIDDEN_ALBUMS, []),
    ]);
  set({
    trash,
    settings: { ...DEFAULT_SETTINGS, ...settings },
    stats,
    recentAlbums,
    albumIcons,
    hiddenAlbums,
  });
  const permission = await getProvider().requestPermission();
  set({ permission });
  if (permission !== 'denied') {
    await refreshOverview();
    // Make sure staged-trash photos are in the cache (they might be from old sessions).
    if (trash.length) {
      const all = await getProvider().getPhotos({});
      mergePhotos(all.filter((p) => trash.includes(p.id)));
    }
  }
  set({ booted: true });
}

export async function requestPermission(): Promise<void> {
  const permission = await getProvider().requestPermission();
  set({ permission });
  if (permission !== 'denied') await refreshOverview();
}

/* -------------------------------- actions ------------------------------- */

/** Stage a photo for deletion. Undoable until the trash is emptied. */
export function stageTrash(id: string): void {
  if (state.trash.includes(id)) return;
  set((s) => ({ trash: [id, ...s.trash] }));
  persist();
  showToast('Moved to trash', { label: 'Undo', onTap: () => restore(id) });
}

export function restore(id: string): void {
  set((s) => ({ trash: s.trash.filter((t) => t !== id) }));
  persist();
}

export function restoreAll(): void {
  set({ trash: [] });
  persist();
}

/** Commit the staged trash to the platform. The OS may show its own confirmation. */
export async function emptyTrash(): Promise<void> {
  const ids = [...state.trash];
  if (!ids.length) return;
  set({ busy: true });
  try {
    await getProvider().trash(ids);
    const bytes = ids.reduce(
      (n, id) => n + (state.photos[id]?.sizeBytes ?? 0),
      0,
    );
    set((s) => {
      const photos = { ...s.photos };
      for (const id of ids) delete photos[id];
      return {
        photos,
        trash: [],
        stats: {
          ...s.stats,
          trashed: s.stats.trashed + ids.length,
          bytesFreed: s.stats.bytesFreed + bytes,
        },
      };
    });
    persist();
    await refreshOverview();
    showToast(`Deleted ${ids.length} photo${ids.length === 1 ? '' : 's'}`);
  } catch (e) {
    showToast(`Could not delete: ${(e as Error).message}`);
  } finally {
    set({ busy: false });
  }
}

export async function toggleFavorite(id: string): Promise<void> {
  const p = state.photos[id];
  if (!p) return;
  const next = !p.isFavorite;
  set((s) => ({ photos: { ...s.photos, [id]: { ...p, isFavorite: next } } }));
  try {
    await getProvider().setFavorite(id, next);
  } catch (e) {
    set((s) => ({
      photos: { ...s.photos, [id]: { ...s.photos[id]!, isFavorite: !next } },
    }));
    showToast(`Could not update favorite: ${(e as Error).message}`);
  }
}

/** Hand photos and videos to the system share sheet. The library is untouched, so there is nothing to roll back. */
export async function sharePhotos(ids: string[]): Promise<void> {
  if (!ids.length) return;
  try {
    await getProvider().share(ids);
  } catch (e) {
    showToast(`Could not share: ${(e as Error).message}`);
  }
}

/** The album a photo lives in, or '' for the default location. Albums are folders on Android, so there is at most one. */
export function albumOf(p: Photo): string {
  return p.albumIds[0] ?? '';
}

/**
 * Whether a photo still belongs in a list it was loaded into. Only album lists
 * drop photos live: moving one out of the album takes it out. Date lists,
 * Favorites and Trash keep it; the album filter decides what they show.
 */
export function stillListed(c: Collection, p: Photo): boolean {
  return c.kind !== 'album' || p.albumIds.includes(c.id);
}

/** Whether the album filter lets a photo through. Photos in no album always show. */
export function shownWith(p: Photo, hiddenAlbums: string[]): boolean {
  return !p.albumIds.some((a) => hiddenAlbums.includes(a));
}

/** Show or hide one album's photos in the date lists, Favorites and Trash. */
export function toggleAlbumShown(albumId: string): void {
  set((s) => ({
    hiddenAlbums: s.hiddenAlbums.includes(albumId)
      ? s.hiddenAlbums.filter((a) => a !== albumId)
      : [...s.hiddenAlbums, albumId],
  }));
  persist();
}

/** Show every album's photos, or none of them (only photos in no album remain). */
export function showAllAlbums(on: boolean): void {
  set((s) => ({
    hiddenAlbums: on
      ? []
      : s.albums.filter((a) => a.kind === 'user').map((a) => a.id),
  }));
  persist();
}

function recount(
  albums: Album[],
  from: string,
  to: string,
  coverUri?: string,
): Album[] {
  return albums.map((a) => {
    if (a.id === from) return { ...a, count: Math.max(0, a.count - 1) };
    if (a.id === to)
      return { ...a, count: a.count + 1, coverUri: a.coverUri ?? coverUri };
    return a;
  });
}

/** Move a photo into an album, out of the one it was in. On Android this moves the file into the album's folder. */
export async function moveToAlbum(id: string, albumId: string): Promise<void> {
  const p = state.photos[id];
  if (!p || albumOf(p) === albumId) return;
  const from = albumOf(p);
  set((s) => ({
    photos: { ...s.photos, [id]: { ...p, albumIds: [albumId] } },
  }));
  try {
    await getProvider().addToAlbum([id], albumId);
    set((s) => ({
      albums: recount(s.albums, from, albumId, p.thumbUri),
      stats: { ...s.stats, sorted: s.stats.sorted + 1 },
    }));
    noteRecentAlbum(albumId);
    persist();
    const title = state.albums.find((a) => a.id === albumId)?.title ?? 'album';
    showToast(`Moved to ${title}`, {
      label: 'Undo',
      onTap: () => void (from ? moveToAlbum(id, from) : moveToDefault(id)),
    });
  } catch (e) {
    set((s) => ({ photos: { ...s.photos, [id]: p } }));
    showToast(`Could not move to album: ${(e as Error).message}`);
  }
}

/** How many quick-move albums the viewer's action bar shows. */
export const QUICK_ALBUMS = 4;

/** Put an album at the front of the viewer's quick-move buttons. Call `persist` afterwards. */
function noteRecentAlbum(albumId: string): void {
  set((s) => ({
    recentAlbums: [
      albumId,
      ...s.recentAlbums.filter((a) => a !== albumId),
    ].slice(0, QUICK_ALBUMS),
  }));
}

/** The icon an album shows on its quick-move button and in the album list. */
export function albumIcon(
  albumId: string,
  picked: State['albumIcons'] = state.albumIcons,
): IconName {
  if (picked[albumId]) return picked[albumId]!;
  const title = state.albums.find((a) => a.id === albumId)?.title;
  return defaultAlbumIcon(albumId, title);
}

export function setAlbumIcon(albumId: string, icon: IconName): void {
  set((s) => ({ albumIcons: { ...s.albumIcons, [albumId]: icon } }));
  persist();
}

/** Move a photo out of its album, back to the default location (DCIM/Camera on Android). */
export async function moveToDefault(id: string): Promise<void> {
  const p = state.photos[id];
  const from = p ? albumOf(p) : '';
  if (!p || !from) return;
  set((s) => ({ photos: { ...s.photos, [id]: { ...p, albumIds: [] } } }));
  try {
    await getProvider().removeFromAlbum([id], from);
    set((s) => ({ albums: recount(s.albums, from, '') }));
    const title = state.albums.find((a) => a.id === from)?.title ?? 'album';
    showToast(`Moved out of ${title}`, {
      label: 'Undo',
      onTap: () => void moveToAlbum(id, from),
    });
  } catch (e) {
    set((s) => ({ photos: { ...s.photos, [id]: p } }));
    showToast(`Could not move out of album: ${(e as Error).message}`);
  }
}

export async function createAlbum(title: string): Promise<Album | null> {
  try {
    const album = await getProvider().createAlbum(title.trim());
    set((s) => ({ albums: [...s.albums, album] }));
    return album;
  } catch (e) {
    showToast(`Could not create album: ${(e as Error).message}`);
    return null;
  }
}

/**
 * Delete an album. Its photos are not trashed: they move back to the default
 * location (DCIM/Camera on Android), as `moveToDefault` does for one photo.
 */
export async function deleteAlbum(albumId: string): Promise<boolean> {
  const album = state.albums.find((a) => a.id === albumId);
  if (!album) return false;
  const prev = {
    albums: state.albums,
    recentAlbums: state.recentAlbums,
    albumIcons: state.albumIcons,
    hiddenAlbums: state.hiddenAlbums,
  };
  const members = Object.values(state.photos).filter((p) =>
    p.albumIds.includes(albumId),
  );
  set((s) => {
    const photos = { ...s.photos };
    for (const p of members)
      photos[p.id] = {
        ...p,
        albumIds: p.albumIds.filter((a) => a !== albumId),
      };
    const albumIcons = { ...s.albumIcons };
    delete albumIcons[albumId];
    return {
      photos,
      albums: s.albums.filter((a) => a.id !== albumId),
      recentAlbums: s.recentAlbums.filter((a) => a !== albumId),
      albumIcons,
      hiddenAlbums: s.hiddenAlbums.filter((a) => a !== albumId),
    };
  });
  try {
    await getProvider().deleteAlbum(albumId);
    persist();
    const n = album.count;
    showToast(
      n
        ? `Deleted ${album.title}. ${n} photo${n === 1 ? '' : 's'} moved to the camera roll`
        : `Deleted ${album.title}`,
    );
    return true;
  } catch (e) {
    set((s) => {
      const photos = { ...s.photos };
      for (const p of members) photos[p.id] = p;
      return { ...prev, photos };
    });
    showToast(`Could not delete album: ${(e as Error).message}`);
    return false;
  }
}

/**
 * Move one photo between month summaries. The cache only holds the photos
 * loaded so far, so re-summarising it would undercount every month.
 */
export function moveInMonths(
  months: MonthSummary[],
  from: number,
  to: number,
  coverUri?: string,
): MonthSummary[] {
  const fromKey = monthKey(from);
  const toKey = monthKey(to);
  if (fromKey === toKey) return months;
  const out = months
    .map((m) => (m.key === fromKey ? { ...m, count: m.count - 1 } : m))
    .filter((m) => m.count > 0);
  if (out.some((m) => m.key === toKey)) {
    return out.map((m) => (m.key === toKey ? { ...m, count: m.count + 1 } : m));
  }
  const added = { key: toKey, ...parseMonthKey(toKey), count: 1, coverUri };
  return [...out, added].sort((a, b) => (a.key < b.key ? 1 : -1));
}

/** Change the capture date. Writes platform metadata, then regroups months locally. */
export async function setPhotoDate(
  id: string,
  takenAt: number,
): Promise<boolean> {
  const p = state.photos[id];
  if (!p) return false;
  const prev = p.takenAt;
  set((s) => ({
    photos: { ...s.photos, [id]: { ...p, takenAt, modifiedAt: Date.now() } },
  }));
  try {
    await getProvider().setDate(id, takenAt);
    set((s) => ({
      months: moveInMonths(s.months, prev, takenAt, p.thumbUri),
      stats: { ...s.stats, dated: s.stats.dated + 1 },
    }));
    persist();
    showToast('Date updated', {
      label: 'Undo',
      onTap: () => void setPhotoDate(id, prev),
    });
    void getProvider()
      .getMonths()
      .then((months) => set({ months }));
    return true;
  } catch (e) {
    set((s) => ({
      photos: { ...s.photos, [id]: { ...s.photos[id]!, takenAt: prev } },
    }));
    showToast(`Could not change date: ${(e as Error).message}`);
    return false;
  }
}

/* ------------------------------ bulk actions ----------------------------- */

function countLabel(n: number): string {
  return `${n} photo${n === 1 ? '' : 's'}`;
}

/** Apply per-album count changes (`+n` in, `-n` out). '' is the default location and has no album row. */
function recountBy(
  albums: Album[],
  deltas: Record<string, number>,
  coverUri?: string,
): Album[] {
  return albums.map((a) => {
    const d = deltas[a.id];
    if (!d) return a;
    return {
      ...a,
      count: Math.max(0, a.count + d),
      coverUri: d > 0 ? (a.coverUri ?? coverUri) : a.coverUri,
    };
  });
}

function patchPhotos(list: Photo[], patch: (p: Photo) => Photo): void {
  set((s) => {
    const photos = { ...s.photos };
    for (const p of list) if (photos[p.id]) photos[p.id] = patch(photos[p.id]!);
    return { photos };
  });
}

/** Put photos back exactly as they were (rollback after a native failure). */
function putPhotos(list: Photo[]): void {
  set((s) => {
    const photos = { ...s.photos };
    for (const p of list) photos[p.id] = p;
    return { photos };
  });
}

/** Stage several photos for deletion with a single undo. */
export function stageTrashMany(ids: string[]): void {
  const staged = new Set(state.trash);
  const fresh = ids.filter((id) => !staged.has(id));
  if (!fresh.length) return;
  set((s) => ({ trash: [...fresh, ...s.trash] }));
  persist();
  showToast(`Moved ${countLabel(fresh.length)} to trash`, {
    label: 'Undo',
    onTap: () => restoreMany(fresh),
  });
}

export function restoreMany(ids: string[]): void {
  const out = new Set(ids);
  set((s) => ({ trash: s.trash.filter((t) => !out.has(t)) }));
  persist();
}

/**
 * Favorite or unfavorite several photos. Calls run one after another because
 * the platform may show a prompt per photo; each failure rolls back on its own.
 */
export async function setFavoriteMany(
  ids: string[],
  value: boolean,
): Promise<void> {
  const before = ids
    .map((id) => state.photos[id])
    .filter((p): p is Photo => !!p && p.isFavorite !== value);
  if (!before.length) return;
  patchPhotos(before, (p) => ({ ...p, isFavorite: value }));
  const failed: Photo[] = [];
  for (const p of before) {
    try {
      await getProvider().setFavorite(p.id, value);
    } catch {
      failed.push(p);
    }
  }
  if (failed.length) {
    patchPhotos(failed, (p) => ({ ...p, isFavorite: !value }));
    showToast(`Could not update ${countLabel(failed.length)}`);
  }
}

/** Return photos to the albums they were in before a bulk move. */
async function restoreAlbums(before: Photo[]): Promise<void> {
  const groups = new Map<string, string[]>();
  for (const p of before) {
    const from = albumOf(p);
    groups.set(from, [...(groups.get(from) ?? []), p.id]);
  }
  for (const [albumId, ids] of groups) {
    await (albumId ? moveManyToAlbum(ids, albumId) : moveManyToDefault(ids));
  }
}

/** Move several photos into one album in a single native call. */
export async function moveManyToAlbum(
  ids: string[],
  albumId: string,
): Promise<void> {
  const before = ids
    .map((id) => state.photos[id])
    .filter((p): p is Photo => !!p && albumOf(p) !== albumId);
  if (!before.length) return;
  patchPhotos(before, (p) => ({ ...p, albumIds: [albumId] }));
  try {
    await getProvider().addToAlbum(
      before.map((p) => p.id),
      albumId,
    );
    const deltas: Record<string, number> = { [albumId]: before.length };
    for (const p of before) {
      const from = albumOf(p);
      if (from) deltas[from] = (deltas[from] ?? 0) - 1;
    }
    set((s) => ({
      albums: recountBy(s.albums, deltas, before[0]!.thumbUri),
      stats: { ...s.stats, sorted: s.stats.sorted + before.length },
    }));
    noteRecentAlbum(albumId);
    persist();
    const title = state.albums.find((a) => a.id === albumId)?.title ?? 'album';
    showToast(`Moved ${countLabel(before.length)} to ${title}`, {
      label: 'Undo',
      onTap: () => void restoreAlbums(before),
    });
  } catch (e) {
    putPhotos(before);
    showToast(`Could not move to album: ${(e as Error).message}`);
  }
}

/** Move several photos out of their albums, back to the default location. One native call per source album. */
export async function moveManyToDefault(ids: string[]): Promise<void> {
  const before = ids
    .map((id) => state.photos[id])
    .filter((p): p is Photo => !!p && !!albumOf(p));
  if (!before.length) return;
  const groups = new Map<string, Photo[]>();
  for (const p of before) {
    const from = albumOf(p);
    groups.set(from, [...(groups.get(from) ?? []), p]);
  }
  patchPhotos(before, (p) => ({ ...p, albumIds: [] }));
  const moved: Photo[] = [];
  let error: Error | null = null;
  for (const [from, group] of groups) {
    try {
      await getProvider().removeFromAlbum(
        group.map((p) => p.id),
        from,
      );
      moved.push(...group);
      set((s) => ({ albums: recountBy(s.albums, { [from]: -group.length }) }));
    } catch (e) {
      putPhotos(group);
      error = e as Error;
    }
  }
  if (error) {
    showToast(`Could not move out of album: ${error.message}`);
  } else {
    showToast(`Moved ${countLabel(moved.length)} out of their albums`, {
      label: 'Undo',
      onTap: () => void restoreAlbums(moved),
    });
  }
}

/**
 * Shift the capture date of several photos by the same amount, so they keep
 * their order and spacing. Calls run one after another; failures roll back.
 */
export async function shiftPhotoDates(
  ids: string[],
  deltaMs: number,
): Promise<boolean> {
  const before = ids
    .map((id) => state.photos[id])
    .filter((p): p is Photo => !!p);
  if (!before.length || !deltaMs) return false;
  const now = Date.now();
  patchPhotos(before, (p) => ({
    ...p,
    takenAt: p.takenAt + deltaMs,
    modifiedAt: now,
  }));
  const failed: Photo[] = [];
  for (const p of before) {
    try {
      await getProvider().setDate(p.id, p.takenAt + deltaMs);
    } catch {
      failed.push(p);
    }
  }
  if (failed.length) putPhotos(failed);
  const done = before.filter((p) => !failed.includes(p));
  if (done.length) {
    set((s) => ({
      months: done.reduce(
        (m, p) => moveInMonths(m, p.takenAt, p.takenAt + deltaMs, p.thumbUri),
        s.months,
      ),
      stats: { ...s.stats, dated: s.stats.dated + done.length },
    }));
    persist();
    void getProvider()
      .getMonths()
      .then((months) => set({ months }));
  }
  if (failed.length) {
    showToast(`Could not change the date of ${countLabel(failed.length)}`);
  } else {
    showToast(`Changed the date of ${countLabel(done.length)}`, {
      label: 'Undo',
      onTap: () =>
        void shiftPhotoDates(
          done.map((p) => p.id),
          -deltaMs,
        ),
    });
  }
  return failed.length === 0;
}

export function updateSettings(patch: Partial<Settings>): void {
  set((s) => ({ settings: { ...s.settings, ...patch } }));
  persist();
}

/** Test helper. */
export function _resetStore(): void {
  state = {
    ...state,
    booted: false,
    permission: 'undetermined',
    stack: [{ name: 'home' }],
    photos: {},
    months: [],
    albums: [],
    trash: [],
    onThisDay: [],
    stats: { trashed: 0, bytesFreed: 0, sorted: 0, dated: 0 },
    settings: DEFAULT_SETTINGS,
    recentAlbums: [],
    albumIcons: {},
    hiddenAlbums: [],
    toast: null,
    busy: false,
  };
  for (const l of listeners) l();
}
