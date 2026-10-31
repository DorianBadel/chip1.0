# Chip — system-bar audit (Xiaomi, Android 16, 3-button nav)

Status: **partial, stopped early**. Steps 1 and 2a–2e are done. Steps 2f, 2g, 3 (gesture nav) and 4 (landscape) were **not run**. See "Incident" below: taps in the viewer changed two real photos, so I stopped tapping.

All pixel values are screen px (1200×2670, 480 dpi, so 3 px = 1 dp).

## ⚠ Incident: two real photos changed (needs repair)

While I was screenshotting the viewer sheets, two photos were changed without my intending it:

| File | Before | Now |
|---|---|---|
| `IMG_20241026_171536282.jpg` (mug photo, 1st in Today) | `DCIM/Camera/` (shown in the info sheet, `viewer_info.png`) | **Trashed** (Android MediaStore trash) at `Pictures/Beer/.trashed-1795623849-IMG_20241026_171536282.jpg`. It is recoverable, not deleted. The system expiry stamp is 1795623849 (≈ 25 Nov 2026). |
| `IMG_20241026_165455356.jpg` (snow/cabin photo, 2nd in Today) | `DCIM/Nature/` (according to the app's "Moved out of Nature" toast) | `DCIM/Camera/` |

Nothing else has been changed. Every other 26-Oct-2024 file is where MediaStore lists it.

My inputs, in order:
1. A swipe-up ×3 on the open Details sheet, to test whether it scrolls.
2. A tap on X in the Change-date sheet.
3. A tap on the first bottom-bar icon (add-to-album), which opened the Albums sheet. That sheet already said "Now in Beer", and the header read `1 / 33 · Beer` (`viewer_album.png`).
4. A tap on "Move out", meant to undo the move. Afterwards the viewer showed `1 / 32` with the toast "Moved out of Nature" (`incident_after_move_out_tap.png`).

Likely cause, not proven: the swipe-ups on the Details sheet, and probably the one on the Change-date sheet, were passed through to the viewer's main-thread swipe gesture underneath. Swipe up = Trash, and other directions move to an album. That would mean **sheets don't block the viewer's swipe gesture**, which is a bug in its own right. After the mug photo left the deck, "Move out" then acted on the next photo.

Repair: on the phone, Chip → Trash → restore the mug photo. Then move it out of Beer, back to the camera roll. Then put `IMG_20241026_165455356` back into Nature. I can do this by adb if you OK it, but the owner doing it by hand is safer.

## 1. Device facts

- `wm size`: Physical size: 1200x2670
- `wm density`: 480
- `ro.build.version.release`: 16
- `settings get secure navigation_mode`: 0 (3-button)
- `settings get global force_fsg_nav_bar`: 0
- `settings get system accelerometer_rotation`: 1, `user_rotation`: 0. Recorded but not changed.
- app.chip window (`dumpsys window windows`): frame `[0,0][1200,2670]`, `sim={adjust=resize}`, flags `LAYOUT_IN_SCREEN LAYOUT_INSET_DECOR DRAWS_SYSTEM_BAR_BACKGROUNDS`, `EDGE_TO_EDGE_ENFORCED`, `layoutInDisplayCutoutMode=always`.
- InsetsSource (from `dumpsys window`):
  - `type=statusBars frame=[0,0][1200,134] visible=true`
  - `type=navigationBars frame=[0,2528][1200,2670] visible=true` (142 px = 47.3 dp)
  - `type=tappableElement frame=[0,0][1200,134]` (top) and `frame=[0,2528][1200,2670]` (bottom)
  - `type=mandatorySystemGestures frame=[0,0][1200,170]` (top) and `[0,2528][1200,2670]` (bottom)
  - `type=ime frame=[0,0][0,0] visibleFrame=[0,1756][1200,2670] visible=false`, IME insets hint bottom = 914
- View hierarchy: `dumpsys activity top` hits `DUMP TIMEOUT (10000ms)` on this device before it reaches app.chip, and the targeted `dumpsys activity activity app.chip` returns nothing useful. I used `uiautomator dump` instead (`uiautomator_3btn.xml`):
  - `android:id/content` FrameLayout `[0,0][1200,2670]` → root FrameLayout `[0,0][1200,2670]` → LynxView (focusable FrameLayout) `[0,0][1200,2670]`. On Home its inner ScrollView is `[0,162][1200,2670]`.
  - NavBarScrim is a plain View, so uiautomator doesn't list it. From pixels on every screen: a 3 px `#2E2E2E` hairline at y 2528–2530, then `#000000` down to 2669. So the scrim sits exactly on the nav-bar inset (142 px) and is opaque, which means anything the app lays out below y 2528 is invisible.

## 2. Screens in 3-button mode

Nav bar top is y = 2528 on every screen.

| Screenshot | Last content fully visible? | Gap (+) / overlap (−) to nav bar top | Can be pulled further? |
|---|---|---|---|
| `home_top.png` / `home_bottom.png` | Yes. The stats card ("0 deleted / 0 B freed / 0 sorted / 0 re-dated") bottom border is at 2501–2503. | **+24 px** (2504–2527 empty) | No (at rest after an extra fling) |
| `albums_top.png` / `albums_bottom.png` | **No.** The last card (WhatsApp) body runs from 2321 and should be 340 px plus a 3 px border (≈ 2321–2663). Its "11 photos" line is cut by the nav bar. | **−136 px** (card bottom at ≈ 2663 against 2528), plus no bottom padding at all | **No.** `albums_bottom_pull.png` was taken with the finger held mid-drag and is identical, so the list cannot reveal the rest. |
| `settings_top.png` / `settings_bottom.png` | Yes. Nothing to scroll; the last text (About paragraph) ends at y 2309. | **+218 px** | n/a (does not scroll) |
| `grid_today_top.png` / `grid_today_bottom.png` | Yes. The last row (two dark screenshots, "Thu 26 Oct 2023") ends at ≈ 2459, estimated from the 366 px row pitch because the thumbnails are black at the edge. | **≈ +68 px** | No |
| `viewer.png` | Yes. The bottom quick-album bar icons are at 2455–2497 and the photo ends at 2402. The top bar (back, date, share, info) sits below the status bar, with the back chevron at ≈ 218–225. | **+30 px** below the icons | n/a |
| `viewer_info.png` / `viewer_info_scrolled.png` | **No.** The last row "ID 1000010241" is cut: its glyphs start at 2505 and are sliced at 2527. Any rows after it are hidden. | **≥ −25 px** (the rest of the ID row and the sheet's bottom padding) | **No.** Swipes do not scroll the sheet, and they appear to reach the viewer underneath (see Incident). |
| `viewer_date.png` | **No.** The primary "✓ Apply to photo" button (yellow `#F2B33D`) starts at 2448 and only 80 px of it shows. Its label baseline is cut. | ≈ **−65 to −80 px** (button ≈ 145–160 px tall) | **No** (the swipe left the screen pixel-identical) |
| `viewer_album.png` | Sheet with the keyboard open. The search field auto-focuses, the IME is up (top ≈ 1756), and the sheet's list area is clipped just above the keyboard suggestion strip ("BoardGames / 5 photos" cut at ≈ 1755). The rest of the sheet is pushed up correctly. | n/a | Not tested further |

Not done: 2f `albums_new_album_keyboard` and 2g `trash_footer`.

## 3. Gesture navigation — not run

This needs changing a system setting (`force_fsg_nav_bar` / overlay). I stopped before it because of the incident. Nav mode is untouched: `navigation_mode=0`, `force_fsg_nav_bar=0`.

## 4. Landscape — not run

Rotation settings are untouched (`accelerometer_rotation=1`, `user_rotation=0`).

## 5. Problems found

1. **Albums list: last card hidden behind the nav bar** (`albums_bottom.png`, `albums_bottom_pull.png`). The list has no bottom inset padding. About 136 px of the last card ("11 photos" and the card's bottom border) sits under the opaque NavBarScrim and can't be scrolled into view. Home has +24 px and the Today grid ≈ +68 px, so they handle it and Albums doesn't.
2. **Change-date sheet: "Apply to photo" half hidden** (`viewer_date.png`). The primary action button runs under the nav bar (≈ 65–80 px hidden, label cut) and the sheet doesn't scroll. This is the most serious one, because it's the key action of the app.
3. **Details sheet: last row (ID) cut** (`viewer_info.png`, `viewer_info_scrolled.png`). The sheet's bottom doesn't account for the nav inset and it can't be scrolled.
4. **Album sheet with keyboard** (`viewer_album.png`). The list is cut at the keyboard's top edge mid-row ("5 photos" sliced). That's acceptable for a scroll area, but there is no bottom padding/fade.
5. **Sheets don't capture vertical swipes** (Incident; `incident_after_move_out_tap.png`, `incident_current_state.png`). A swipe on an open sheet seems to reach the viewer's main-thread gesture and trash or move the photo underneath. This isn't strictly a system-bar issue, but it's destructive.
6. Minor, not system-bar: the Details sheet shows the size as "1856 × 4096 · 9 B" (`viewer_info.png`). A 9-byte file size is clearly wrong (the file is 1,464,868 bytes).
7. Minor: the Home hero tile above "Today" renders as an empty dark block (`home_top.png`).
8. No problems at the status bar on any screen tested. All headers start at ≥ 162 px, below the 134 px status bar.

## Repair (16:27–16:34 UTC)

Both photos are back in their original folders with their original sizes and modified times. Commands and output are in `repair_before.txt` and `repair_after.txt`.

- **Cabin photo** (`IMG_20241026_165455356.jpg`): moved back with Chip's UI. In the viewer I opened the album sheet, typed "Nature" and tapped the Nature row. It is now in `DCIM/Nature/`.
- **Mug photo** (`IMG_20241026_171536282.jpg`): Chip's UI couldn't do this one.
  - Chip's Trash tile showed 0, Xiaomi Gallery's Recently deleted doesn't list MediaStore-trashed items, and Google Photos is disabled on this phone. So I un-trashed it with `content update --uri content://media/external/images/media/1000010241 --bind is_trashed:i:0`.
  - I then opened it in Chip's viewer and tapped the "+" album button. That single tap **moved it to Food and trashed it again** (`incident2_plus_tap_moved_to_food.png`; toast "Moved to Food"; file became `DCIM/Food/.trashed-1795624339-…`).
  - I stopped using Chip, un-trashed it again, and set `relative_path=DCIM/Camera/` through `content update`.
  - It is now in `DCIM/Camera/`, `_id` 1000010241 unchanged, `date_modified` 1729955736 unchanged, no `.trashed` copies left.

Other `.trashed-*` files on the phone have expiry stamps 1795620683 and 1795622234, which means they were trashed at ≈15:31 and ≈15:57 UTC. That is before this session started (16:16 UTC), so they aren't mine and I left them alone. Chip's in-memory cache is stale ("+32 on this day", 9971 photos) until it reloads.

## More bugs found during the repair

9. **One tap on the viewer's bottom album bar can move a photo to an unrelated album *and* system-trash it**, with no consent dialog. A tap on the "+" button produced "Moved to Food" plus a `createTrashRequest`. This happened twice: earlier the same "+" tap coincided with the move to Beer. The trash call bypasses Chip's own staged Trash (`trash()` in the native module is only meant to run from `emptyTrash`), so Chip's Trash shows 0 and its Restore can't recover the photo. This looks like the viewer's main-thread gesture misreading a zero-distance tap (adb `input tap`, but quick real taps could do the same) as a swipe/fling. The most dangerous bug found.
10. **Album sheet + keyboard:** after typing in the search field, the whole sheet disappears and only a dimmed backdrop and the keyboard remain (`album_sheet_keyboard_hides_sheet.png`). It comes back when the keyboard closes. The sheet is positioned for the IME inset twice, or off-screen, under `adjust=resize`.
