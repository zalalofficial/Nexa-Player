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

## Sleep Timer update (2026-12-23)

Updated directly on `main` in `zalalofficial/Nexa-Player`.

### Files changed
- `index.html` — loads `js/sleep-timer.js`.
- `js/sleep-timer.js` — adds a Sleep Timer entry in Settings, preset durations (5, 10, 15, 30, 45, 60 minutes), custom duration (1–600 minutes), live countdown, cancel action, and persisted deadline.
- `NEXA-PLAYER-HANDOFF.md` — updated project status.

### Behavior
- Timer pauses both the HTML audio player and video player when the deadline is reached.
- Deadline is stored in localStorage and rechecked on media time updates, app visibility/focus changes, page show, and a one-second interval. If the app is background-throttled, expiry is checked when execution resumes.
- Timer state survives ordinary app navigation and app relaunch until it expires or is cancelled.

### Validation / status
- Sleep Timer JavaScript syntax parse: passed.
- Script inclusion in index.html: passed.
- Launcher icon and Android build workflow were not modified.
- Preview/device runtime: NOT yet verified.
- APK build: GitHub Actions run #110 (run ID 51222165230) was auto-triggered by the prior push before the workflow trigger was changed. It was observed in progress; no APK should be delivered or treated as approved until the user reviews Preview and explicitly approves.

### Working baseline protection
The user confirmed the prior video-player update works on-device, including all previous controls, video ratio/fullscreen/lock controls, seeking and brightness/volume gestures. Preserve these behaviors and the confirmed launcher icon in future changes.

### Build approval safeguard
- `.github/workflows/build-android.yml` now uses manual `workflow_dispatch` only; pushes to `main` no longer automatically start APK builds.
- This change only alters the workflow trigger. The Android build steps and confirmed launcher-icon generation/verification sections are preserved.
- The already-triggered run #110 could not be cancelled with the available GitHub connection. Do not treat its output as user-approved; verify its final status separately if needed.


## Audio Player Themes update (2026-12-23)

Added a theme picker to the full audio player screen on `main`.

### Themes
- Emerald, Ocean Blue, Royal Violet, Sunset, Rose, Midnight, and Monochrome.
- Theme chooser is opened from the new Theme control in the audio player's lower control row.
- Themes change the player background glow, accent color, artwork placeholder styling, visualizer and main play button.
- Selected theme is saved in localStorage (`nexaAudioPlayerTheme`) and restored on subsequent player openings.

### Files changed
- `index.html` — loads the audio player theme stylesheet and script.
- `css/player-themes.css` — theme palettes and picker layout.
- `js/player-themes.js` — theme selection, persistence and dynamic player-screen integration.
- `NEXA-PLAYER-HANDOFF.md` — updated handoff.

### Validation / status
- Source added to GitHub `main`; not yet tested in Acode Preview or on device.
- APK build has NOT been started. The user wants to review Preview and approve a build later.
- Existing video player controls and launcher icon workflow remain untouched.


## Folder navigation and display fix (2026-12-23)

Updated `js/library-features.js` on `main`.

### Changes
- Folder grouping now displays only the final directory name (for example, `download audio`) instead of the full storage path or filename.
- Handles both directory-only paths and older Android full file paths by detecting and removing a filename segment.
- Added a sticky quick-navigation strip on the Folders page with Home, Music, Video, Playlists and Settings shortcuts, so users can switch pages without relying on the Android Back button.
- Existing bottom navigation remains in place.

### Validation / status
- Source updated directly from the latest `main` version.
- Acode Preview and device runtime: NOT yet verified.
- APK build: NOT started; manual approval is still required.
- No launcher-icon files, video-player controls, native Android code, or build workflow were changed.


## Home search UI update (2026-12-23)

Updated on `main`.

### Behavior
- The Home header shows a compact search icon instead of a permanently visible search field.
- Tapping the icon expands the search field and focuses it automatically.
- Tapping the header icon again, the close (×) control, or pressing Escape closes search; closing clears the query and returns from Search Results to Home.
- Search results continue to use the existing media-search logic.

### Files changed
- `index.html` — added the accessible search toggle button and identified the collapsible search area.
- `css/style.css` — collapsed search area by default and added a short expand animation.
- `js/app.js` — added open/close, focus, Escape and close-state behavior.
- `NEXA-PLAYER-HANDOFF.md` — updated project handoff.

### Validation / status
- Source-level checks: pending after GitHub updates.
- Acode Preview/device runtime: not yet verified.
- APK build: NOT started; manual approval is still required.
- Existing video controls, audio themes, folder navigation and launcher icon workflow were not intentionally changed.


## Settings page refresh (2026-12-23)

Updated on `main`.

### Changes
- Reorganized Settings into Playback, Appearance, Library & Storage, and App sections.
- Kept Autoplay next song and Accent color preferences.
- Added media library counts, local-media information, clear Recently Played, and reset app preferences (only Autoplay and Accent color).
- Retained device scan and Import Music/Video actions.
- Added a redesigned Developer card for Zalal Khan Rony. Facebook profile link is pending the exact URL from the user.
- Sleep Timer remains available through the existing injected Settings action; the new Settings row opens it.

### Validation / status
- JavaScript syntax and CSS brace balance: to be checked after commit.
- Acode Preview/device runtime: not yet verified.
- APK build: NOT started; manual approval remains required.
- No native Android code, launcher icon, video controls, or build workflow changes.


## Developer Facebook link (2026-12-23)

- Added the user's confirmed Facebook profile URL to the Developer card: https://www.facebook.com/its.jkrrony
- The link opens in a new tab/window with `noopener noreferrer`.
- Updated `js/app.js` and `css/premium.css`.
- Source-level update completed; Acode Preview/device runtime has not yet been checked.
- APK build has NOT been started; manual approval is still required.


## Audio player motion, mini-player visibility and developer photo (2026-12-23)

Updated source on `main`.

### Changes
- Expanded all seven audio themes from color-only palettes into distinct playback motion styles: rotating disc, floating wave, violet pulse, sunset sway, rose heartbeat, midnight orbit and monochrome float.
- Added a different animated visualizer rhythm for each theme. Artwork and visualizer animations stop when audio is not playing; reduced-motion preferences are respected.
- Floating mini-player is hidden on initial app load, appears when a cached/restored or selected audio track is loaded, and hides while the video player is open. It returns after video closes if an audio track remains loaded.
- Replaced the Developer card letter avatar with the repository image at `assets/zalal-khan-rony.jpg`.
- Added consistent touch feedback and transitions for buttons, cards and navigation.

### Files changed
- `js/app.js`
- `css/player-themes.css`
- `css/premium.css`
- `NEXA-PLAYER-HANDOFF.md`

### Validation / status
- Source-level validation pending immediately after update.
- Acode Preview / device runtime not yet tested.
- No launcher icon assets or workflow sections changed.
- No APK build started for this update; review Preview before requesting another build.


## Notification Play after dismissing the app task (2026-12-23)

Updated native notification routing on `main`.

### Changes
- When Android removes Nexa Player from Recents, the native playback service marks the WebView task as unavailable and keeps the media notification in a paused state.
- Media-session actions no longer get reported as handled by a stale/detached Capacitor plugin. The notification Play action falls back to launching MainActivity with the saved media command.
- MainActivity clears the task-removed flag on a fresh launch; the existing startup scan/restore flow then consumes the pending Play command and resumes the previously selected track.

### Files changed
- `native/MediaPlaybackService.java`
- `native/MediaScannerPlugin.java`
- `native/MainActivity.java`
- `NEXA-PLAYER-HANDOFF.md`

### Expected behavior / limitations
- Intended for dismissing the app from Recents or leaving it in the background. Android Settings > Force stop prevents app/service notification actions until the user manually launches the app again.
- The app still uses its WebView audio engine; this update routes notification Play through a fresh activity and playback restore. It is not a fully independent native audio engine.
- Runtime validation on a physical device and a new APK build are still required.
- Launcher icon assets and workflow icon-generation/verification steps were not changed.


## Audio visual redesign, mini-player behavior and native playback (2026-12-23)

### Implemented on main
- `js/player-themes.js`: replaced the previous color variants with seven choices: Default Disc, Vinyl Record, Cassette Tape, Bubble, CD Disc, Spectrum and Heartbeat.
- `css/player-themes.css`: added separate artwork silhouettes, textures and animations for the seven concepts. Default/Vinyl/CD rotate as discs; cassette has a tape body and reels; bubbles float; spectrum animates bars; heartbeat pulses.
- `js/app.js`: mini-player now remains available whenever a track is loaded, including while paused; hides while the app is backgrounded or video modal is open; swipe down dismisses it without pausing audio. The selected native content URI is sent to the native service for preloading.
- `native/MediaScannerPlugin.java`: added `setNativePlaybackSource` bridge.
- `native/MediaPlaybackService.java`: added Android MediaPlayer preparation using the selected Content URI, persists the URI in SharedPreferences, routes notification transport buttons directly to the foreground service, and starts the prepared native player after Android removes the app task. When the app resumes and reports WebView playback state, native playback is paused to avoid two simultaneous audio streams.

### Important validation and limitations
- Source updates committed to `main`; Java compilation, GitHub Actions build, Acode Preview and physical-device tests have NOT yet been run.
- Native playback requires the track to have been selected in the app at least once so the service can save its content URI. Android Settings > Force stop still prevents background execution.
- Native notification Play is intended to play directly through Android MediaPlayer without reopening the app after swiping it from Recents. Device verification is required before calling this fully fixed.
- Mini-player hide/show relies on Android WebView visibility lifecycle events. Verify pause visibility, video hide, background hide and resume on device.
- Existing video controls, package ID, launcher icon asset and workflow icon-generation sections must remain unchanged.
- APK build remains manual-only and has not been started.


### Follow-up refinements
- Theme selection now also applies its visual identity when a real embedded album cover is present, rather than only when the placeholder artwork is displayed.
- The theme MutationObserver now initializes only when the full player screen is inserted; it ignores internal player DOM updates to reduce unnecessary work during playback.
- The mini-player swipe gesture suppresses the synthetic click that can follow a swipe, so dismissing the widget does not accidentally open the full player.
- Build workflow remains unchanged and manual-only. Launcher icon asset and icon-generation steps remain protected.


## Compact app layout update (2026-12-23)

### Changes
- Reduced global app padding, header/logo size, section spacing, heading sizes and card dimensions.
- Compressed the welcome panel and Music/Video quick actions so more home content fits above the fold.
- Reduced Library tile height and icon sizes while keeping readable labels and practical touch targets.
- Tightened page titles, subtitles, action buttons, settings rows, media list items, mini-player and bottom navigation.
- Added extra compact sizing for narrow screens and premium-generated Settings cards/developer panel.
- Kept full audio-player controls, video controls, theme visuals, native code, package ID, launcher icon and build workflow unchanged.

### Validation / status
- CSS-only update on main; source has not yet been rendered in Acode Preview or tested on device.
- APK build has NOT been started. User will review Preview before requesting a build.


## Internal Storage and SD Card folder browsing (2026-12-23)

Updated source on `main`.

### Changes
- `native/MediaScannerPlugin.java`
  - Added Android's system `ACTION_OPEN_DOCUMENT_TREE` folder picker.
  - Takes and persists read access to each selected folder, so permission should survive ordinary app restarts.
  - Saves selected folder URI/name in native SharedPreferences.
  - Lists saved folders and supports removing a saved folder.
  - Recursively scans selected folders and subfolders for common audio/video formats (depth capped at 18; maximum 10,000 media files per selected folder).
  - Returns document content URIs so the existing native media-file loader can open selected media without changing the player engine.
- `js/library-features.js`
  - Added an Add Folder action to the Folders page.
  - Selected folders appear in a persistent list; users can open a folder, browse its audio/video results, return to the folder list, or remove a folder.
  - Retained the existing Scanned Library Folders section and its grouping behavior.
  - Acode/browser preview without the native Android bridge displays an explanatory message; the system folder picker is available in the installed Android app.

### Validation / status
- JavaScript syntax parse: PASS.
- Native Java brace-balance/source structure check: PASS.
- Confirmed the Android native plugin methods and recursive document scan are present.
- Java/Gradle compilation: NOT YET RUN.
- Acode Preview and physical-device behavior: NOT YET TESTED.
- Internal Storage and SD Card availability depends on Android's system folder picker showing those storage roots on the device.
- APK build: NOT STARTED. Keep the manual-only workflow and wait for the user's Preview approval before building.
- No changes to package ID, launcher icon assets, icon-generation workflow, existing audio/video player controls, themes, or compact layout.


## Playlist redesign and management update (2026-12-23)

Updated source on `main`.

### Changes
- `js/library-features.js`
  - Redesigned Playlist cards with compact album-style artwork, title, track count and total duration.
  - Added total Playlist / saved-song summary.
  - Added Playlist search.
  - Added sorting by most recent, name, or song count.
  - Added Play All and Shuffle Play.
  - Added multi-select song picker with select-visible-songs action and duplicate protection.
  - Added per-track Play, move up/down, and remove controls.
  - Added Sort A–Z, Rename, Clear Playlist, and Delete Playlist actions.
  - Added creation/update timestamps for recent sorting.
  - Existing Playlist storage key and song-key format remain unchanged, preserving existing saved Playlists.
- No changes to player engine, native code, folder browsing, package ID, launcher icon, build workflow, compact global layout, or video controls.

### Validation / status
- JavaScript syntax parse: PASS.
- Injected Playlist CSS brace balance: PASS (depth 0, no negative depth).
- Static feature-presence checks: PASS.
- Acode Preview and physical-device runtime tests: NOT YET DONE.
- APK build: NOT STARTED; wait for user Preview review and explicit build approval.


## Navigation, app theme, mini-player swipe and notification queue update (2026-12-23)

Updated on `main`.

### Changes
- Removed Settings from the bottom navigation; Settings remains accessible from the header gear button.
- Enlarged the remaining five navigation buttons and icons.
- Added a persistent Dark / Light Mode toggle in Settings. Light theme uses a light app background, cards, mini-player and bottom navigation. Reset preferences returns the theme to Dark.
- Reworked mini-player swipe-down handling with pointer capture, vertical movement detection, dismissal animation and click suppression. Audio continues playing when the widget is dismissed.
- Added native notification queue synchronization for tracks with Android content URIs. The queue and current index are saved in native preferences; when the app task has been dismissed, notification Next / Previous switches the native MediaPlayer track and keeps playback running.

### Validation / status
- JavaScript syntax parse: PASS.
- CSS brace balance: PASS.
- Native Java source brace balance: PASS for both service and plugin.
- Static presence checks: PASS for theme toggle, mini-player pointer capture and native notification queue bridge.
- Android Gradle compilation and device runtime: NOT YET TESTED.
- Device runtime tests are still required, especially Light Mode appearance, mini-player swipe on Android WebView, and notification Next / Previous after swiping the app from Recents.
- Notification queue switching requires tracks in the queue to have valid native content URIs and readable Android media permissions.
- APK build has NOT been started. The workflow remains manual-only; wait for Acode Preview review and explicit build approval.
- Package ID, launcher icon assets, icon-generation workflow, confirmed video controls and compact layout are preserved.


## Disable long-press text selection (2026-12-23)
- Added global CSS `user-select: none` and `-webkit-touch-callout: none` to prevent text highlighting/copy callouts in the app UI.
- Preserved text selection/editing in input, textarea and contenteditable fields.
- Native MainActivity disables WebView long-click handling to suppress Android's long-press selection menu.
- This is source-updated; Android compilation and device verification remain pending.


## In-app APK update card (2026-12-23)
- Settings > App now includes an App Update card.
- Native MediaScanner plugin exposes installed Android versionName/versionCode.
- The card checks the latest GitHub Release and compares semantic version components; it offers direct APK download only when the release is newer.
- If the installed version is current or newer, the card disables download.
- Build workflow now publishes each manually triggered APK as a GitHub Latest Release asset named `app-debug.apk` (release tag/name use v1.0.<run_number>).
- Note: GitHub currently had no Latest Release when this feature was added; the card will report that until the next manually triggered APK build publishes a release.
- Source checks and Android build/device runtime validation remain pending.

- Follow-up detail: Android DownloadManager downloads the release APK to the public Downloads folder and shows Android's download notification. The APK must still be opened/installed by the user; the app does not silently install updates.


## Dark Mode, mini-player, Favorites and native notification handoff fixes (2026-12-23)

Updated on `main`.

### Changes
- `css/premium.css`: added Light Mode colors for Settings sections/cards/rows/notes/stats and Folder page shortcut pills, storage rows and back button.
- `css/style.css`: raised the mini-player above bottom navigation and moved it higher to prevent overlap.
- `js/app.js`: added Android WebView touch-event fallback for swipe-down dismissal; retained pointer gesture handling. Favorites now use media-type-aware keys, keep legacy audio favorites readable, and show both audio and video favorites on the Favorites page. Each selected audio track now updates the native service's content URI as well as its queue.
- `js/library-features.js`: video items can now be added to and removed from Favorites through their media menu.
- `native/MediaPlaybackService.java`: notification Next/Previous now switches tracks in the saved native queue while the app task is dismissed. Added a native playback snapshot containing the active URI, position and playing state.
- `native/MediaScannerPlugin.java`: exposes the native playback snapshot to JavaScript.
- `js/app.js`: when the app returns while native notification playback is active, it reads the native track/position and hands playback back to the WebView from the same position rather than restarting from stale saved state.

### Source validation
- JavaScript syntax parse for `js/app.js` and `js/library-features.js`: PASS.
- Static checks for video Favorites, touch swipe fallback, notification queue Next/Previous and native snapshot bridge: PASS.
- Android Java compilation: NOT YET RUN.
- CSS and native Java structural checks: pending final verification.
- Acode Preview and physical-device runtime: NOT YET TESTED.
- No APK build has been started for these fixes. Keep workflow manual-only and preserve package ID and confirmed launcher-icon workflow.


## Playlist three-dot menus, lock-screen controls and Home Screen widget (2026-12-23)

### Playlist UI
- Playlist card controls (Play All, Shuffle, Add Songs, Rename, Sort A–Z, Clear, Delete) are moved into the card's three-dot menu.
- Each track row keeps only its Play button and a three-dot menu. Move Up, Move Down and Remove are inside that menu.
- Playlist storage format and song keys remain unchanged.

### Android media controls and widget
- Existing Android MediaSession / MediaStyle notification is categorized as transport playback and remains public on the lock screen, exposing Previous, Play/Pause and Next where Android lock-screen settings permit.
- Added a native resizable Nexa Player Home Screen widget with track title/artist and Previous, Play/Pause, Next controls.
- Widget controls send commands to the existing native MediaPlaybackService. Track metadata and playback state are persisted for widget refresh.
- The widget provider and layout/appwidget metadata are installed by the manual APK workflow. Launcher icon generation/verification sections are not changed.

### Validation / status
- Playlist JavaScript syntax parse: PASS.
- Native Java source brace balance: PASS (static structural check only).
- Workflow includes widget Java source, layout, provider metadata and manifest receiver.
- Android Gradle compilation and physical-device lock-screen/widget tests: NOT YET RUN.
- Home Screen widget becomes available only after installing the next APK; add it from Android launcher Widgets list. Android launchers may display it under Nexa Player.
- Lock-screen media controls depend on Android/phone lock-screen media controls settings and notification permission. No app can force a device to show controls if the OS disables them.
- APK build has NOT been started; workflow remains manual-only.


### Widget task lifecycle follow-up
- Persisted the app-task-removed state so widget/lock-screen transport commands can still select the native playback path after Android recreates the media service process. MainActivity clears that flag on a real app launch.
- Fixed playlist card rendering after the controls row was removed.

## Android APK signing continuity fix (2026-12-23)

- Root cause confirmed from Build #115 and #116 logs: the workflow attempted to cache `~/.android/debug.keystore` before Gradle created it. Both runs reported a cache miss, and both post-job cache saves failed because the file did not exist at cache-save time.
- Updated `.github/workflows/build-android.yml` on `main`: the workflow now creates the debug keystore before the cache action, restores the cached key on subsequent builds, and verifies the keystore with `keytool` before building.
- Commit: `39eac14f863b7d11ba809a67699470b8e4b080d1`.
- Important migration limitation: Build #115 was signed with an ephemeral runner-generated key because no cache existed. Its private key was not preserved in the repository or Actions cache, and it cannot be reconstructed from the APK. Therefore a future build using the newly persistent key cannot update over the currently installed #115 APK. Keep #115 installed until the user has backed up any app data they need and explicitly chooses the one-time migration.
- Do NOT start a new APK build until the user explicitly approves after understanding this one-time migration requirement. The next successful build should create/cache the stable signing key; later builds should reuse it.
- Package ID remains `com.nexaplayer.app`. Launcher icon asset and icon-generation/verification sections were not changed.


## Album Art and Expanded Music Metadata — 2026-12-23
- Expanded native `getMediaDetails` metadata extraction: album artist, genre, year, composer, track number, and disc number, alongside title/artist/album/duration.
- Media library rows now load metadata and embedded album art lazily as rows approach the viewport using IntersectionObserver (with a fallback when unavailable), rather than scanning every media file at once.
- Row subtitles display available artist, album, genre, and year values; missing metadata falls back to file size. Artwork remains the embedded artwork from the media file; no external network lookup or fabricated metadata.
- Existing selected-track metadata loading, mini-player artwork, player artwork, Media Session and native notification metadata paths remain in place.
- Static syntax/structure checks required; Android compile and device preview still pending.

## Premium Dark/Light visual contrast update — 2026-12-23
- `css/player-themes.css`: refined the audio player into a consistent premium surface: glass-style top controls, clearer track typography, refined seek bar, balanced transport buttons, emphasized primary Play button, and distinct extra-control states. In Light Mode the player now uses a bright neutral surface while retaining the selected theme's accent colors and artwork animations; the theme picker also receives a light palette.
- `css/premium.css`: improved Music and Video home quick-action cards with stronger dark-mode separation and dedicated high-contrast pastel surfaces in Light Mode.
- Playlist cards, statistics, search/sort fields, three-dot menus, track rows, and action buttons now have explicit high-contrast Dark and Light palettes. Overrides use high specificity/important declarations to supersede the playlist component's injected fixed-color styles.
- No JavaScript behavior, playlist storage format, playback controls, themes, video gestures, compact layout, package ID, native code, launcher icon assets, or build workflow changed.
- Static CSS brace-balance and selector-presence checks completed; Acode Preview, Android device runtime, and APK build remain pending. Do not start a build until the user reviews Preview and explicitly asks.


## Premium long-press media menu (2026-12-23)

Updated `js/library-features.js` on `main`.

### Changes
- Redesigned the long-press action sheet with a premium bottom-sheet layout, blurred backdrop, animated entrance, media artwork tile, audio/video label, filename and file size.
- Added distinct light and dark mode styling with improved contrast, rounded action rows, icon tiles and a destructive-action style.
- Retained existing actions: Play, Add to Playlist (audio), Favorites toggle, Share, Media Details and Remove from List.
- Added dialog accessibility labels and Escape-to-close support.
- Existing long-press activation and text-selection suppression remain in place.

### Validation / status
- JavaScript syntax parse: passed.
- Updated source committed directly to `main` (commit `8ea29feadd7272efe41105641364e3eee187696b`).
- Acode Preview / device runtime: not yet tested.
- APK build: not started; wait for the user's Preview review and explicit build request.
- Launcher icon files and build workflow were not changed.


## Playing Queue Dark Mode and Premium Video Controls refinement (2026-12-23)
- `css/premium.css` now explicitly defines queue panel, heading, track title, index, current-track and close-button colors for both Dark and Light themes, preventing track names from blending into the panel.
- Refined the video player with a glass-style toolbar and bottom control surface, compact transport/options buttons, a more prominent play button, clearer seek/time display, and smaller top action buttons.
- Centered the Lock button horizontally in the top toolbar, independent of the PiP and Fullscreen buttons.
- CSS-only change: existing video playback, auto-hide, landscape/fullscreen, swipe seek, brightness, volume, ratio and lock/unlock JavaScript behavior is unchanged.
- Source commit: `a2004ffdcbf69bcc394464d7cb1acd9ac47964ec`.
- Static CSS brace and selector checks: PASS.
- Acode Preview, Android runtime and APK build have not yet been tested for this update. Wait for the user's Preview review and explicit APK build request.

- Selector follow-up: premium video overrides were aligned with the actual markup classes (`.video-top-bar` and `.video-controls`); final CSS commit: `ac5c35ccddd6fc0dde8dcbccabd64bda4a47214b`.


## Advanced Equalizer — 2026-12-23
- Added a dedicated EQ control to the full audio player's extra controls.
- Implemented actual Web Audio processing: 10 peaking bands (31 Hz–16 kHz, -12 to +12 dB) and preamp (-6 to +6 dB).
- Presets: Flat, Pop, Rock, Classical, Jazz, Vocal, Bass Boost and Acoustic; manual adjustment selects Custom.
- EQ On/Off, Reset to Flat, persistent settings, and Dark/Light styling.
- The Web Audio graph initializes only when EQ is opened, so ordinary playback remains untouched until then; it remains active across track changes.
- Static syntax/structure checks are required. Device verification must confirm audible EQ changes, all sliders/presets, track switching and persistence in Android WebView.
- No APK build started. Keep the workflow manual-only and preserve package ID, launcher icon workflow and confirmed-working features.


## Immersive Music Experience — 2026-12-23
- Added an Immersive toggle to the full audio player's extra controls.
- Uses the current embedded album artwork as a blurred, full-player ambient background.
- Samples artwork colors through canvas when available and adapts the glow/orb/visualizer accent; falls back safely if artwork access is blocked or missing.
- Adds animated ambient orb and 24-bar visualizer with playback-synchronized beat-style pulses; pauses the motion when audio pauses.
- User preference is stored in localStorage; Dark and Light themes receive separate overlay treatment.
- Does not create another Web Audio media source, so it does not conflict with the Advanced Equalizer graph.
- Static syntax/structure checks required; verify artwork extraction, player open/close, track changes, play/pause, light/dark appearance and reduced-motion behavior in Acode Preview / installed app.
- No APK build started. Preserve the manual-only build workflow, package ID, launcher icon workflow and existing confirmed player features.


## Crossfade & Gapless Playback — 2026-12-23
- Added a second hidden HTML audio deck for preloading and overlap transitions.
- Added Crossfade enable/disable, adjustable fade duration (0–12 seconds), and Gapless Playback toggle.
- The next queue item is preloaded; crossfade begins near the end and fades between two audio decks.
- After the transition, the primary audio element is handed over at the standby deck's current playback position so existing controls, Media Session, playback restore and native notification continue using the primary audio element.
- Exposed a narrow playback bridge from app.js for next-track selection, URL preparation and current-item metadata/queue activation.
- Advanced Equalizer connects the standby deck into the same EQ filter chain when its graph is initialized.
- Manual Next/Previous remain immediate switches; crossfade is for automatic transitions. If standby preloading fails, the original ended/next handling remains available.
- Verify crossfade timing, zero-second gapless, shuffle/repeat, pause near track end, manual skip, EQ on/off and notification metadata in Acode Preview / Android. No APK build started.


## Bluetooth & Audio Device Control — 2026-12-23
- Added a player Extra Controls entry (headphones icon) opening a Bluetooth & Audio panel.
- Native plugin methods enumerate Android output devices through AudioManager, report current system-selected route when MediaRouter2 is available, expose system media-stream volume, and set the media-stream volume.
- Android 14+ (API 34+) opens the official system output switcher through MediaRouter2.showSystemOutputSwitcher(); older Android versions open Bluetooth settings as a safe fallback for pairing/connection and system routing.
- Added direct Bluetooth settings shortcut and volume slider. No BLUETOOTH_CONNECT runtime permission is requested; app does not scan or read paired-device identities.
- Web/Acode Preview gracefully explains that hardware output controls require the installed Android app.
- Android output device enumeration and actual route switching require device testing. Device list can show available sinks, not necessarily every Bluetooth paired device; Android owns final media routing. Native Java compilation has not yet been run. No APK build started.


## APK signing investigation and permanent signing fix (2026-12-23)

### Forensic findings from the actual Build #118 and #119 APK artifacts
- Downloaded and inspected both GitHub Actions artifacts directly.
- Build #118 artifact ID: `17636632351`; Build #119 artifact ID: `17687797562`.
- Both APKs contain package `com.nexaplayer.app`; their version codes are generated from the workflow run number (#118 = 10118, #119 = 10119).
- APK #118 signer SHA-256: `9F:CE:43:BD:E5:B3:2A:95:63:81:EF:45:B3:C2:1F:40:0C:AE:2A:9E:1C:DD:31:31:98:EC:F3:A8:74:CA:07:7A`.
- APK #119 signer SHA-256: `FA:03:42:1F:43:4F:F8:44:3E:7D:77:BA:51:0F:49:D2:9B:2C:30:14:98:9B:CC:4F:2F:E6:F8:34:7C:1A:54:E9`.
- The cached `~/.android/debug.keystore` verified in both job logs has SHA-256 `B1:74:2F:D2:2B:35:15:8C:7D:39:3A:CE:7A:67:A8:E2:38:78:C9:2A:CE:DA:BB:5C:2A:9E:5C:9F:2D:60:EA:36`, which matches neither APK.
- Job logs show a new Android Debug key being generated during each run before Gradle signing. The workflow's cache step therefore did not control the key used to sign the delivered APK.

### Recovery result
- The APK files contain public certificates and signatures, not the private keystore.
- Repository code search found no committed keystore. The available workflow artifacts contain only `app-debug.apk`; no private-key backup was found.
- The ephemeral private keys used for #118 and #119 cannot be reconstructed from those APKs. The persistent cached keystore currently available is a different key and cannot sign updates that replace #118 or #119 in place.

### Permanent workflow correction
- Updated `.github/workflows/build-android.yml` to explicitly re-sign the final APK with the persistent cached `~/.android/debug.keystore` after Gradle builds.
- The workflow now verifies the final APK certificate fingerprint against that keystore before upload/release. This prevents another silent mismatch between the key verified in logs and the key embedded in the delivered APK.
- Commit: `23ea2de6f2d37ad5a0040c539b284a242cecec21`.
- Launcher icon assets and icon-generation/verification sections were not changed.

### Migration warning
- The next stable-key APK will not update over #118 or #119 because their private signing keys are unavailable. Do not uninstall the installed app until its user data has been backed up and a migration plan is chosen.
- A future APK built by this corrected workflow should keep the same persistent signer as subsequent builds. The first successful stable-key build must be treated as a one-time signing migration, not as an in-place update over #118/#119.

- Follow-up commit `a1f94893085af9a3a65ad3c876dab5f956574d02`: the workflow now also supports a long-term private repository keystore through GitHub Actions Secrets (`NEXA_KEYSTORE_BASE64`, `NEXA_KEYSTORE_PASSWORD`, `NEXA_KEY_ALIAS`, `NEXA_KEY_PASSWORD`). When configured, this secret keystore takes priority over the Actions cache. The APK is re-signed with that key and its certificate is verified before artifact/release upload.


## Audio player controls layout and theme motion refinement
- Added a More Controls (⋮) menu beside Playing Queue in the full audio player header.
- Dynamic controls (Advanced EQ, Theme, Immersive, Mix/Crossfade and Audio/Bluetooth) are moved into the popup menu without rebuilding them, preserving their existing event handlers and state. Favorite, Shuffle and Repeat remain visible in the compact bottom row.
- Rebalanced player spacing and control sizing to prevent the lower buttons from colliding with the visualizer on short/tall Android screens.
- Fixed Cassette Tape artwork to use a landscape 1.55:1 cassette body with bounded width and gentle float rather than disc rotation.
- Assigned theme-specific movement: only Default/Vinyl/CD rotate; Bubble pulses; Spectrum pulses; Heartbeat beats; Cassette floats.
- Source-only update; run Acode Preview and device checks before APK build. Package ID, launcher icon workflow, playback functions and persistent signing configuration are unchanged.


## Nexa Player Home Screen widget redesign and responsive sizes
- Replaced the single basic widget layout with three native Android RemoteViews layouts: compact, medium and large.
- Widget layout is selected dynamically from the launcher's minimum widget width/height options; users can resize the widget horizontally and vertically to switch presentation.
- Compact layout: track and artist with transport controls in one row.
- Medium layout: Nexa Player label, track title/artist and centered Previous/Play/Pause/Next controls.
- Large layout: expanded Now Playing header, larger track metadata, divider and larger transport controls.
- Added a dark green gradient rounded background, subtle green outline and Nexa accent-colored Play/Pause control.
- Android launcher widgets do not render app CSS; their appearance is implemented with native XML RemoteViews layouts and drawable resources generated by the APK workflow.
- Source update only. Native Gradle build and real launcher resize/widget behavior must be tested after the next APK install. Existing widget actions and MediaPlaybackService integration remain unchanged.


## Ringtone Maker
- Added a Ringtone button to the audio player controls; it is automatically collected into the existing More Controls popup menu.
- Ringtone Maker loads the current local audio item, decodes it using Web Audio, provides start/end trimming sliders, quick 15/30/45/60-second selections, and an isolated preview.
- Selected segment is exported as compact mono 22.05 kHz PCM WAV, then saved natively into the Android Ringtones/Nexa Player folder using MediaStore.
- Includes a separate Set as Default Ringtone action. Android WRITE_SETTINGS special access is requested through the system settings screen when needed; user can return and tap Set again.
- Native save/export is currently Android 10+ only. Browser/Acode preview shows a native-app requirement message. The original source audio is not modified.
- Static source changes only; WebAudio decoding, MediaStore export and ringtone permission flow need actual Android build/device testing. No APK build was run.


## Direct Media Downloader and Android Share Sheet (2026-12-24)

### Added
- Added a Media Downloader card at the bottom of the Home page with a URL field and a review/confirmation popup.
- Registered Nexa Player as an Android Share Sheet target for shared `text/plain` URLs. The native activity forwards a shared URL to the web UI on both cold launch and `onNewIntent`.
- Added native `getSharedUrl` and `downloadDirectMedia` methods to `MediaScannerPlugin`.
- Direct ordinary media-file URLs with supported audio/video extensions (MP3, M4A, AAC, WAV, OGG, Opus, FLAC, AMR, WMA, MP4, WebM, MKV, MOV, M4V, MPEG/MPG, 3GP, AVI) are sent to Android DownloadManager.
- Android DownloadManager supplies the system notification and saves files under `Downloads/Nexa Player`.
- YouTube domains are explicitly rejected. Web pages, HLS/DASH manifests, protected streams, DRM, and URL/stream extraction are not supported. The app does not bypass YouTube restrictions.
- The popup presents the original source file only; alternate sizes/resolutions are not fabricated when a direct URL exposes only one file.

### Source status and test requirements
- Source files updated on `main`: `index.html`, `js/media-downloader.js`, `css/media-downloader.css`, `native/MainActivity.java`, `native/MediaScannerPlugin.java`, and `.github/workflows/build-android.yml`.
- Android manifest configuration adds an `ACTION_SEND` + `text/plain` filter to MainActivity. Existing package ID and launcher-icon generation/verification blocks are preserved.
- No APK has been built and no Android runtime test has been performed yet.
- Verify: app appears in YouTube Share Sheet; shared YouTube URL shows the supported-options notice; a permitted direct MP3/MP4 URL opens the original-file confirmation and downloads with Android notification; file appears in Downloads/Nexa Player.
- Build remains manual-only via GitHub Actions. Package ID remains `com.nexaplayer.app`; signing secrets and launcher icon files remain untouched.


## Audio player freeze investigation (2026-12-24)

- User reported the app freezes when tapping the Home audio mini-player and opening the full audio player.
- Re-inspected current player creation, theme, controls-menu, immersive, ringtone, crossfade, and Bluetooth scripts. No confirmed infinite observer loop was established from source inspection.
- Found a concrete error path in `openPlayer()`: `loadMediaDetails()` returns a plain cached object when metadata is already loaded (or when native metadata is unavailable), but the caller unconditionally called `.then()`. This could throw when opening the player after metadata had been cached.
- Fixed by wrapping the result with `Promise.resolve()`, checking that the player screen remains connected before updating artwork, and catching/logging metadata errors.
- Commit: `cfd9793f06e39cd510fa3460e4f7d7fa9a23d2d9`.
- This is a source-level fix only; no APK/device test has been performed. If freeze persists after installing a build containing this commit, investigate native/WebView performance and the other player initialization observers with device logs before making broader changes.

## Downloader UX and audio-player freeze hardening — 2026-12-24

### Downloader / Android Share Sheet
- Kept the existing direct-media-only download boundary: ordinary downloadable audio/video file URLs use Android DownloadManager; YouTube, protected streams, page scraping and stream extraction remain unsupported.
- Added a shared-intent read guard in `js/media-downloader.js` so the startup check and Android `nexaSharedUrlReceived` event cannot open duplicate download dialogs concurrently.
- A direct source URL still represents one original media file; the UI must not invent alternate audio/video resolutions or file sizes that the source does not provide.

### Audio-player freeze hardening
- `js/app.js`: added a cancellable player-close timer. If the user reopens the player during its closing animation, the pending timer is cancelled and cannot remove the reopened player.
- Narrowed global body MutationObservers in `js/player-controls-menu.js`, `js/ringtone-maker.js`, `js/player-themes.js`, `js/immersive-experience.js`, and `js/bluetooth-audio-control.js` to direct body child-list changes. The player screen is appended directly to body, so these observers no longer need to inspect every nested DOM mutation during normal player updates.
- JavaScript parse checks passed for all seven changed JS files.
- These are source-level race/performance hardening changes, not proof that the device freeze is resolved. No Android APK build or real-device runtime test has been performed. After the next approved APK build, test repeated open/close, opening after playback has been running, switching tracks, and opening/closing the More Controls, Theme, Ringtone, Immersive and Bluetooth panels. If the freeze remains, collect Android WebView/Logcat errors before making further speculative changes.
- Package ID, launcher icon assets/workflow and signing configuration were not changed.


## Audio player WebView performance optimization — 2026-12-24
- Reduced repeated full-library DOM work during audio playback: the `timeupdate` event now refreshes the player clock without scanning every media row; row states still update on play/pause/track changes.
- Opening the full player no longer triggers an unnecessary media-row scan.
- Removed a second media-row query that duplicated updates for rows already handled by the first query.
- JavaScript syntax parse passed. This is a source-level performance optimization only; it is not yet confirmed to resolve the reported full-screen player freeze. Build and real-device testing are still required. Package ID, signing, and launcher icon workflow unchanged.


## Follow-up player freeze investigation — 2026-12-24
- Further traced player-screen insertion observers. Advanced Equalizer and Crossfade & Gapless were the remaining player modules observing all descendant child-list mutations under `document.body`.
- Narrowed both attachment observers to direct body child-list changes, matching the other player modules. Their initial attach call remains, and the player screen is inserted directly under body.
- JavaScript syntax checks passed for both files. This is targeted source-level hardening, not a confirmed device fix; no APK build or runtime test has been performed.


## Ringtone preview, duplicate controls and downloader URL handling — 2026-12-24

- Ringtone Maker now retains the preview Audio element, toggles Preview/Stop Preview, stops and resets preview audio when the modal closes or app becomes hidden, and resets the button when playback ends.
- Fixed repeated EQ, Crossfade/Mix and Bluetooth/Audio controls: their attach guards now search the entire current player screen, not only .player-extra. The More Controls menu moves these buttons out of .player-extra, so checking only that container allowed each body mutation to create another copy.
- Downloader now accepts valid HTTP/HTTPS URLs even when the media file URL has no recognizable filename extension. Android DownloadManager receives an octet-stream fallback for extensionless URLs and can use server response headers. YouTube hosts remain explicitly rejected; this does not extract webpage, HLS/DASH, or protected streams.
- Static JS syntax and targeted source checks completed. Native Android compilation and on-device behavior remain unverified; build is not started.
- Package ID, signing setup, launcher icon assets and workflow icon blocks unchanged.


## YouTube Downloader reliability fixes (2026-12-26)

- `native/YtDownloadPlugin.java`: yt-dlp initialization is separated from the one-time binary update. The updater runs on a single daemon thread; format inspection/download waits up to 20 seconds and refuses to use the binary while it is still being replaced. Concurrent calls wait on the same update rather than starting duplicate updater threads. If the update fails, the bundled version is used after the updater exits.
- Fixed format-size estimation using two passes: audio-only size is collected before video estimates; combined audio/video formats are not charged an extra audio size; video-only formats add the separate audio estimate once.
- Download now requests no info JSON, thumbnails, descriptions or subtitles, filters incomplete .part/.ytdl files, and saves only completed media outputs.
- Notification now reports percentage and ETA from yt-dlp progress callbacks; UI status also receives live percentage updates.
- Replaced `java.nio.file.Files.copy` with stream copying for Android API 24/25 compatibility.
- `js/yt-download.js` displays the live percentage in the Home downloader status while the system notification shows percentage/ETA.
- Commits: `63104f6`, `0b4eea2`, `93b3b38`, `3123a94`.
- Static Java structure/import/feature checks and JavaScript syntax check passed. No Gradle build, APK build, or real-device download test has been run. Package ID, launcher icon assets/workflow sections, signing configuration, and audio player files were not changed.


## YouTube Downloader faster options + audio-first UI (2026-12-26)

- `native/YtDownloadPlugin.java`: format metadata request adds `--no-warnings`, `--no-check-formats`, `--skip-download`, `--no-call-home`, and one extractor retry to reduce unnecessary validation and metadata wait. Actual network/extractor latency still depends on YouTube/network and must be measured on device.
- `js/yt-download.js`: the Audio Only (M4A) option is displayed immediately while video resolution metadata is loading, so users can start an audio download without waiting for the resolution list. If metadata fails, the audio option remains available. Video options appear when metadata returns.
- Added a 5-minute in-memory per-URL format cache, including deduplication of concurrent metadata requests; repeated requests for the same URL should open options faster.
- Added clear Audio and Video Resolution section labels and emphasized the audio option.
- Static Java structure/option checks, JavaScript syntax and CSS brace checks passed. No Gradle/APK build or Android runtime benchmark/download test performed. Package ID, signing, launcher icon workflow/assets and audio-player code unchanged.


## YouTube Downloader MP3 audio formats — 2026-12-26

- Added audio choices alongside original-quality M4A: MP3 128 kbps, 192 kbps and 320 kbps.
- Native YtDownloadPlugin.download accepts a validated audio format and bitrate. MP3 uses yt-dlp audio extraction (-x) and FFmpeg MP3 encoding (--audio-format mp3, selected --audio-quality); M4A retains the existing original audio stream selection without forced lossy conversion.
- MP3 options are shown immediately with the existing audio-first UI; they remain available if YouTube format metadata lookup fails. The M4A size estimate is displayed when metadata arrives; MP3 output size is not fabricated because encoding changes it.
- Files are saved using their actual output extension/MIME type. MP3 conversion takes additional processing time and output size depends on source duration and selected bitrate.
- Source update only. Java compilation, APK build, and device download/playback checks are still required. Package ID, signing configuration, launcher icon assets/workflow, and unrelated player features were not changed.


## YouTube download queue, history and open-file action — 2026-12-26

- Native downloader now assigns a download ID before queue execution and emits per-download queued, downloading, progress, completed and failed events. The existing single-thread executor runs multiple submitted downloads sequentially in a FIFO queue, avoiding concurrent yt-dlp/FFmpeg jobs competing for resources.
- Home Media Downloader now displays a persistent local queue/history list (last 25 records), including status/progress messages and completed file names. The list is stored in localStorage and restored when the app is reopened.
- Android 10+ completed files expose their MediaStore content URI; an Open action invokes Android ACTION_VIEW with the matching media MIME type so the user can choose a compatible player.
- On Android versions below 10, the existing app-specific Downloads save path remains; direct in-app Open is not yet offered for those legacy files.
- Source-only update. Verify multiple queued downloads execute in order, progress updates the correct row, app restart restores history, and Open launches a compatible player. Native compilation, APK build and device testing are still required. Package ID, signing, launcher icon assets/workflow and unrelated player features remain unchanged.


## Premium 3D UI refresh (2026-12-26)

### Files changed
- `css/3d-experience.css` — added a UI-only premium 3D visual layer for the app shell, home cards, library, media rows, mini-player, bottom navigation, Settings sections, update card, developer profile, and light/dark theme surfaces.
- `index.html` — loads the new stylesheet after the existing stylesheets so it acts as a final visual layer.

### Design intent
- Subtle layered gradients, raised surfaces, soft shadows, glass-like navigation, restrained depth and touch feedback.
- Settings remain grouped by Playback, Appearance, Library & Storage, and App; existing update/version and developer information are visually elevated.
- Light and dark theme styling is included. Existing application behavior and native/plugin code were not changed.

### Validation / status
- Confirmed the stylesheet is linked after the existing CSS files.
- CSS brace balance: passed.
- This is source-level verification only. No browser preview, native compilation, APK build, or Android device test has been performed yet.
- Protected launcher icon assets and icon workflow were not changed.


## Android APK size optimization — ABI-specific APK outputs (2026-12-26)

- Inspected the generated Android Gradle configuration in `.github/workflows/build-android.yml`. The YouTube downloader depends on both `library:0.18.1` and `ffmpeg:0.18.1`; FFmpeg is required for MP3 extraction/conversion and is intentionally retained.
- The app already limits native packaging to `arm64-v8a` and `armeabi-v7a`, but the single APK previously contained both architectures.
- Enabled Gradle ABI splits to produce two standalone APKs: one for `arm64-v8a`, one for `armeabi-v7a`. Universal APK output is disabled so each download contains only one architecture.
- Updated signing verification to sign and verify both APKs with the same persistent Nexa signing key. Artifact upload and GitHub Release now include both APKs.
- No Java/Kotlin, JavaScript, FFmpeg, yt-dlp, player, icon, package ID, or dependency feature was removed or changed. Launcher icon generation/verification section was not edited.
- Expected benefit: smaller per-device download and installation package because the unused ABI is excluded. Exact APK sizes must be measured from the next successful Actions build; no target size is guaranteed.
- Validation status: workflow source changes only. Gradle build, APK signer verification, actual APK size comparison, and on-device installation/function tests remain pending.


## ABI split build failure and correction (2026-12-26)

- GitHub Actions run #132 (run ID 51840046384) failed during Gradle project configuration, before compilation.
- Exact cause: Gradle rejects simultaneous `ndk.abiFilters` and `splits.abi` filters, even when both list the same two ABIs.
- Corrected the generated `android { }` configuration in `.github/workflows/build-android.yml` by removing the redundant `ndk { abiFilters ... }` line. The ABI split block remains authoritative for `arm64-v8a` and `armeabi-v7a`; FFmpeg and yt-dlp dependencies remain unchanged.
- Signing, two-APK count verification, artifact upload and release steps remain in place.
- Validation: inspected the failed run log and committed the targeted configuration fix. A new Actions build is still required to validate Gradle output and actual APKs.


## Audio player reference-layout refresh — 2026-12-26
- Reworked the full audio player structure to follow the user's supplied reference: compact top row, large square artwork, left-aligned title/artist, slim timeline and five-button transport row (Repeat, Previous, Play/Pause, Next, Queue).
- Favorite, Shuffle and dynamically injected audio tools remain in the upper action strip; existing IDs and click handlers are retained.
- Added refined, restrained icon/button styling while continuing to use the existing selected theme variables; no theme palettes or playback logic were changed.
- Files changed: `js/app.js`, `css/3d-experience.css`, and this handoff. The existing stylesheet load order already places `3d-experience.css` last, so no HTML or base stylesheet change was needed.
- Source-level validation is required; Acode Preview, Android runtime and APK build are pending. Do not claim visual/device testing until performed.


## Audio player layout correction — 2026-12-26
- Follow-up repair after user reported the first reference-layout pass looked worse in Acode Preview.
- Moved Favorite and Shuffle into the top bar's explicit right-hand action slot instead of absolutely positioning them over the screen.
- Reduced artwork size, removed excessive blank spacing, and rebuilt the bottom transport row with CSS-drawn simple controls to avoid duplicate text glyphs.
- Kept existing player element IDs and JS click handlers; theme colors and playback logic remain unchanged.
- Validation: JavaScript syntax and CSS brace balance to be checked after commit; Acode Preview/device verification still required.



## Full audio player layout rebuild — 2026-12-26

- Reviewed the actual Android screenshot and current cascade across `style.css`, `player-themes.css`, `3d-experience.css`, and the dynamically created player DOM in `js/app.js`.
- Root cause: several historical player layout overrides were competing across stylesheets. The last-loaded 3D stylesheet set a large artwork width and a bottom-pushed seek row, while player theme rules also changed artwork sizing and control dimensions. The result was an oversized record, excessive vertical dead space, and inconsistent transport controls on the user's phone.
- Added `css/audio-player-layout.css` as a single authoritative final layout layer and loaded it after all existing stylesheets in `index.html`.
- The new layout uses a responsive full-height flex composition, bounded square artwork (with a preserved cassette aspect ratio), compact top actions, a two-line track title, a stable seek/time row, five evenly distributed transport controls, and compact secondary controls. It preserves existing element IDs, click handlers, theme variables/palettes, artwork treatments, and playback logic.
- The stylesheet is scoped to `.player-screen`; no launcher icon, package ID, signing, downloader, video player, or native code was changed.
- Validation: source review confirms the new stylesheet is loaded last and its selectors target the existing dynamically generated player IDs/classes. Browser rendering, Acode Preview, Android runtime, APK build, and device testing remain pending. Do not claim the visual issue is device-verified until the user tests the preview.



## Media Downloader: Open-with integration and visible progress — 2026-12-26

- User reported that tapping Open in the downloader history did not list Nexa Player in Android's app chooser, and download progress was not visible.
- Workflow manifest generation now registers MainActivity for `ACTION_VIEW` with `audio/*` and `video/*` MIME types, in addition to the existing `SEND text/plain` share target. This advertises Nexa Player as a compatible handler for downloaded audio/video files without changing the app UI.
- `YtDownloadPlugin.openDownloaded()` now prefers the actual MIME type returned by Android ContentResolver for the saved MediaStore URI, then falls back to the supplied MIME and file extension. It retains `ACTION_VIEW` and read-URI permission grant.
- Native plugin declares the Android 13+ notification permission and exposes `requestNotificationPermission`; the downloader requests it before starting. If permission is denied, download continues and in-app progress remains available.
- Download history rows now display a live percent and compact progress bar for queued/downloading items. Existing native yt-dlp progress callbacks continue to update Android notifications and emit `ytDownloadState`.
- Files changed: `native/YtDownloadPlugin.java`, `js/yt-download.js`, `css/media-downloader.css`, `.github/workflows/build-android.yml`.
- No visual redesign, player layout, app theme, package ID, signing configuration, icon assets, or downloader formats were intentionally changed.
- Static review confirms ACTION_VIEW filters, MIME resolution, permission callback, and JS progress rendering are present. Native compilation, generated manifest verification, Android chooser behavior, notification permission prompt, background notification progress, and device testing remain pending. A new APK build is required before these Android manifest/native changes take effect.


## Player Options menu and Crossfade behavior refinement — 2026-12-26

- User supplied a reference screenshot for the audio player's three-dot menu and asked for a full icon-and-label options sheet plus working Immersive / track-transition behavior.
- Rebuilt `js/player-controls-menu.js` as a rounded, scrollable options sheet with screenshot-style rows: Sleep Timer, Playback Speed, Ringtone Editor, Album, Artist, Edit Song Info, Current Album Cover, Share, Earphones, Remove from Queue, Home Screen Widget. Added links to the existing Player Theme, Advanced Equalizer, Immersive, Crossfade & Gapless, Bluetooth/audio and Ringtone controls where those controls are present.
- Added functional actions: Sleep Timer opens its existing panel; playback speed cycles 0.75× to 2×; Album/Artist display current track metadata; Edit Song Info updates current in-memory metadata; Current Album Cover opens a large preview; Share uses Android/Web Share where available; Earphones opens the existing audio-device panel; Remove from Queue removes the current item from a copied queue list (does not delete the media library file); Home Screen Widget displays Android launcher instructions.
- Exposed a small `NexaSleepTimer` API for opening/cancelling/starting the existing timer. Added `NexaPlaybackBridge.getCurrentItem`, `removeCurrentFromQueue`, and `updateCurrentMetadata` helpers.
- Clarified behavior: Immersive is an artwork-reactive visual ambience effect, not an audio crossfade. Crossfade & Gapless is the audio transition feature. Updated next-track selection to respect Repeat One and fixed crossfade preloading so repeated time updates do not continually reload the same not-yet-ready standby deck; next-track preparation begins earlier.
- Files changed: `js/player-controls-menu.js`, `js/app.js`, `js/sleep-timer.js`, `js/crossfade-gapless.js`.
- No app-wide design, player artwork/layout, theme palette, icon, package ID, signing, video player, or downloader files were changed.
- Validation is source-level only. Acode Preview, native compilation, actual audible crossfade, Android share sheet, and device behavior remain untested. Crossfade is automatic near the end of a track; manual Next remains immediate by design. No APK build started.

- Final menu polish: added a dimmed backdrop, drag-handle-style top marker, outside-tap dismissal, and made all option actions close the sheet before opening their destination. Latest menu commit: `95e158d9f4a20c16ecb57bea2c22e708bbec6efc`.


## Player toolbar and options menu correction — 2026-12-26

- User reported the Theme and Equalizer top controls disappeared and the options sheet rendered as a narrow two-column grid.
- Restored the existing Theme picker trigger to the top toolbar immediately before the three-dot button. Equalizer remains accessible as a menu row; its legacy trigger is hidden but retained for its existing click handler.
- Corrected player top grid from a four-column template (which left an empty slot) to the original three-slot structure: close, flexible spacer, toolbar actions.
- Forced the options sheet to render as a full-width block bottom sheet (up to 560px), and each option as a single horizontal row with icon left and label right. Added explicit flex-direction, ordering, alignment, and width rules to override inherited grid/column styles.
- Files changed: `js/player-controls-menu.js`, `css/player-redesign.css`.
- Existing player artwork/layout, theme colors, playback controls, and icon assets were not changed. Source-level inspection only; Acode Preview and Android device verification remain pending.

- Follow-up toolbar fix after device screenshot: the generic toolbar pseudo-element styling rendered the Theme glyph as a solid square, and the legacy Equalizer button's `hidden` attribute was overridden by author CSS. Theme now uses its original inner span glyph (pseudo icon disabled), and the hidden Equalizer trigger is explicitly `display:none!important`; Equalizer remains available in the options sheet. Commit `d57675f9bcb204c94ec93ef6fd673384f330dc3f`. Still requires Acode Preview/device verification.
