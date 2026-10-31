/**
 * Native module contracts implemented by the host apps in `native/android` and
 * `native/ios`. Method names and argument order must match exactly.
 *
 * All methods are callback-based (Lynx native modules do not return Promises);
 * `src/lib/provider/native.ts` wraps them in Promises.
 */

interface ChipNativePhoto {
  id: string;
  uri: string;
  thumbUri: string;
  width: number;
  height: number;
  takenAt: number;
  modifiedAt: number;
  isFavorite: boolean;
  mime: string;
  sizeBytes: number;
  albumIds: string[];
  fileName?: string;
  mediaType: 'image' | 'video';
  durationMs: number;
}

interface ChipNativeAlbum {
  id: string;
  title: string;
  count: number;
  coverUri?: string;
  kind: 'user' | 'smart';
}

interface ChipNativeMonth {
  key: string;
  year: number;
  month: number;
  count: number;
  coverUri?: string;
}

interface ChipNativeResult<T> {
  ok: boolean;
  error?: string;
  data?: T;
}

declare let NativeModules: {
  ChipPhotos?: {
    requestPermission(
      cb: (status: 'granted' | 'limited' | 'denied') => void,
    ): void;
    getMonths(cb: (res: ChipNativeResult<ChipNativeMonth[]>) => void): void;
    getPhotos(
      query: {
        from?: number;
        to?: number;
        albumId?: string;
        favoritesOnly?: boolean;
        limit?: number;
        offset?: number;
      },
      cb: (res: ChipNativeResult<ChipNativePhoto[]>) => void,
    ): void;
    getAlbums(cb: (res: ChipNativeResult<ChipNativeAlbum[]>) => void): void;
    getPhotoInfo(
      id: string,
      cb: (res: ChipNativeResult<Record<string, unknown>>) => void,
    ): void;
    getVideoUri(id: string, cb: (res: ChipNativeResult<string>) => void): void;
    createAlbum(
      title: string,
      cb: (res: ChipNativeResult<ChipNativeAlbum>) => void,
    ): void;
    addToAlbum(
      ids: string[],
      albumId: string,
      cb: (res: ChipNativeResult<null>) => void,
    ): void;
    removeFromAlbum(
      ids: string[],
      albumId: string,
      cb: (res: ChipNativeResult<null>) => void,
    ): void;
    deleteAlbum(
      albumId: string,
      cb: (res: ChipNativeResult<null>) => void,
    ): void;
    setFavorite(
      id: string,
      value: boolean,
      cb: (res: ChipNativeResult<null>) => void,
    ): void;
    setDate(
      id: string,
      takenAt: number,
      cb: (res: ChipNativeResult<null>) => void,
    ): void;
    trash(ids: string[], cb: (res: ChipNativeResult<null>) => void): void;
    /** Opens the system share sheet for these photos and videos. Calls back once the sheet is shown. */
    share(ids: string[], cb: (res: ChipNativeResult<null>) => void): void;
  };
  ChipStorage?: {
    getItem(key: string, cb: (value: string | null) => void): void;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
  };
  /** Host chores. The host sends the `hardwareBack` global event; JS calls `exit` when nothing is left to pop. */
  ChipApp?: {
    exit(): void;
  };
};
