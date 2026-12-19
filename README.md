# Nexa Playernexaplayered project
- Preserves the existing Capacitor app ID: `com.nexaplayer.app`.
- Uses `assets/icon.png` for the app branding and generated Android launcher icons.
- Native MediaScanner extracts embedded audio artwork and metadata and generates video preview frames.
- Audio lists, mini player, and full player display available artwork.
- Audio uses the Web Media Session API for system media metadata and play/pause/previous/next/seek controls where supported by the Android System WebView.
- Video player includes a native Android Picture-in-Picture action (Android 8.0+).

## Build
Push the project to the existing `main` branch or run the existing GitHub Actions workflow manually. The workflow creates the Capacitor Android project, copies the native plugin, generates launcher icons, enables PiP in the manifest, and builds a debug APK.

## Important platform note
Media Session notification/lock-screen behavior and background audio continuation depend on the installed Android System WebView and Android version. This revision uses Web Media Session controls; it does not add a dedicated Android foreground playback service. Test notification and lock-screen behavior on the target phone before treating background playback as production-ready.
