import { afterEach, describe, expect, test } from '@rstest/core';

import {
  FALLBACK_INSETS,
  parseInsets,
  readInsets,
  screenSize,
} from '../lib/screen.js';

type LynxGlobal = { lynx?: { __globalProps?: Record<string, unknown> } };

function setInsets(insets: unknown) {
  const g = globalThis as unknown as LynxGlobal;
  g.lynx ??= {};
  g.lynx.__globalProps = { ...g.lynx.__globalProps, insets };
}

describe('insets', () => {
  afterEach(() => setInsets(undefined));

  test('falls back when the host sent nothing', () => {
    setInsets(undefined);
    expect(readInsets()).toEqual(FALLBACK_INSETS);
    expect(readInsets().keyboard).toBe(0);
    expect(parseInsets(null)).toEqual(FALLBACK_INSETS);
    expect(parseInsets('nope')).toEqual(FALLBACK_INSETS);
  });

  test('reads every edge and the keyboard', () => {
    setInsets({ top: 44.6, bottom: 47.3, left: 0, right: 48, keyboard: 304 });
    expect(readInsets()).toEqual({
      top: 44.6,
      bottom: 47.3,
      left: 0,
      right: 48,
      keyboard: 304,
    });
  });

  test('missing fields are 0, not the fallback', () => {
    // An older host sends no keyboard; a hidden bar is simply absent.
    expect(parseInsets({ top: 30 })).toEqual({
      top: 30,
      bottom: 0,
      left: 0,
      right: 0,
      keyboard: 0,
    });
  });

  test('negative and non-numeric values are 0', () => {
    expect(
      parseInsets({
        top: -4,
        bottom: Number.NaN,
        left: '12',
        right: Number.POSITIVE_INFINITY,
        keyboard: -300,
      }),
    ).toEqual({ top: 0, bottom: 0, left: 0, right: 0, keyboard: 0 });
  });
});

describe('screenSize', () => {
  function setViewport(viewport: unknown) {
    const g = globalThis as unknown as LynxGlobal;
    g.lynx ??= {};
    g.lynx.__globalProps = { ...g.lynx.__globalProps, viewport };
  }
  afterEach(() => setViewport(undefined));

  test('follows the host viewport, e.g. after rotating to landscape', () => {
    setViewport({ width: 890, height: 400 });
    expect(screenSize()).toEqual({ width: 890, height: 400 });
  });

  test('ignores an empty or invalid viewport', () => {
    setViewport({ width: 0, height: 0 });
    expect(screenSize().width).toBeGreaterThan(0);
    setViewport({ width: Number.NaN, height: 400 });
    expect(Number.isFinite(screenSize().width)).toBe(true);
  });
});
