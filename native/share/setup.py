"""Adds the share popup. Run after the manifest step of the APK build."""
import shutil
from pathlib import Path
import xml.etree.ElementTree as ET

MAIN = Path("android/app/src/main")
for name in ("ShareDownloadActivity.java", "ShareDownloadService.java"):
    shutil.copy(Path(__file__).parent / name, MAIN / "java/com/nexaplayer/app" / name)

NS = "http://schemas.android.com/apk/res/android"
A = "{%s}" % NS
ET.register_namespace("android", NS)
manifest = MAIN / "AndroidManifest.xml"
tree = ET.parse(manifest)
root = tree.getroot()
app = root.find("application")

# Shared links now open the popup instead of the full app.
for activity in app.findall("activity"):
    for filt in activity.findall("intent-filter"):
        if any(n.get(A + "name") == "android.intent.action.SEND" for n in filt.findall("action")):
            activity.remove(filt)

popup = ET.SubElement(app, "activity", {A + "name": ".ShareDownloadActivity", A + "exported": "true",
    A + "label": "Nexa Player", A + "theme": "@android:style/Theme.Translucent.NoTitleBar",
    A + "taskAffinity": "", A + "excludeFromRecents": "true"})
filt = ET.SubElement(popup, "intent-filter")
ET.SubElement(filt, "action", {A + "name": "android.intent.action.SEND"})
ET.SubElement(filt, "category", {A + "name": "android.intent.category.DEFAULT"})
ET.SubElement(filt, "data", {A + "mimeType": "text/plain"})
ET.SubElement(app, "service", {A + "name": ".ShareDownloadService", A + "exported": "false",
    A + "foregroundServiceType": "dataSync"})

have = {p.get(A + "name") for p in root.findall("uses-permission")}
for permission in ("FOREGROUND_SERVICE", "FOREGROUND_SERVICE_DATA_SYNC", "POST_NOTIFICATIONS",
                   "REQUEST_INSTALL_PACKAGES", "DOWNLOAD_WITHOUT_NOTIFICATION"):
    name = "android.permission." + permission
    if name not in have:
        ET.SubElement(root, "uses-permission", {A + "name": name})
tree.write(manifest, encoding="utf-8", xml_declaration=True)
print("Share popup added")
