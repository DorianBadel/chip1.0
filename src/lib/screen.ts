import { useGlobalPropsChanged, useState } from '@lynx-js/react';

/**
 * Screen size in CSS px. The Android host pushes the current window size as
 * `lynx.__globalProps.viewport` (it changes on rotation); otherwise
 * `SystemInfo`, which is fixed at launch. The web preview can report 0 when
 * the view is created before it has a size, so anything implausible falls
 * back to a phone-sized default.
 */
export function screenSize(): { width: number; height: number } {
  const viewport =
    typeof lynx === 'undefined' ? undefined : lynx.__globalProps?.viewport;
  if (
    viewport &&
    Number.isFinite(viewport.width) &&
    Number.isFinite(viewport.height) &&
    viewport.width > 0 &&
    viewport.height > 0
  )
    return { width: viewport.width, height: viewport.height };
  const si = (
    globalThis as {
      SystemInfo?: {
        pixelWidth?: number;
        pixelHeight?: number;
        pixelRatio?: number;
      };
    }
  ).SystemInfo;
  const ratio = si?.pixelRatio && si.pixelRatio > 0 ? si.pixelRatio : 1;
  const width = (si?.pixelWidth ?? 0) / ratio;
  const height = (si?.pixelHeight ?? 0) / ratio;
  return {
    width: Number.isFinite(width) && width >= 200 ? width : 390,
    height: Number.isFinite(height) && height >= 300 ? height : 844,
  };
}

export function screenWidth(): number {
  return screenSize().width;
}

export type Insets = {
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** Keyboard (IME) height; 0 while it is closed. It covers the nav bar. */
  keyboard: number;
};

/**
 * Used until (or unless) the host reports real insets: the web preview and
 * iOS. Chosen so the layout matches a typical gesture-nav phone.
 */
export const FALLBACK_INSETS: Insets = {
  top: 40,
  bottom: 24,
  left: 0,
  right: 0,
  keyboard: 0,
};

/** Cleans up an insets object from the host: anything missing or invalid is 0. */
export function parseInsets(raw: unknown): Insets {
  if (!raw || typeof raw !== 'object') return FALLBACK_INSETS;
  const r = raw as Partial<Record<keyof Insets, unknown>>;
  const pick = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
  return {
    top: pick(r.top),
    bottom: pick(r.bottom),
    left: pick(r.left),
    right: pick(r.right),
    keyboard: pick(r.keyboard),
  };
}

/**
 * System-bar insets in CSS px. Android draws edge to edge and pushes the real
 * status/nav bar and keyboard sizes as `lynx.__globalProps.insets` whenever
 * they change. `lynx` is injected into the bundle's scope, not set on
 * `globalThis`, so it must be read by name (as `readTheme` does).
 */
export function readInsets(): Insets {
  return parseInsets(
    typeof lynx === 'undefined' ? undefined : lynx.__globalProps?.insets,
  );
}

export function useInsets(): Insets {
  const [insets, setInsets] = useState(readInsets);
  useGlobalPropsChanged(() => setInsets(readInsets()));
  return insets;
}
