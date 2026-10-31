import type {
  Album,
  MonthSummary,
  PermissionStatus,
  Photo,
  PhotoInfo,
  PhotoProvider,
  PhotoQuery,
} from '../types.js';

type Result<T> = { ok: boolean; error?: string; data?: T };

function mod() {
  const m = NativeModules.ChipPhotos;
  if (!m) throw new Error('ChipPhotos native module is not registered');
  return m;
}

function unwrap<T>(res: Result<T>): T {
  if (!res.ok) throw new Error(res.error ?? 'Native call failed');
  return res.data as T;
}

function call<T>(fn: (cb: (res: Result<T>) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    try {
      fn((res) => {
        try {
          resolve(unwrap(res));
        } catch (e) {
          reject(e);
        }
      });
    } catch (e) {
      reject(e);
    }
  });
}

export function hasNativePhotos(): boolean {
  return typeof NativeModules !== 'undefined' && !!NativeModules?.ChipPhotos;
}

export const nativeProvider: PhotoProvider = {
  kind: 'native',

  requestPermission(): Promise<PermissionStatus> {
    return new Promise((resolve) => mod().requestPermission((s) => resolve(s)));
  },

  getMonths(): Promise<MonthSummary[]> {
    return call((cb) => mod().getMonths(cb));
  },

  getPhotos(query: PhotoQuery): Promise<Photo[]> {
    return call((cb) => mod().getPhotos(query, cb));
  },

  getAlbums(): Promise<Album[]> {
    return call((cb) => mod().getAlbums(cb));
  },

  async getPhotoInfo(id: string): Promise<PhotoInfo> {
    const raw = await call<Record<string, unknown>>((cb) =>
      mod().getPhotoInfo(id, cb),
    );
    return { id, fileName: String(raw.fileName ?? ''), ...raw } as PhotoInfo;
  },

  getVideoUri(id: string): Promise<string> {
    return call((cb) => mod().getVideoUri(id, cb));
  },

  createAlbum(title: string): Promise<Album> {
    return call((cb) => mod().createAlbum(title, cb));
  },

  addToAlbum(ids, albumId) {
    return call<null>((cb) => mod().addToAlbum(ids, albumId, cb)).then(
      () => undefined,
    );
  },

  removeFromAlbum(ids, albumId) {
    return call<null>((cb) => mod().removeFromAlbum(ids, albumId, cb)).then(
      () => undefined,
    );
  },

  deleteAlbum(albumId) {
    return call<null>((cb) => mod().deleteAlbum(albumId, cb)).then(
      () => undefined,
    );
  },

  setFavorite(id, value) {
    return call<null>((cb) => mod().setFavorite(id, value, cb)).then(
      () => undefined,
    );
  },

  setDate(id, takenAt) {
    return call<null>((cb) => mod().setDate(id, Math.round(takenAt), cb)).then(
      () => undefined,
    );
  },

  trash(ids) {
    return call<null>((cb) => mod().trash(ids, cb)).then(() => undefined);
  },

  share(ids) {
    return call<null>((cb) => mod().share(ids, cb)).then(() => undefined);
  },
};
