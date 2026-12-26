"use strict";
/* Nexa Player: one clean options sheet for the audio player */
(() => {
  const notify = m => typeof showToast === "function" && showToast(m);
  const bridge = () => window.NexaPlaybackBridge;
  const item = () => bridge()?.getCurrentItem?.() || (notify("কোনো গান চলছে না"), null);
  const press = (screen, selector) => () => {
    const b = screen.querySelector(selector);
    if (b) b.click(); else notify("এই অপশনটি এখনো প্রস্তুত নয়");
  };
  const info = (key, label) => () => {
    const i = item();
    if (i) notify(label + ": " + (i.details?.[key] || "তথ্য পাওয়া যায়নি"));
  };
  function cover() {
    const img = document.querySelector("#playerScreen .player-art img");
    if (!img) return notify("এই গানের কভার পাওয়া যায়নি");
    const layer = document.createElement("div");
    layer.className = "player-cover-preview";
    layer.appendChild(img.cloneNode());
    layer.onclick = () => layer.remove();
    document.getElementById("playerScreen").appendChild(layer);
  }
  const plugin = () => window.Capacitor?.registerPlugin?.("YtDownload");
  const fileName = i => i.file?.name || "audio.mp3";
  async function share() {
    const i = item();
    if (!i) return;
    try {
      if (i.nativeUri) await plugin().shareFile({ uri: i.nativeUri, mime: i.file?.type || "audio/*" });
      else if (i.file instanceof Blob && navigator.canShare?.({ files: [i.file] })) await navigator.share({ files: [i.file] });
      else notify("এই ফাইলটি শেয়ার করা যাচ্ছে না");
    } catch (error) { notify(error?.message || "শেয়ার করা যায়নি"); }
  }
  function edit() {
    const i = item();
    if (!i) return;
    if (!i.nativeUri) return notify("শুধু ফোনে থাকা গানের তথ্য সম্পাদনা করা যায়");
    const layer = document.createElement("div");
    layer.className = "player-tag-editor";
    layer.innerHTML = '<form><h3>গানের তথ্য সম্পাদনা</h3><label>নাম<input name="title"></label><label>শিল্পী<input name="artist"></label><label>অ্যালবাম<input name="album"></label><p></p><div><button type="button">বাতিল</button><button type="submit">সেভ করুন</button></div></form>';
    const form = layer.firstChild, status = form.querySelector("p");
    for (const key of ["title", "artist", "album"]) form.elements[key].value = i.details?.[key] || "";
    form.querySelector('[type="button"]').onclick = () => layer.remove();
    form.onsubmit = async event => {
      event.preventDefault();
      const data = { title: form.elements.title.value.trim(), artist: form.elements.artist.value.trim(), album: form.elements.album.value.trim() };
      status.textContent = "ফাইলে সেভ হচ্ছে…";
      try {
        await plugin().editTags({ uri: i.nativeUri, name: fileName(i), ...data });
        i.details = { ...(i.details || {}), ...data };
        if (bridge()?.getCurrentItem?.() === i) bridge().updateCurrentMetadata(data);
        layer.remove();
        notify("গানের ফাইলে তথ্য সেভ হয়েছে");
      } catch (error) { status.textContent = error?.message || "সেভ করা যায়নি"; }
    };
    document.getElementById("playerScreen").appendChild(layer);
  }
  function speed() {
    const audio = document.getElementById("audioPlayer");
    const rates = [0.75, 1, 1.25, 1.5, 1.75, 2];
    audio.playbackRate = rates[(rates.indexOf(audio.playbackRate) + 1) % rates.length];
    notify("Playback speed: " + audio.playbackRate + "×");
  }
  function remove() {
    if (!bridge()?.removeCurrentFromQueue?.()) notify("Queue থেকে সরানো যায়নি");
  }

  function setup(screen) {
    if (!screen || screen.dataset.menuReady) return;
    const actions = screen.querySelector(".player-toolbar-actions");
    const extra = screen.querySelector(".player-extra");
    if (!actions || !extra) return;
    screen.dataset.menuReady = "1";

    const trigger = document.createElement("button");
    trigger.type = "button"; trigger.id = "playerMoreBtn"; trigger.textContent = "⋮";
    trigger.setAttribute("aria-label", "More options");
    const backdrop = document.createElement("div");
    backdrop.className = "player-more-backdrop"; backdrop.hidden = true;
    const menu = document.createElement("div");
    menu.className = "player-more-menu"; menu.id = "playerMoreMenu"; menu.hidden = true;
    actions.appendChild(trigger);
    screen.append(backdrop, menu);

    const close = () => { menu.hidden = backdrop.hidden = true; };
    const list = [
      ["≋", "Equalizer", press(screen, ".nexa-eq-trigger")],
      ["⤨", "Shuffle", press(screen, "#shuffleBtn"), "#shuffleBtn"],
      ["⏩", "Speed", speed],
      ["◷", "Sleep timer", () => window.NexaSleepTimer?.open?.()],
      ["✦", "Immersive", press(screen, ".nexa-immersive-trigger"), ".nexa-immersive-trigger"],
      ["⇄", "Crossfade", press(screen, ".nexa-crossfade-trigger"), ".nexa-crossfade-trigger"],
      ["♬", "Ringtone", press(screen, "#nexaRingtoneBtn")],
      ["🎧", "Earphones", () => window.NexaAudioDevices?.open?.()],
      ["◎", "Album", info("album", "Album")],
      ["♙", "Artist", info("artist", "Artist")],
      ["✎", "Edit info", edit],
      ["▧", "Cover", cover],
      ["↗", "Share", share],
      ["⊖", "Remove", remove],
      ["▦", "Widget", () => notify("Home Screen-এ long-press করে Widgets → Nexa Player বেছে নিন")]
    ];
    const build = () => {
      menu.innerHTML = '<div class="player-more-head">Player options</div><div class="player-more-grid"></div>';
      const grid = menu.lastElementChild;
      for (const [icon, label, run, source] of list) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "player-more-option";
        const src = source && screen.querySelector(source);
        if (src && (src.classList.contains("on") || src.classList.contains("active"))) b.classList.add("on");
        b.innerHTML = "<span>" + icon + "</span>" + label;
        b.onclick = event => { event.stopPropagation(); close(); setTimeout(run, 0); };
        grid.appendChild(b);
      }
    };
    trigger.onclick = event => {
      event.stopPropagation();
      if (!menu.hidden) return close();
      build(); menu.hidden = backdrop.hidden = false;
    };
    backdrop.onclick = event => { event.stopPropagation(); close(); };
    // The theme button belongs in the top bar.
    const theme = screen.querySelector(".player-theme-trigger");
    if (theme) actions.insertBefore(theme, trigger);
  }
  const run = () => setup(document.getElementById("playerScreen"));
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true });
  run();
})();
