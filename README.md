# Chip

Your own photo-tidying app. Swipe through today, the last week or any month,
trash what's junk, sort the keepers into albums, and fix wrong capture dates
right in the photo's metadata. No swipe limits, no subscription, no account.

Built with **Bun** + **Lynx** (ReactLynx, rspeedy). Everything that touches the
photo library is native (Kotlin on Android, Swift on iOS) behind one small
module contract, so each platform behaves like its own gallery would.

## Features

- **Browse**: Today · Recent (3–30 days, configurable) · every month as a bento
  tile · Favorites · Albums.
- **Viewer**: swipe left/right to page, swipe up to trash, swipe down to
  favorite (directions configurable). Gestures run on Lynx's main thread, so
  the card tracks your finger.
- **Trash is staged**: nothing is deleted until you empty it. Undo from the
  toast, restore per photo or all at once.
- **Albums**: add/remove from the viewer, create inline.
- **Change date**: steppers for year/month/day/hour/minute plus quick presets.
  Writes EXIF + MediaStore on Android and `PHAsset.creationDate` on iOS, so
  every gallery agrees.
- **Details**: camera, lens, exposure, GPS, file path.
- Dark bento UI in the spirit of [getcroc.com](https://getcroc.com): near-black
  canvas, hairline borders, JetBrains Mono, one warm accent (the chip).

## Project layout

```
src/
  App.tsx                 router + toast host
  theme/                  tokens.css (palette, type, rhythm), base.css (layout utilities)
  ui/                     icons (inline SVG), primitives, bento grid
  lib/
    types.ts              Photo / Album / PhotoProvider contract
    store.ts              app state, navigation, actions, persistence
    dates.ts              grouping + formatting helpers
    provider/native.ts    NativeModules.ChipPhotos → Promise wrapper
    provider/mock.ts      deterministic fake library for Lynx Explorer & tests
  screens/                Home, Grid, Viewer (+ Date/Album/Info sheets), Albums, Settings, Permission
  typing.d.ts             the native module contract (keep in sync with native/)
native/
  android/                complete Gradle project with the Kotlin modules
  ios/                    Swift modules + loader + Podfile (create the Xcode project once, see README)
```

## Develop

```bash
bun install
bun run dev        # prints a QR code; scan it with Lynx Explorer
```

Lynx Explorer has no photo access, so the app runs against the mock library
there (420 generated photos). Use it for all UI work. The real library is used
automatically when the `ChipPhotos` native module is present.

The dev server also serves a **browser preview** of the same bundle (Lynx for
Web) at `http://localhost:3000/__web_preview?casename=%2Fmain.web.bundle`.
Open it at a phone-sized viewport to click through every screen without a
device.

```bash
bun run check      # biome lint + format
bun run test       # rstest (store, dates, smoke render)
bun run build      # dist/main.lynx.bundle
bun run bundle:android   # copy the bundle into the Android assets
bun run bundle:ios       # copy the bundle next to the iOS sources
```

## Run on a device

- **Android**: `bun run apk` then `bun run apk:install` (command-line SDK, no
  Android Studio), or let GitHub Actions build the APK. See
  [native/android/README.md](native/android/README.md).
- **iOS**: create the Xcode project once and add the Swift files. See
  [native/ios/README.md](native/ios/README.md).

## Native contract

`src/typing.d.ts` is the single source of truth. Every method is callback
based and resolves `{ ok, data?, error? }` (except `requestPermission`, which
returns the status string). Adding a feature means: add it to the TypeScript
declaration, to `PhotoProvider` + the mock, then to both native modules.

## Platform notes

| Capability     | Android                                                 | iOS                                       |
| -------------- | ------------------------------------------------------- | ----------------------------------------- |
| Re-date        | EXIF tags + `DATE_TAKEN` (consent dialog on 11+)         | `PHAsset.creationDate`                    |
| Trash          | `createTrashRequest` → gallery trash, 30-day recovery    | `deleteAssets` → Recently Deleted         |
| Favorites      | `IS_FAVORITE` (11+), local fallback below                | `isFavorite`                              |
| Albums         | Folders under `Pictures/` (one per photo, moves the file)| User albums (many per photo)              |
| Limited access | `READ_MEDIA_VISUAL_USER_SELECTED` → `limited`            | `.limited` → `limited`                    |
