# Chip — iOS host

The Lynx bundle needs a thin native shell. There is no `.xcodeproj` checked in
(Xcode generates a lot of noise); create it once and drop these files in.

## One-time setup (macOS + Xcode 16+)

1. **New project** → iOS → App. Product name `Chip`, interface *Storyboard* (we
   replace it), language *Swift*, bundle id `app.chip` (or yours).
2. Delete `Main.storyboard`, `SceneDelegate.swift`, `ContentView` etc. Remove the
   `UISceneDelegate`/`Main storyboard` keys from Info.plist, or simply replace
   Info.plist with the one in this folder.
3. Copy everything under `native/ios/Chip/` into the Xcode `Chip` group
   (AppDelegate, ViewController, ChipPhotoLoader, Modules/*, bridging header).
4. Build Settings → **Objective-C Bridging Header** = `Chip/Chip-Bridging-Header.h`,
   **User Script Sandboxing** = NO.
5. Signing & Capabilities: your team. Target iOS 15.0+.
6. Copy `native/ios/Podfile` next to `Chip.xcodeproj`, then:

   ```bash
   cd native/ios && pod install
   ```

   Open `Chip.xcworkspace` from now on.

## Running

- **Dev**: run `bun run dev` in the repo root, launch the app from Xcode on the
  simulator. `ViewController` loads `http://localhost:3000/main.lynx.bundle` in
  DEBUG builds and hot-reloads on save. On a physical device replace
  `localhost` with your Mac's LAN IP (rspeedy prints it).
- **Release**: `bun run build && bun run bundle:ios`, which copies
  `dist/main.lynx.bundle` into `native/ios/Chip/`. Add it to the target's
  *Copy Bundle Resources* once.

## What the native side does

| Module        | Backed by                                                        |
| ------------- | ---------------------------------------------------------------- |
| `ChipPhotos`  | PhotoKit (`PHAsset`, `PHAssetCollection`, `PHAssetChangeRequest`) |
| `ChipStorage` | `UserDefaults`                                                   |
| image loader  | `ChipPhotoLoader` resolves `chip-photo://<id>?size=thumb|full` through `PHImageManager`, registered with SDWebImage |

Re-dating sets `PHAsset.creationDate`; this is what Photos and every PhotoKit
gallery sort by. iOS does not let apps rewrite the original file's EXIF.
