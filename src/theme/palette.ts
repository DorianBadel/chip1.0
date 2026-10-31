import { useGlobalPropsChanged, useState } from '@lynx-js/react';

/**
 * Hex mirror of the colour tokens in `tokens.css`, one set per theme.
 *
 * Needed wherever a CSS variable cannot be resolved: inline SVG content (the
 * `<svg>` element renders in its own context, so `currentColor`/`var()` do not
 * inherit) and main-thread style writes. Keep in sync with tokens.css.
 */
const dark = {
  bg: '#000000',
  canvas: '#0c0c0c',
  panel: '#070707',
  panelRaised: '#151515',
  line: '#2e2e2e',
  lineStrong: '#5a5a5a',
  fg: '#ffffff',
  muted: '#a4a4a4',
  subtle: '#6e6e6e',
  chip: '#f2b33d',
  chipDeep: '#c98a14',
  danger: '#ff5a4e',
  ok: '#7ddc8a',
  onAccent: '#0b0a05',
};

export type PaletteToken = keyof typeof dark;

const light: Record<PaletteToken, string> = {
  bg: '#f4f3ee',
  canvas: '#ffffff',
  panel: '#faf9f5',
  panelRaised: '#ffffff',
  line: '#d6d4cb',
  lineStrong: '#9a978c',
  fg: '#121411',
  muted: '#5a5c57',
  subtle: '#8c8e88',
  chip: '#d9951a',
  chipDeep: '#a86f0c',
  danger: '#d93a2e',
  ok: '#2f9a45',
  onAccent: '#0b0a05',
};

export type Theme = 'light' | 'dark';

export const palettes: Record<Theme, Record<PaletteToken, string>> = {
  dark,
  light,
};

/** The palette `resolveColor` reads. `App` points it at the system theme before rendering. */
export let palette: Record<PaletteToken, string> = dark;

export function setPaletteTheme(theme: Theme): void {
  palette = palettes[theme];
}

/** The system theme, from the host's `lynx.__globalProps.theme`. Dark when the host sends none. */
export function readTheme(): Theme {
  // `lynx` is injected per module, not hung on globalThis.
  if (typeof lynx === 'undefined') return 'dark';
  return lynx.__globalProps?.theme === 'light' ? 'light' : 'dark';
}

/** Re-renders when the host switches the system theme. */
export function useTheme(): Theme {
  const [theme, setTheme] = useState(readTheme);
  useGlobalPropsChanged(() => setTheme(readTheme()));
  return theme;
}

const cssVarToToken: Record<string, PaletteToken> = {
  '--bg': 'bg',
  '--canvas': 'canvas',
  '--panel': 'panel',
  '--panel-raised': 'panelRaised',
  '--line': 'line',
  '--line-strong': 'lineStrong',
  '--fg': 'fg',
  '--muted': 'muted',
  '--subtle': 'subtle',
  '--chip': 'chip',
  '--chip-deep': 'chipDeep',
  '--danger': 'danger',
  '--ok': 'ok',
  '--on-accent': 'onAccent',
};

/**
 * Accepts a token name, a `var(--token)` string or any CSS colour literal and
 * returns a concrete colour an SVG can use, in the current theme.
 */
export function resolveColor(
  color: PaletteToken | string | undefined,
  fallback: PaletteToken = 'fg',
): string {
  if (!color) return palette[fallback];
  const direct = (palette as Record<string, string>)[color];
  if (direct) return direct;
  const m = /^var\((--[a-z-]+)\)$/.exec(color.trim());
  if (m) {
    const token = cssVarToToken[m[1]!];
    if (token) return palette[token];
  }
  return color;
}
