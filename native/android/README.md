# Chip — Android host

A complete Gradle project with the Gradle wrapper checked in. Android Studio
is **not** required; the command-line SDK is enough.

## One-time setup (no IDE)

1. A JDK 17 or newer (`C:\Program Files\Java\jdk-23` is picked up automatically
   by the scripts; otherwise set `JAVA_HOME`).
2. Android SDK command-line tools in `%LOCALAPPDATA%\Android\Sdk` with
   `platform-tools`, `platforms;android-35` and `build-tools;35.0.0`:

   ```bash
   sdkmanager "platform-tools" "platforms;android-35" "build-tools;35.0.0"
   ```

   (`sdkmanager --licenses` first; on JDK 21+ set `SKIP_JDK_VERSION_CHECK=1`.)
3. `local.properties` next to this README containing `sdk.dir=<path to the SDK>`.

## Build and install

From the repo root:

```bash
bun run apk
```

builds the Lynx bundle, copies it into `app/src/main/assets/`, and assembles a
self-contained debug APK at `app/build/outputs/apk/debug/app-debug.apk`.

Enable *USB debugging* on the phone, plug it in, then:

```bash
bun run apk:install
```

(or copy the APK to the phone and open it; allow installs from unknown sources).

## Live-reload development

Build once with the dev-server flag, forward the port, and run `bun run dev`:

```bash
cd native/android && ./gradlew assembleDebug -PchipDev=true && adb reverse tcp:3000 tcp:3000
```

That APK loads `http://localhost:3000/main.lynx.bundle` and hot-reloads on save.

## No local toolchain at all

`.github/workflows/android.yml` builds the same APK on GitHub Actions. Push the
repo, open the Actions tab, download the `chip-debug-apk` artifact.

## What the native side does

| Module        | Backed by                                                                 |
| ------------- | ------------------------------------------------------------------------- |
| `ChipPhotos`  | `MediaStore` + `ExifInterface`; consent dialogs via `MediaStore.create*Request` |
| `ChipStorage` | `SharedPreferences`                                                       |
| images        | Fresco loads `content://media/...` directly; small requests get MediaStore thumbnails |

### Behaviour worth knowing

- **Re-dating** writes EXIF `DateTimeOriginal`, `DateTimeDigitized`, `DateTime`
  (plus offset/sub-second tags) and the MediaStore `DATE_TAKEN` column. Google
  Photos, Samsung Gallery and the system picker all follow. JPEG only; HEIC/PNG
  report an error instead of writing.
- **Trash** uses `MediaStore.createTrashRequest` (Android 11+) so photos land in
  the gallery's own trash with the normal 30-day recovery. Android 10 and older
  delete directly, with no recovery.
- **Albums** are folders. A photo belongs to one folder, so "add to album" moves
  the file into `Pictures/<Album>/` and "remove" moves it back to `DCIM/Camera/`.
- Android 11+ shows one system consent dialog per write batch; that is the OS,
  not Chip, and cannot be skipped by non-system apps.
- A failed bundle load or a Lynx error is painted in red on the screen and
  logged under the `Chip` tag: `adb logcat -s Chip`.
