import type { PhotoProvider } from '../types.js';
import { createMockProvider } from './mock.js';
import { hasNativePhotos, nativeProvider } from './native.js';

let current: PhotoProvider | null = null;

/** Native on a real host app, mock everywhere else (Lynx Explorer, tests). */
export function getProvider(): PhotoProvider {
  if (!current)
    current = hasNativePhotos() ? nativeProvider : createMockProvider();
  return current;
}

export function setProvider(p: PhotoProvider): void {
  current = p;
}

export { createMockProvider } from './mock.js';
