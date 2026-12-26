"""Adds three extra home-screen widgets. Run after the manifest step of the APK build."""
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

def text(i, size, color="#FFFFFF", w="match_parent", h="wrap_content", extra=""):
    return (f'<TextView android:id="@+id/widget_{i}" android:layout_width="{w}" android:layout_height="{h}" '
            f'android:textSize="{size}sp" android:textColor="{color}" android:maxLines="1" '
            f'android:ellipsize="end" {extra}/>')

def controls(accent, height, play_bg=""):
    def b(i, label, size, color, more=""):
        return text(i, size, color, "0dp", f"{height}dp",
                    f'android:layout_weight="1" android:gravity="center" android:text="{label}" {more}')
    return ('<LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" '
            'android:orientation="horizontal" android:gravity="center">'
            + b("previous", "|◀", 17, "#FFFFFF") + b("play_pause", "▶", 22, accent, play_bg)
            + b("next", "▶|", 17, "#FFFFFF") + '</LinearLayout>')

def layout(name, body, orientation="vertical"):
    write(RES / f"layout/{name}.xml",
          f'<LinearLayout xmlns:android="{NS}" android:id="@+id/widget_root" '
          'android:layout_width="match_parent" android:layout_height="match_parent" '
          f'android:orientation="{orientation}" android:gravity="center" android:padding="12dp" '
          f'android:background="@drawable/{name}_bg">{body}</LinearLayout>')

def background(name, start, end, radius, stroke):
    write(RES / f"drawable/{name}_bg.xml",
          f'<shape xmlns:android="{NS}"><gradient android:startColor="{start}" android:endColor="{end}" '
          f'android:angle="315"/><corners android:radius="{radius}dp"/>'
          f'<stroke android:width="1dp" android:color="{stroke}"/></shape>')

center = 'android:gravity="center"'
bold = center + ' android:textStyle="bold"'

# 1. Vinyl (square)
background("nexa_w_vinyl", "#3A3654", "#1D1B28", 30, "#55FFFFFF")
layout("nexa_w_vinyl",
       f'<TextView android:layout_width="52dp" android:layout_height="52dp" android:gravity="center" '
       'android:text="♫" android:textSize="24sp" android:textColor="#C9CDFA" android:background="@drawable/nexa_w_disc"/>'
       + text("title", 13, extra=bold) + text("artist", 10, "#B8B4CC", extra=center)
       + controls("#A9B4FF", 40))
write(RES / "drawable/nexa_w_disc.xml",
      f'<shape xmlns:android="{NS}" android:shape="oval"><solid android:color="#15141D"/>'
      '<stroke android:width="4dp" android:color="#6E6B8A"/></shape>')

# 2. Aurora (slim bar)
background("nexa_w_aurora", "#0F9E7A", "#4A3B9C", 40, "#665EF2C2")
layout("nexa_w_aurora",
       '<LinearLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1" '
       'android:orientation="vertical" android:paddingLeft="6dp">'
       + text("title", 13, extra='android:textStyle="bold"') + text("artist", 10, "#DDFCF2") + '</LinearLayout>'
       + '<LinearLayout android:layout_width="132dp" android:layout_height="wrap_content">'
       + controls("#FFFFFF", 44) + '</LinearLayout>', "horizontal")

# 3. Neon (wide)
background("nexa_w_neon", "#000000", "#0B0B16", 22, "#FF22E4FF")
layout("nexa_w_neon",
       text("title", 17, "#22E4FF", extra=bold) + text("artist", 12, "#FF7AE0", extra=center)
       + controls("#22E4FF", 50))

# The stock large layout used <View>, which home-screen widgets cannot load.
large = RES / "layout/nexa_player_widget_large.xml"
if large.exists():
    s = large.read_text(encoding="utf-8")
    large.write_text(s.replace("<View ", "<FrameLayout "), encoding="utf-8")

widgets = [("NexaVinylWidget", "nexa_w_vinyl", "Nexa Vinyl", 130, 140),
           ("NexaAuroraWidget", "nexa_w_aurora", "Nexa Aurora", 250, 60),
           ("NexaNeonWidget", "nexa_w_neon", "Nexa Neon", 250, 120)]

manifest = MAIN / "AndroidManifest.xml"
tree = ET.parse(manifest)
app = tree.getroot().find("application")
for cls, name, label, width, height in widgets:
    write(JAVA / f"{cls}.java",
          "package com.nexaplayer.app;\n\n"
          f"public class {cls} extends NexaPlayerWidgetProvider {{\n"
          f"    @Override protected int fixedLayout() {{ return R.layout.{name}; }}\n}}\n")
    write(RES / f"xml/{name}_info.xml",
          f'<appwidget-provider xmlns:android="{NS}" android:minWidth="{width}dp" android:minHeight="{height}dp" '
          f'android:updatePeriodMillis="0" android:initialLayout="@layout/{name}" '
          'android:resizeMode="horizontal|vertical" android:widgetCategory="home_screen"/>')
    receiver = ET.SubElement(app, "receiver", {A + "name": "." + cls, A + "exported": "true", A + "label": label})
    filt = ET.SubElement(receiver, "intent-filter")
    ET.SubElement(filt, "action", {A + "name": "android.appwidget.action.APPWIDGET_UPDATE"})
    ET.SubElement(receiver, "meta-data", {A + "name": "android.appwidget.provider", A + "resource": f"@xml/{name}_info"})
tree.write(manifest, encoding="utf-8", xml_declaration=True)
print("Added", len(widgets), "widgets")
