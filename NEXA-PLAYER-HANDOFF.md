# Nexa Player — Project Handoff

## Current video-player update (2026-12-23)
Updated directly on `main` in `zalalofficial/Nexa-Player`.

### Files changed
- `js/app.js` — control auto-hide/tap toggle, ratio switching, landscape/immersive calls, lock state, continuous swipe gestures.
- `css/style.css` — ratio sizing overrides, compact landscape controls, lock visibility and gesture feedback.
- `index.html` — added the video Lock/Unlock control.
- `native/MediaScannerPlugin.java` — added immersive system-bar control, window brightness control and media-volume control.

### Requested behavior implemented in source
- Controls auto-hide after 5 seconds while playing; a tap toggles them.
- 16:9, 4:3, 1:1 and Fill video display modes.
- Landscape orientation with Android status/navigation bars hidden; restore on close.
- Compact controls in landscape.
- Horizontal swipe seeks continuously.
- Vertical swipe on left adjusts brightness; right adjusts media volume.
- Lock hides all controls/gestures except the Unlock control.

### Validation / status
- JavaScript syntax parse: passed.
- CSS brace balance: passed.
- Java brace balance and native method presence: passed.
- GitHub Actions APK build: NOT started.
- Device Preview / runtime behavior: NOT yet verified.
- User must inspect Preview and explicitly approve before starting an APK build.

### Preserve launcher icon
Do not modify `assets/icon.png` or icon-generation/verification sections in `.github/workflows/build-android.yml` unless the user explicitly requests an icon change. The current launcher icon implementation is confirmed working.
