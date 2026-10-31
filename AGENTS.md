# AGENTS.md

Chip is a ReactLynx (Lynx + rspeedy) photo-tidying app with native photo-library
modules. Use **Bun** for every script.

## Read in advance

- Lynx: [llms.txt](https://lynxjs.org/next/llms.txt) — the entry point to all Lynx docs. Read it before any Lynx task.
- Rsbuild: <https://rsbuild.rs/llms.txt> · Rspack: <https://rspack.rs/llms.txt>

## Commands

- `bun run dev` — dev server + QR code for Lynx Explorer
- `bun run build` — production bundle in `dist/`
- `bun run check` — Biome lint + format (auto-fix)
- `bun run test` — Rstest
- `bun run bundle:android` / `bun run bundle:ios` — copy the built bundle into the native hosts
- `bun run apk` / `bun run apk:install` — build the self-contained Android debug APK with the command-line SDK and install it over USB (no Android Studio)

## Seeing the app

`bun run dev` also serves a browser preview of the Lynx bundle at
`http://localhost:3000/__web_preview?casename=%2Fmain.web.bundle` (the `web`
environment in `lynx.config.ts`). Open it in the in-app browser at a phone
viewport and drive it: every screen, sheet and action works there against the
mock library. The Lynx view renders inside a shadow root, so locate elements by
text via `document.querySelector('lynx-view').shadowRoot` rather than `find`.
Mouse drags do not produce touch events; test swipes by dispatching synthetic
`TouchEvent`s. Taps from script need pointer events (`pointerdown`/`pointerup`
+ `click` on the element); synthetic touch events alone do not fire `bindtap`.
CSS animations pause while the pane is hidden, so take a screenshot (which
fronts the pane) before timing a transition. Always look at the result of a UI
change here before reporting it.

## Conventions

- Elements are Lynx elements (`view`, `text`, `image`, `list`, `scroll-view`,
  `svg`, `input`), not DOM. Text must live inside `<text>`.
- Gestures that must track the finger use main-thread scripts (`'main thread'`
  directive, `main-thread:bindtouch*`, `useMainThreadRef`, `runOnBackground`).
  Keep them free of non-serializable captures.
- `<input>` is uncontrolled: use `default-value`, read `e.detail.value`, remount
  with `key` to clear.
- `list` gap props go in a style *string* (`list-main-axis-gap`), not the object form.
- State lives in `src/lib/store.ts`; screens select with `useStore(selector)`.
  Actions are optimistic and roll back on native failure.
- Design tokens in `src/theme/tokens.css`. No hard-coded colours in components.
- The native contract is `src/typing.d.ts`. Any change there must be mirrored in
  `src/lib/provider/{native,mock}.ts`, `native/android/.../ChipPhotosModule.kt`
  and `native/ios/.../ChipPhotosModule.swift`.
- `.ts` files are parsed as TSX by the test loader: write generics as
  `function f<T>()`, never `const f = <T>() =>`.
- `useStore` selectors must return stable references (no `.filter()`/`.map()`
  inside the selector); derive with `useMemo` afterwards, or the screen
  re-renders forever and stops receiving taps.
- Background-thread events are plain JSON: there is no `stopPropagation`. Lay
  out nested tappables as siblings instead, and avoid `catchtap`.
- `<svg content>` renders in isolation: `currentColor` and `var()` do not
  resolve. Pass colours through `resolveColor` (see `src/ui/primitives.tsx`).
- Overlays use `position: absolute` inside a full-screen `.overlay`, never
  `position: fixed`.
- `runOnBackground(fn)` must be called *inside* the `'main thread'` function.
- Navigation: `App.tsx` renders every route in the stack as a `.layer`; lower
  layers stay mounted (scroll position survives), the top one slides in, and a
  popped route is kept for one `.layer-exit` animation. A screen must not call
  `nav.pop()` from an effect unless `nav.current()` is itself.
- Hardware back: Android sends the `hardwareBack` global event; `goBack()` in
  the store asks `registerBackHandler` handlers (open sheets) first, then pops,
  then calls `ChipApp.exit()`.
- Viewer paging never remounts: slides are keyed by photo id at
  `left = deckIndex * width`, the strip is translated on the main thread, and
  the background commits the index just before the animation ends. Only the
  centre slide loads the full-resolution file; neighbours use the thumbnail.
- Lynx has no `backdrop-filter`; frosted bars are a blurred, tinted copy of the
  photo clipped inside the bar. Image-load errors (code 301xx) stay in logcat and
  must not reach the native error overlay.

## Verifying

Always run `bun run check && bun run test && bun run build` before finishing.
Native code cannot be compiled here; keep Kotlin/Swift changes small and
mirror the TypeScript contract exactly.
