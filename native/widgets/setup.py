"""Adds the home-screen widgets (Capsule, Medium, Large, Portrait). Run after the manifest step of the APK build."""
from pathlib import Path
import xml.etree.ElementTree as ET

MAIN = Path("android/app/src/main")
RES, JAVA = MAIN / "res", MAIN / "java/com/nexaplayer/app"
NS = "http://schemas.android.com/apk/res/android"
A = "{%s}" % NS
ET.register_namespace("android", NS)

def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def vector(name, path, color="#FFFFFF"):
    write(RES / f"drawable/{name}.xml",
          f'<vector xmlns:android="{NS}" android:width="24dp" android:height="24dp" android:viewportWidth="24" '
          f'android:viewportHeight="24"><path android:fillColor="{color}" android:pathData="{path}"/></vector>')

def shape(name, start, end, radius, kind="rectangle", stroke="#1FFFFFFF"):
    corners = f'<corners android:radius="{radius}dp"/>' if kind == "rectangle" else ""
    write(RES / f"drawable/{name}.xml",
          f'<shape xmlns:android="{NS}" android:shape="{kind}"><gradient android:startColor="{start}" '
          f'android:endColor="{end}" android:angle="315"/>{corners}<stroke android:width="1dp" android:color="{stroke}"/></shape>')

vector("ic_nw_prev", "M6,6h2v12H6zM9.5,12L18,6v12z")
vector("ic_nw_next", "M16,6h2v12h-2zM6,6l8.5,6L6,18z")
vector("ic_nw_play", "M8,5v14l11,-7z", "#06120C")
vector("ic_nw_pause", "M7,5h4v14H7zM13,5h4v14h-4z", "#06120C")
vector("ic_nw_note", "M12,3v10.5A4,4 0,1 0,14 17V7h4V3z", "#5EF2B0")
shape("nw_play_bg", "#5EF2B0", "#19C472", 0, "oval", "#00000000")
shape("nw_art_bg", "#24453A", "#141C2A", 18)
shape("nw_bg", "#F2182420", "#F20D1117", 26)
shape("nw_capsule_bg", "#F21B2A24", "#F2101318", 60)

def image(i, w, h, src, extra=""):
    return (f'<ImageView android:id="@+id/widget_{i}" android:layout_width="{w}" android:layout_height="{h}" '
            f'android:src="@drawable/{src}" {extra}/>')

def art(w, h, extra=""):
    return image("art", w, h, "ic_nw_note",
                 f'android:background="@drawable/nw_art_bg" android:scaleType="centerInside" android:padding="4dp" {extra}')

def labels(title, sub, gravity="start", w="match_parent", extra=""):
    one = lambda i, size, color, more: (
        f'<TextView android:id="@+id/widget_{i}" android:layout_width="match_parent" android:layout_height="wrap_content" '
        f'android:textSize="{size}sp" android:textColor="{color}" android:maxLines="1" android:ellipsize="end" '
        f'android:gravity="{gravity}" {more}/>')
    return (f'<LinearLayout android:layout_width="{w}" android:layout_height="wrap_content" android:orientation="vertical" {extra}>'
            + one("title", title, "#FFFFFF", 'android:textStyle="bold"') + one("artist", sub, "#9FB5AA", "") + '</LinearLayout>')

def controls(side, main, extra="", width="match_parent"):
    def cell(name, size, src, more=""):
        return ('<FrameLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1">'
                + image(name, f"{size}dp", f"{size}dp", src,
                        f'android:layout_gravity="center" android:padding="{size // 4}dp" {more}') + '</FrameLayout>')
    return (f'<LinearLayout android:layout_width="{width}" android:layout_height="wrap_content" android:gravity="center" {extra}>'
            + cell("previous", side, "ic_nw_prev")
            + cell("play_pause", main, "ic_nw_play", 'android:background="@drawable/nw_play_bg"')
            + cell("next", side, "ic_nw_next") + '</LinearLayout>')

def layout(name, body, bg="nw_bg", orientation="vertical", pad=14):
    write(RES / f"layout/{name}.xml",
          f'<LinearLayout xmlns:android="{NS}" android:id="@+id/widget_root" android:layout_width="match_parent" '
          f'android:layout_height="match_parent" android:orientation="{orientation}" android:gravity="center" '
          f'android:padding="{pad}dp" android:background="@drawable/{bg}">{body}</LinearLayout>')

row = lambda inner: ('<LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" '
                     f'android:gravity="center_vertical">{inner}</LinearLayout>')
grow = 'android:layout_weight="1" android:layout_marginLeft="10dp"'

layout("nexa_w_capsule", art("34dp", "34dp") + labels(12, 9, w="0dp", extra=grow) + controls(30, 34, width="104dp"),
       "nw_capsule_bg", "horizontal", 4)
layout("nexa_w_medium", row(art("40dp", "40dp") + labels(14, 11, w="0dp", extra=grow))
       + controls(34, 40, 'android:layout_marginTop="6dp"'), pad=10)
layout("nexa_w_large", art("match_parent", "0dp", 'android:layout_weight="1"')
       + labels(16, 12, "center", extra='android:layout_marginTop="8dp"')
       + controls(44, 52, 'android:layout_marginTop="8dp"'), pad=12)
layout("nexa_w_portrait", art("match_parent", "0dp", 'android:layout_weight="1"')
       + labels(12, 10, "center", extra='android:layout_marginTop="6dp"')
       + controls(30, 36, 'android:layout_marginTop="6dp"'), pad=8)

widgets = [("NexaCapsuleWidget", "nexa_w_capsule", "Nexa Capsule", 250, 40),
           ("NexaLargeWidget", "nexa_w_large", "Nexa Large", 250, 250),
           ("NexaPortraitWidget", "nexa_w_portrait", "Nexa Portrait", 110, 180)]

# The original widget (declared by the workflow) becomes the Medium size.
write(RES / "xml/nexa_player_widget_info.xml",
      f'<appwidget-provider xmlns:android="{NS}" android:minWidth="250dp" android:minHeight="110dp" android:targetCellWidth="4" android:targetCellHeight="2" '
      'android:updatePeriodMillis="0" android:initialLayout="@layout/nexa_w_medium" '
      'android:resizeMode="horizontal|vertical" android:widgetCategory="home_screen"/>')

manifest = MAIN / "AndroidManifest.xml"
tree = ET.parse(manifest)
app = tree.getroot().find("application")
for receiver in app.findall("receiver"):
    if receiver.get(A + "name") == ".NexaPlayerWidgetProvider":
        receiver.set(A + "label", "Nexa Medium")
cells = {"nexa_w_capsule": (4, 1), "nexa_w_large": (4, 4), "nexa_w_portrait": (2, 3)}
for cls, name, label, width, height in widgets:
    write(JAVA / f"{cls}.java",
          "package com.nexaplayer.app;\n\n"
          f"public class {cls} extends NexaPlayerWidgetProvider {{\n"
          f"    @Override protected int fixedLayout() {{ return R.layout.{name}; }}\n}}\n")
    write(RES / f"xml/{name}_info.xml",
          f'<appwidget-provider xmlns:android="{NS}" android:minWidth="{width}dp" android:minHeight="{height}dp" '
          f'android:targetCellWidth="{cells[name][0]}" android:targetCellHeight="{cells[name][1]}" '
          f'android:updatePeriodMillis="0" android:initialLayout="@layout/{name}" '
          'android:resizeMode="horizontal|vertical" android:widgetCategory="home_screen"/>')
    receiver = ET.SubElement(app, "receiver", {A + "name": "." + cls, A + "exported": "true", A + "label": label})
    filt = ET.SubElement(receiver, "intent-filter")
    ET.SubElement(filt, "action", {A + "name": "android.appwidget.action.APPWIDGET_UPDATE"})
    ET.SubElement(receiver, "meta-data", {A + "name": "android.appwidget.provider", A + "resource": f"@xml/{name}_info"})
tree.write(manifest, encoding="utf-8", xml_declaration=True)
print("Added", len(widgets), "widgets")
