# Nexa Player — Review changes

## Fixed
- Build: signing key cache/secret + increasing versionCode (README claimed these, workflow had neither).
- Notification/lock-screen showed the previous song's cover art when the new song had none.
- Repeat All / Repeat Off / Autoplay logic in nextSong() (Repeat All did nothing; list always looped).
- Home "Recently Added" showed the OLDEST 5 items.
- Favorites / Recently Played were keyed by file name (same name = same favorite). Now stable keys,
  old saved names are upgraded automatically after the first scan. Favorited videos are now listed.
- Performance: every timeupdate (~4x/s) walked all list rows and rebuilt the cover <img>.
- Audio permission denied no longer blocks the video scan (and vice-versa).
- Audio import dropped files with an empty MIME type (now extension fallback, like video).
- Android Back button now closes the song menu / playlist pickers first.
- "Remove from list" no longer shifts the playing song's index.
- Scan hides ringtones, notification and alarm sounds.
- Media cache: copy is atomic (no corrupt half-copied file reused), trimmed to 1 GB at startup.
- Header logo uses a 192px image instead of the 1.4 MB icon; .gitignore added.
- PiP: CSS-only hiding of controls in the tiny PiP window (needs a device test).

## Not changed (see chat for details)
- Whole-file copy before playback (getMediaFile), Fullscreen API on WebView, fixed 16:9 PiP ratio,
  notification buttons opening the app, unused @capacitor/app and @capacitor/filesystem.
