/** Core domain types shared by the UI, the store and both photo providers. */

export interface Photo {
  id: string;
  /** Full-resolution URI the <image> element can load (content://, ph://, https://). */
  uri: string;
  /** Smaller thumbnail URI for grids. */
  thumbUri: string;
  width: number;
  height: number;
  /** Capture time in epoch milliseconds (EXIF DateTimeOriginal / PHAsset.creationDate). */
  takenAt: number;
  modifiedAt: number;
  isFavorite: boolean;
  mime: string;
  sizeBytes: number;
  /** Album ids this photo belongs to (user albums only). */
  albumIds: string[];
  fileName?: string;
  /** Videos share the photo shape; their `uri`/`thumbUri` load a poster frame into <image>. */
  mediaType: 'image' | 'video';
  /** Video length in ms; 0 for photos. */
  durationMs: number;
}

export interface Album {
  id: string;
  title: string;
  count: number;
  coverUri?: string;
  kind: 'user' | 'smart';
}

export interface MonthSummary {
  /** `YYYY-MM` */
  key: string;
  year: number;
  /** 1-12 */
  month: number;
  count: number;
  coverUri?: string;
}

export type PermissionStatus =
  | 'granted'
  | 'limited'
  | 'denied'
  | 'undetermined';

export interface PhotoQuery {
  /** Inclusive lower bound, epoch ms. */
  from?: number;
  /** Exclusive upper bound, epoch ms. */
  to?: number;
  albumId?: string;
  favoritesOnly?: boolean;
  limit?: number;
  offset?: number;
}

export interface PhotoInfo {
  id: string;
  fileName: string;
  path?: string;
  camera?: string;
  lens?: string;
  iso?: number;
  exposure?: string;
  aperture?: string;
  focalLength?: string;
  latitude?: number;
  longitude?: number;
}

/**
 * Everything the app needs from the platform photo library.
 * Implemented twice: `nativeProvider` (real device, via NativeModules.ChipPhotos)
 * and `mockProvider` (Lynx Explorer / tests).
 */
export interface PhotoProvider {
  readonly kind: 'native' | 'mock';
  requestPermission(): Promise<PermissionStatus>;
  getMonths(): Promise<MonthSummary[]>;
  getPhotos(query: PhotoQuery): Promise<Photo[]>;
  getAlbums(): Promise<Album[]>;
  getPhotoInfo(id: string): Promise<PhotoInfo>;
  /** A URL the <video> element can play (content:// on Android, file:// on iOS). */
  getVideoUri(id: string): Promise<string>;
  createAlbum(title: string): Promise<Album>;
  /** Moves photos into an album, out of any album they were in (on Android, into its folder). */
  addToAlbum(ids: string[], albumId: string): Promise<void>;
  /** Moves photos out of an album, back to the default location (DCIM/Camera on Android). */
  removeFromAlbum(ids: string[], albumId: string): Promise<void>;
  /** Deletes a user album. Its photos move to the default location (DCIM/Camera on Android); none are trashed. */
  deleteAlbum(albumId: string): Promise<void>;
  setFavorite(id: string, value: boolean): Promise<void>;
  /** Rewrites the capture date in the platform metadata (EXIF + MediaStore / PHAsset). */
  setDate(id: string, takenAt: number): Promise<void>;
  /** Moves photos to the system trash / Recently Deleted. May show a system prompt. */
  trash(ids: string[]): Promise<void>;
  /** Opens the system share sheet (Android chooser / UIActivityViewController) for these items. */
  share(ids: string[]): Promise<void>;
}
