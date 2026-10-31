/**
 * Deterministic in-memory photo library for Lynx Explorer and tests.
 * Mirrors the behaviour of the native module closely enough that every screen
 * can be exercised without a device build.
 */
import { DAY_MS, summarizeMonths } from '../dates.js';
import type {
  Album,
  MonthSummary,
  PermissionStatus,
  Photo,
  PhotoInfo,
  PhotoProvider,
  PhotoQuery,
} from '../types.js';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MOCK_VIDEO_URL =
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

const ASPECTS: Array<[number, number]> = [
  [1200, 1600],
  [1600, 1200],
  [1200, 1200],
  [1080, 1920],
  [1600, 900],
  [1200, 1500],
];

export interface MockOptions {
  count?: number;
  seed?: number;
  now?: number;
  /** Simulated latency in ms for every call. */
  latency?: number;
  /** Base URL for sample images. */
  imageBase?: string;
}

export function createMockProvider(opts: MockOptions = {}): PhotoProvider & {
  _photos: Map<string, Photo>;
  _albums: Album[];
} {
  const count = opts.count ?? 420;
  const rand = mulberry32(opts.seed ?? 7);
  const now = opts.now ?? Date.now();
  const latency = opts.latency ?? 0;
  // On the web preview images must be same-origin (COEP); the dev server proxies /mockimg → picsum.
  const platform = (globalThis as { SystemInfo?: { platform?: string } })
    .SystemInfo?.platform;
  const imageBase =
    opts.imageBase ??
    (platform === 'web' ? '/mockimg' : 'https://picsum.photos');

  const albums: Album[] = [
    { id: 'alb-trips', title: 'Trips', count: 0, kind: 'user' },
    { id: 'alb-food', title: 'Food', count: 0, kind: 'user' },
    { id: 'alb-friends', title: 'Friends', count: 0, kind: 'user' },
  ];

  const photos = new Map<string, Photo>();
  for (let i = 0; i < count; i++) {
    // Cluster photos: ~35% today/yesterday-ish, the rest spread over 14 months.
    const r = rand();
    let ageDays: number;
    if (r < 0.12) ageDays = rand() * 0.9;
    else if (r < 0.3) ageDays = 1 + rand() * 6;
    else ageDays = 7 + rand() ** 1.4 * 420;
    const takenAt = Math.round(now - ageDays * DAY_MS - rand() * 3600_000 * 6);
    const [w, h] = ASPECTS[Math.floor(rand() * ASPECTS.length)]!;
    const id = `mock-${i}`;
    const albumIds: string[] = [];
    if (rand() < 0.08)
      albumIds.push(albums[Math.floor(rand() * albums.length)]!.id);
    // Every 11th item is a video; decided by index so the random sequence (and the tests) stay put.
    const video = i % 11 === 5;
    photos.set(id, {
      id,
      uri: `${imageBase}/seed/chip${i}/${w}/${h}`,
      thumbUri: `${imageBase}/seed/chip${i}/${Math.round(w / 4)}/${Math.round(h / 4)}`,
      width: w,
      height: h,
      takenAt,
      modifiedAt: takenAt,
      isFavorite: rand() < 0.07,
      mime: video ? 'video/mp4' : 'image/jpeg',
      sizeBytes: Math.round(800_000 + rand() * 4_500_000),
      albumIds,
      fileName: video
        ? `VID_${String(1000 + i).padStart(4, '0')}.MP4`
        : `IMG_${String(1000 + i).padStart(4, '0')}.JPG`,
      mediaType: video ? 'video' : 'image',
      durationMs: video ? 3_000 + ((i * 7919) % 180_000) : 0,
    });
  }

  function delay<T>(v: T): Promise<T> {
    return latency
      ? new Promise((r) => setTimeout(() => r(v), latency))
      : Promise.resolve(v);
  }

  const sorted = () =>
    [...photos.values()].sort((a, b) => b.takenAt - a.takenAt);

  const refreshAlbums = () => {
    for (const a of albums) {
      const members = sorted().filter((p) => p.albumIds.includes(a.id));
      a.count = members.length;
      a.coverUri = members[0]?.thumbUri;
    }
  };
  refreshAlbums();

  return {
    kind: 'mock',
    _photos: photos,
    _albums: albums,

    requestPermission(): Promise<PermissionStatus> {
      return delay('granted');
    },

    getMonths(): Promise<MonthSummary[]> {
      return delay(summarizeMonths(sorted()));
    },

    getPhotos(q: PhotoQuery): Promise<Photo[]> {
      let list = sorted();
      if (q.from != null) list = list.filter((p) => p.takenAt >= q.from!);
      if (q.to != null) list = list.filter((p) => p.takenAt < q.to!);
      if (q.albumId) list = list.filter((p) => p.albumIds.includes(q.albumId!));
      if (q.favoritesOnly) list = list.filter((p) => p.isFavorite);
      const offset = q.offset ?? 0;
      const limit = q.limit ?? list.length;
      return delay(
        list
          .slice(offset, offset + limit)
          .map((p) => ({ ...p, albumIds: [...p.albumIds] })),
      );
    },

    getAlbums(): Promise<Album[]> {
      refreshAlbums();
      return delay(albums.map((a) => ({ ...a })));
    },

    getPhotoInfo(id: string): Promise<PhotoInfo> {
      const p = photos.get(id);
      if (!p) return Promise.reject(new Error('Not found'));
      return delay({
        id,
        fileName: p.fileName ?? id,
        path: `/DCIM/Camera/${p.fileName}`,
        camera: 'Mock Phone 12',
        lens: '24mm f/1.8',
        iso: 100,
        exposure: '1/120 s',
        aperture: 'f/1.8',
        focalLength: '24 mm',
      });
    },

    getVideoUri(id: string): Promise<string> {
      const p = photos.get(id);
      if (p?.mediaType !== 'video')
        return Promise.reject(new Error('Not a video'));
      // Explorer plays it from the network; the web preview proxies it to stay same-origin.
      return delay(
        platform === 'web' ? '/mockvideo/flower.mp4' : MOCK_VIDEO_URL,
      );
    },

    createAlbum(title: string): Promise<Album> {
      const album: Album = {
        id: `alb-${Date.now()}-${albums.length}`,
        title,
        count: 0,
        kind: 'user',
      };
      albums.push(album);
      return delay({ ...album });
    },

    // Albums are folders, as on Android: adding moves the photo out of its previous album.
    addToAlbum(ids, albumId) {
      for (const id of ids) {
        const p = photos.get(id);
        if (p) p.albumIds = [albumId];
      }
      refreshAlbums();
      return delay(undefined);
    },

    removeFromAlbum(ids, albumId) {
      for (const id of ids) {
        const p = photos.get(id);
        if (p) p.albumIds = p.albumIds.filter((a) => a !== albumId);
      }
      refreshAlbums();
      return delay(undefined);
    },

    // As on Android, the album's photos go back to the default location (no album).
    deleteAlbum(albumId) {
      const i = albums.findIndex((a) => a.id === albumId);
      if (i < 0) return Promise.reject(new Error('Album not found'));
      albums.splice(i, 1);
      for (const p of photos.values())
        p.albumIds = p.albumIds.filter((a) => a !== albumId);
      return delay(undefined);
    },

    setFavorite(id, value) {
      const p = photos.get(id);
      if (p) p.isFavorite = value;
      return delay(undefined);
    },

    setDate(id, takenAt) {
      const p = photos.get(id);
      if (p) {
        p.takenAt = takenAt;
        p.modifiedAt = Date.now();
      }
      return delay(undefined);
    },

    trash(ids) {
      for (const id of ids) photos.delete(id);
      refreshAlbums();
      return delay(undefined);
    },

    share(ids) {
      if (!ids.every((id) => photos.has(id)))
        return Promise.reject(new Error('Photo not found'));
      return delay(undefined);
    },
  };
}
