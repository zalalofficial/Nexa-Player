name: Build Nexa Player APK

on:
  workflow_dispatch:
  push:
    branches:
      - main

permissions:
  contents: read

jobs:
  build:
    name: Build Android APK
    runs-on: ubuntu-latest

    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Setup Java
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21

      - name: Install Dependencies
        run: npm install --no-audit --no-fund

      - name: Prepare Web Files
        run: |
          test -f assets/icon.png
          test -f native/MediaScannerPlugin.java
          test -f native/MediaPlaybackService.java
          test -f native/VideoPipActionReceiver.java
          test -f native/MainActivity.java
          mkdir -p www
          cp index.html www/
          cp -R css www/
          cp -R js www/
          cp -R assets www/
          cp node_modules/@capacitor/core/dist/capacitor.js www/

      - name: Add Android Platform and Sync Capacitor
        run: |
          npx cap add android
          npx cap sync android

      - name: Generate Launcher and Notification Icons
        run: |
          python3 -m pip install --quiet pillow
          python3 - <<'PYICON'
          from PIL import Image
          from pathlib import Path

          source_path = Path("assets/icon.png")
          if not source_path.is_file():
              raise SystemExit("assets/icon.png is missing")
          source = Image.open(source_path).convert("RGBA")
          if source.width < 256 or source.height < 256:
              raise SystemExit("assets/icon.png must be at least 256x256 pixels")

          res = Path("android/app/src/main/res")
          densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}

          # Legacy launcher icons: keep the supplied full-color Nexa artwork.
          for density, size in densities.items():
              folder = res / f"mipmap-{density}"
              folder.mkdir(parents=True, exist_ok=True)
              icon = source.resize((size, size), Image.Resampling.LANCZOS)
              icon.save(folder / "ic_launcher.png", optimize=True)
              icon.save(folder / "ic_launcher_round.png", optimize=True)

          # Adaptive icon foreground: remove the near-black canvas so Android's
          # launcher mask reveals the actual Nexa mark on a dark green background.
          px = source.load()
          mask = Image.new("L", source.size, 0)
          mp = mask.load()
          for y in range(source.height):
              for x in range(source.width):
                  r, g, b, a = px[x, y]
                  brightness = max(r, g, b)
                  chroma = max(r, g, b) - min(r, g, b)
                  if brightness <= 18 and chroma <= 12:
                      alpha = 0
                  else:
                      alpha = max(0, min(255, int((brightness - 12) * 2.2)))
                  mp[x, y] = int(alpha * a / 255)

          foreground = source.copy()
          foreground.putalpha(mask)
          bbox = foreground.getbbox()
          if not bbox:
              raise SystemExit("Could not extract the Nexa logo from assets/icon.png")
          foreground = foreground.crop(bbox)
          foreground.thumbnail((310, 310), Image.Resampling.LANCZOS)
          canvas = Image.new("RGBA", (432, 432), (0, 0, 0, 0))
          canvas.alpha_composite(foreground, ((432 - foreground.width) // 2, (432 - foreground.height) // 2))

          drawable_nodpi = res / "drawable-nodpi"
          drawable_nodpi.mkdir(parents=True, exist_ok=True)
          canvas.save(drawable_nodpi / "ic_launcher_foreground.png", optimize=True)

          values = res / "values"
          values.mkdir(parents=True, exist_ok=True)
          (values / "ic_launcher_background.xml").write_text(
              '<resources><color name="ic_launcher_background">#080D0B</color></resources>',
              encoding="utf-8"
          )

          adaptive = res / "mipmap-anydpi-v26"
          adaptive.mkdir(parents=True, exist_ok=True)
          adaptive_xml = (
              '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">'
              '<background android:drawable="@color/ic_launcher_background"/>'
              '<foreground android:drawable="@drawable/ic_launcher_foreground"/>'
              '</adaptive-icon>'
          )
          (adaptive / "ic_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
          (adaptive / "ic_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")

          # Android status-bar icons must be simple white artwork on transparency.
          # A clean monogram stays legible at the system's tiny notification size.
          from PIL import ImageDraw
          status_canvas = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
          draw = ImageDraw.Draw(status_canvas)
          draw.polygon(
              [(18, 14), (34, 14), (62, 62), (62, 14),
               (78, 14), (78, 82), (62, 82), (34, 34),
               (34, 82), (18, 82)],
              fill=(255, 255, 255, 255)
          )
          status_folder = res / "drawable-nodpi"
          status_canvas.save(status_folder / "ic_stat_nexa.png", optimize=True)
          PYICON

      - name: Install Native Android Files
        run: |
          JAVA_DIR=android/app/src/main/java/com/nexaplayer/app
          mkdir -p "$JAVA_DIR"
          cp native/MediaScannerPlugin.java "$JAVA_DIR/MediaScannerPlugin.java"
          cp native/MediaPlaybackService.java "$JAVA_DIR/MediaPlaybackService.java"
          cp native/VideoPipActionReceiver.java "$JAVA_DIR/VideoPipActionReceiver.java"
          cp native/MainActivity.java "$JAVA_DIR/MainActivity.java"

      - name: Configure Android Manifest
        run: |
          python3 - <<'PY'
          from pathlib import Path
          import xml.etree.ElementTree as ET

          manifest = Path("android/app/src/main/AndroidManifest.xml")
          tree = ET.parse(manifest)
          root = tree.getroot()
          android = "{http://schemas.android.com/apk/res/android}"
          ET.register_namespace("android", "http://schemas.android.com/apk/res/android")

          permissions = {
              "android.permission.READ_MEDIA_AUDIO": {},
              "android.permission.READ_MEDIA_VIDEO": {},
              "android.permission.POST_NOTIFICATIONS": {},
              "android.permission.FOREGROUND_SERVICE": {},
              "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK": {},
              "android.permission.WAKE_LOCK": {},
              "android.permission.READ_EXTERNAL_STORAGE": {"maxSdkVersion": "32"},
          }
          existing = {node.get(android + "name") for node in root.findall("uses-permission")}
          for name, attrs in permissions.items():
              if name not in existing:
                  node = ET.Element("uses-permission")
                  node.set(android + "name", name)
                  for key, value in attrs.items():
                      node.set(android + key, value)
                  root.insert(0, node)

          app = root.find("application")
          if app is None:
              raise SystemExit("AndroidManifest.xml has no application element")
          app.set(android + "icon", "@mipmap/ic_launcher")
          app.set(android + "roundIcon", "@mipmap/ic_launcher_round")

          for activity in app.findall("activity"):
              name = activity.get(android + "name", "")
              if name.endswith("MainActivity"):
                  activity.set(android + "icon", "@mipmap/ic_launcher")
                  activity.set(android + "supportsPictureInPicture", "true")
                  activity.set(android + "resizeableActivity", "true")
                  changes = set(filter(None, activity.get(android + "configChanges", "").split("|")))
                  changes.update({"orientation", "screenSize", "smallestScreenSize", "screenLayout"})
                  activity.set(android + "configChanges", "|".join(sorted(changes)))

          def ensure_component(tag, name, attributes):
              component = app.find(f"{tag}[@android:name='{name}']", {"android": "http://schemas.android.com/apk/res/android"})
              if component is None:
                  component = ET.SubElement(app, tag)
              component.set(android + "name", name)
              for key, value in attributes.items():
                  component.set(android + key, value)

          ensure_component("service", ".MediaPlaybackService", {
              "exported": "false",
              "foregroundServiceType": "mediaPlayback"
          })
          ensure_component("receiver", ".VideoPipActionReceiver", {
              "enabled": "true",
              "exported": "false"
          })

          tree.write(manifest, encoding="utf-8", xml_declaration=True)
          PY

      - name: Verify Required Android Resources
        run: |
          test -s android/app/src/main/res/mipmap-mdpi/ic_launcher.png
          test -s android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml
          test -s android/app/src/main/res/drawable-nodpi/ic_launcher_foreground.png
          test -s android/app/src/main/res/drawable-nodpi/ic_stat_nexa.png
          grep -q 'ic_stat_nexa' native/MediaPlaybackService.java

      - name: Build APK
        working-directory: android
        run: |
          chmod +x gradlew
          ./gradlew assembleDebug --stacktrace

      - name: Upload APK
        uses: actions/upload-artifact@v4
        with:
          name: Nexa-Player-APK
          path: android/app/build/outputs/apk/debug/app-debug.apk
          if-no-files-found: error
          retention-days: 30
