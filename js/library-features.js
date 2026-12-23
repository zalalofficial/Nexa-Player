
"use strict";

/* =========================================
   NEXA PLAYER - LIBRARY FEATURES
   Playlists / Folders / Long Press / Share
========================================= */

(() => {
  const STORAGE_KEY = "nexaPlaylists";

  let playlists = [];
  let activeMenu = null;
  let longPressTimer = null;
  let suppressNextClick = false;

  try {
    playlists = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(playlists)) playlists = [];
  } catch (_) {
    playlists = [];
  }

  const savePlaylists = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(playlists));
  };

  const songKey = item => [
    item?.file?.name || "",
    item?.file?.size || 0,
    item?.file?.lastModified || 0
  ].join("|");

  const getMusic = () => musicFiles || [];
  const getVideos = () => videoFiles || [];
  const getSong = key => getMusic().find(item => songKey(item) === key);

  function formatPlaylistDuration(songs) {
    const totalMs = songs.reduce(
      (total, song) => total + Math.max(0, Number(song.duration || 0)),
      0
    );

    if (!totalMs) return "সময় পাওয়া যায়নি";

    const totalSeconds = Math.floor(totalMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${hours} ঘণ্টা ${minutes} মিনিট ${seconds} সেকেন্ড`;
    }

    return `${minutes} মিনিট ${seconds} সেকেন্ড`;
  }

  const toast = message => {
    if (typeof showToast === "function") showToast(message);
  };

  const makeButton = (label, action, className = "") => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    if (className) button.className = className;
    button.onclick = action;
    return button;
  };

  /* ---------- MENU AND PICKER STYLE ---------- */

  const style = document.createElement("style");

  style.textContent = `
    .nexa-menu-backdrop {
      position:fixed;
      inset:0;
      z-index:9998;
      background:rgba(0,0,0,.48);
      backdrop-filter:blur(5px);
      display:flex;
      align-items:flex-end;
      justify-content:center;
      opacity:0;
      transition:opacity .2s ease;
    }

    .nexa-menu-backdrop.show {
      opacity:1;
    }

    .nexa-song-menu {
      width:min(100%,520px);
      max-height:82vh;
      overflow:auto;
      background:#151c19;
      color:#fff;
      border:1px solid rgba(255,255,255,.09);
      border-radius:25px 25px 0 0;
      padding:12px 16px 28px;
      transform:translateY(35px);
      transition:transform .25s cubic-bezier(.2,.8,.2,1);
      box-shadow:0 -12px 45px rgba(0,0,0,.35);
    }

    .nexa-menu-backdrop.show .nexa-song-menu {
      transform:translateY(0);
    }

    .nexa-menu-handle {
      width:38px;
      height:4px;
      border-radius:9px;
      background:#68716c;
      margin:2px auto 16px;
    }

    .nexa-menu-heading {
      font-size:16px;
      font-weight:700;
      line-height:1.45;
      display:-webkit-box;
      -webkit-box-orient:vertical;
      -webkit-line-clamp:2;
      overflow:hidden;
      overflow-wrap:anywhere;
      white-space:normal;
      max-height:2.9em;
      margin:0 4px 14px;
    }

    .nexa-menu-option {
      width:100%;
      border:0;
      background:transparent;
      color:#f3f6f4;
      text-align:left;
      padding:14px 12px;
      border-radius:13px;
      font-size:15px;
      display:flex;
      align-items:center;
      gap:13px;
      cursor:pointer;
    }

    .nexa-menu-option:active {
      background:rgba(25,212,123,.15);
      transform:scale(.985);
    }

    .nexa-menu-option.danger {
      color:#ff7777;
    }

    .nexa-menu-option + .nexa-menu-option {
      margin-top:2px;
    }

    .nexa-song-picker-backdrop {
      position:fixed;
      inset:0;
      z-index:10010;
      display:flex;
      align-items:flex-end;
      justify-content:center;
      background:rgba(0,0,0,.58);
      backdrop-filter:blur(6px);
      opacity:0;
      transition:opacity .2s ease;
    }

    .nexa-song-picker-backdrop.show {
      opacity:1;
    }

    .nexa-song-picker {
      width:min(100%,560px);
      max-height:88dvh;
      display:flex;
      flex-direction:column;
      overflow:hidden;
      color:#f5f7f6;
      background:#111916;
      border:1px solid rgba(255,255,255,.1);
      border-radius:24px 24px 0 0;
      padding:14px 16px calc(18px + env(safe-area-inset-bottom));
      transform:translateY(24px);
      transition:transform .22s ease;
    }

    .nexa-song-picker-backdrop.show .nexa-song-picker {
      transform:translateY(0);
    }

    .nexa-song-picker-handle {
      width:40px;
      height:4px;
      border-radius:8px;
      background:#65716b;
      margin:0 auto 14px;
    }

    .nexa-song-picker h3 {
      margin:0 0 5px;
      font-size:18px;
    }

    .nexa-song-picker-count {
      margin:0 0 12px;
      color:#9eaaa3;
      font-size:13px;
    }

    .nexa-song-picker-search {
      width:100%;
      box-sizing:border-box;
      padding:13px 14px;
      border:1px solid #ffffff20;
      border-radius:12px;
      outline:none;
      background:#202a25;
      color:#fff;
      font-size:15px;
      margin-bottom:10px;
    }

    .nexa-song-picker-list {
      overflow:auto;
      min-height:100px;
      flex:1;
      overscroll-behavior:contain;
    }

    .nexa-song-picker-row {
      display:flex;
      align-items:center;
      gap:12px;
      padding:12px 8px;
      border-bottom:1px solid #ffffff12;
      min-height:48px;
      cursor:pointer;
    }

    .nexa-song-picker-row input {
      width:20px;
      height:20px;
      flex:0 0 20px;
      accent-color:#19d47b;
    }

    .nexa-song-picker-name {
      flex:1;
      min-width:0;
      overflow-wrap:anywhere;
      font-size:14px;
      line-height:1.4;
    }

    .nexa-song-picker-added {
      color:#19d47b;
      font-size:11px;
      white-space:nowrap;
    }

    .nexa-song-picker-empty {
      padding:24px 8px;
      text-align:center;
      color:#aab4ae;
    }

    .nexa-song-picker-actions {
      display:flex;
      gap:10px;
      padding-top:12px;
    }

    .nexa-song-picker-actions button {
      flex:1;
      min-height:46px;
      border:0;
      border-radius:12px;
      background:#26332c;
      color:#fff;
      font-weight:700;
    }

    .nexa-song-picker-actions .primary {
      background:#19d47b;
      color:#062013;
    }

    .nexa-song-picker-actions .primary:disabled {
      opacity:.45;
    }

    .nexa-playlist-card {
      background:rgba(255,255,255,.055);
      border:1px solid rgba(255,255,255,.07);
      padding:15px;
      border-radius:16px;
      margin:10px 0;
    }

    .nexa-playlist-card h3 {
      margin:0 0 5px;
    }

    .nexa-playlist-card p {
      opacity:.65;
      margin:0 0 12px;
      font-size:13px;
    }

    .nexa-playlist-actions {
      display:flex;
      flex-wrap:wrap;
      gap:8px;
    }

    .nexa-playlist-actions button {
      border:0;
      border-radius:10px;
      padding:9px 12px;
      background:rgba(25,212,123,.14);
      color:#19d47b;
    }

    .nexa-folder-heading {
      margin:20px 0 10px;
      padding:10px 12px;
      border-radius:12px;
      background:rgba(25,212,123,.09);
      font-weight:700;
    }

    .nexa-folder-nav {
      position:sticky;
      top:8px;
      z-index:20;
      display:flex;
      gap:7px;
      overflow-x:auto;
      padding:9px 2px 12px;
      margin:0 0 12px;
      background:rgba(8,13,11,.94);
      backdrop-filter:blur(12px);
      scrollbar-width:none;
    }

    .nexa-folder-nav::-webkit-scrollbar { display:none; }

    .nexa-folder-nav button {
      flex:0 0 auto;
      border:1px solid rgba(255,255,255,.12);
      border-radius:999px;
      padding:9px 13px;
      background:#1b2922;
      color:#e9f3ed;
      font-size:12px;
      font-weight:700;
    }

    .nexa-folder-nav button.active {
      color:#062013;
      background:#19d47b;
      border-color:#19d47b;
    }

    .nexa-storage-actions {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      margin:12px 0;
    }
    .nexa-storage-add {
      border:0;
      border-radius:10px;
      padding:10px 13px;
      background:#19d47b;
      color:#062013;
      font-size:12px;
      font-weight:800;
    }
    .nexa-storage-folder {
      display:flex;
      align-items:center;
      gap:8px;
      margin:8px 0;
      padding:10px;
      border:1px solid rgba(255,255,255,.1);
      border-radius:12px;
      background:rgba(255,255,255,.035);
    }
    .nexa-storage-open {
      flex:1;
      min-width:0;
      border:0;
      padding:4px;
      text-align:left;
      background:transparent;
      color:inherit;
      font-size:13px;
      font-weight:700;
    }
    .nexa-storage-remove {
      border:1px solid rgba(255,100,100,.25);
      border-radius:8px;
      padding:7px 9px;
      background:rgba(255,70,70,.08);
      color:#ff9999;
      font-size:11px;
    }
    .nexa-folder-back {
      margin:8px 0 12px;
      border:1px solid rgba(255,255,255,.14);
      border-radius:9px;
      padding:8px 12px;
      background:#1b2922;
      color:#e9f3ed;
      font-size:12px;
      font-weight:700;
    }

    .nexa-empty {
      padding:24px 12px;
      text-align:center;
      opacity:.65;
    }
  `;

  document.head.appendChild(style);

  /* ---------- MENU ---------- */

  function closeMenu() {
    if (!activeMenu) return;

    activeMenu.classList.remove("show");
    const old = activeMenu;
    setTimeout(() => old.remove(), 220);
    activeMenu = null;
  }

  function openMenu(item, type) {
    closeMenu();

    const backdrop = document.createElement("div");
    backdrop.className = "nexa-menu-backdrop";

    const menu = document.createElement("div");
    menu.className = "nexa-song-menu";

    const handle = document.createElement("div");
    handle.className = "nexa-menu-handle";

    const heading = document.createElement("h3");
    heading.className = "nexa-menu-heading";
    heading.textContent = item.file?.name || "Unknown media";

    menu.append(handle, heading);

    const addOption = (label, action, danger = false) => {
      const button = makeButton(
        label,
        () => {
          closeMenu();
          action();
        },
        "nexa-menu-option" + (danger ? " danger" : "")
      );

      menu.appendChild(button);
    };

    addOption("▶  গানটি চালাও", () => {
      if (type === "audio") {
        playAudio(getMusic(), getMusic().indexOf(item));
      } else {
        playVideo(item);
      }
    });

    if (type === "audio") {
      addOption("＋  Playlist-এ যোগ করো", () => {
        openPlaylistPicker(item);
      });

      addOption(
        isFavorite(item)
          ? "♥  প্রিয় গান থেকে বাদ দাও"
          : "♡  প্রিয় গানে যোগ করো",
        () => {
          toggleFavorite(item);

          toast(
            isFavorite(item)
              ? "প্রিয় গানে যোগ হয়েছে"
              : "প্রিয় গান থেকে বাদ হয়েছে"
          );

          if (typeof renderPage === "function") {
            renderPage(currentPage);
          }
        }
      );
    }

    addOption("↗  শেয়ার করো", () => shareMedia(item, type));

    addOption("ℹ  গানের তথ্য দেখো", async () => {
      let details = {};

      try {
        details = await loadMediaDetails(item, type);
      } catch (_) {}

      const info = [
        "নাম: " + (details.title || item.file.name),
        "শিল্পী: " + (details.artist || "অজানা"),
        "অ্যালবাম: " + (details.album || "অজানা"),
        "ফাইল সাইজ: " +
          (Number(item.file.size || 0) / 1048576).toFixed(2) +
          " MB",
        "ধরন: " + (item.file.type || "অজানা")
      ].join("\n");

      alert(info);
    });

    addOption("✕  তালিকা থেকে সরাও", () => {
      const list = type === "audio" ? getMusic() : getVideos();
      const index = list.indexOf(item);

      if (index >= 0) list.splice(index, 1);

      toast("তালিকা থেকে সরানো হয়েছে");

      if (typeof updateCounts === "function") updateCounts();
      if (typeof renderPage === "function") renderPage(currentPage);
    }, true);

    backdrop.appendChild(menu);
    document.body.appendChild(backdrop);
    activeMenu = backdrop;

    backdrop.addEventListener("click", event => {
      if (event.target === backdrop) closeMenu();
    });

    requestAnimationFrame(() => backdrop.classList.add("show"));
  }

  /* ---------- SHARE ---------- */

  async function shareMedia(item, type) {
    try {
      if (item.nativeUri && NativeMediaScanner?.shareMedia) {
        await NativeMediaScanner.shareMedia({
          uri: item.nativeUri,
          mimeType: item.file?.type ||
            (type === "video" ? "video/*" : "audio/*")
        });
        return;
      }

      if (item.file && navigator.share && navigator.canShare) {
        const file = item.file;

        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: file.name,
            files: [file]
          });
          return;
        }
      }

      toast("এই ফাইলটি সরাসরি শেয়ার করা যাচ্ছে না");
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error("Share failed:", error);
        toast("শেয়ার করা যায়নি");
      }
    }
  }

  /* ---------- LONG PRESS ---------- */

  function attachLongPress() {
    document.querySelectorAll(".media-item").forEach(row => {
      if (row.dataset.nexaLongPress === "true") return;

      row.dataset.nexaLongPress = "true";

      const list = row.closest(".media-list");
      const item = row._nexaItem || null;

      const type =
        row.dataset.mediaType ||
        list?.dataset.nexaType ||
        "audio";

      if (!list || !item) return;

      row.addEventListener("pointerdown", event => {
        if (event.target.closest("button")) return;

        clearTimeout(longPressTimer);

        longPressTimer = setTimeout(() => {
          suppressNextClick = true;
          openMenu(item, type);
        }, 550);
      });

      ["pointerup", "pointerleave", "pointercancel"].forEach(name => {
        row.addEventListener(name, () => {
          clearTimeout(longPressTimer);
        });
      });

      row.addEventListener("contextmenu", event => {
        event.preventDefault();
        suppressNextClick = true;
        openMenu(item, type);
      });

      row.addEventListener("click", event => {
        if (suppressNextClick) {
          event.preventDefault();
          event.stopImmediatePropagation();
          suppressNextClick = false;
        }
      }, true);
    });
  }

  /* ---------- PLAYLISTS ---------- */

  function createPlaylist() {
    const name = prompt("নতুন Playlist-এর নাম লিখুন:");

    if (!name || !name.trim()) return;

    const cleanName = name.trim();

    if (
      playlists.some(
        p => p.name.toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      toast("এই নামে Playlist আগে থেকেই আছে");
      return;
    }

    playlists.push({
      id: Date.now().toString(),
      name: cleanName,
      songs: []
    });

    savePlaylists();
    renderPlaylists();
    toast("নতুন Playlist তৈরি হয়েছে");
  }

  function addToPlaylist(item, playlist) {
    const key = songKey(item);

    if (playlist.songs.includes(key)) {
      toast("গানটি Playlist-এ আগে থেকেই আছে");
      return;
    }

    playlist.songs.push(key);
    savePlaylists();
    toast("Playlist-এ গান যোগ হয়েছে");
  }

  /* ---------- CLICKABLE PLAYLIST SELECTOR ---------- */

  function openPlaylistPicker(item) {
    if (!playlists.length) {
      if (!confirm("কোনো Playlist নেই। নতুন Playlist তৈরি করবেন?")) {
        return;
      }

      const name = prompt("Playlist-এর নাম লিখুন:");

      if (!name?.trim()) return;

      const playlist = {
        id: Date.now().toString(),
        name: name.trim(),
        songs: [songKey(item)]
      };

      playlists.push(playlist);
      savePlaylists();
      toast("Playlist তৈরি এবং গান যোগ হয়েছে");
      return;
    }

    const backdrop = document.createElement("div");
    backdrop.className = "nexa-menu-backdrop";

    const menu = document.createElement("div");
    menu.className = "nexa-song-menu";

    const handle = document.createElement("div");
    handle.className = "nexa-menu-handle";

    const heading = document.createElement("h3");
    heading.className = "nexa-menu-heading";
    heading.textContent = "কোন Playlist-এ যোগ করবেন?";

    menu.append(handle, heading);

    playlists.forEach(playlist => {
      const button = makeButton(
        "♫  " + playlist.name,
        () => {
          addToPlaylist(item, playlist);
          closeMenu();
        },
        "nexa-menu-option"
      );

      menu.appendChild(button);
    });

    backdrop.appendChild(menu);
    document.body.appendChild(backdrop);
    activeMenu = backdrop;

    backdrop.addEventListener("click", event => {
      if (event.target === backdrop) closeMenu();
    });

    requestAnimationFrame(() => backdrop.classList.add("show"));
  }

  /* ---------- MULTI-SELECT SONG PICKER ---------- */

  function openSongPicker(playlist) {
    const songs = getMusic();

    if (!songs.length) {
      toast("আগে গান স্ক্যান বা Import করুন");
      return;
    }

    const selected = new Set();

    const backdrop = document.createElement("div");
    backdrop.className = "nexa-song-picker-backdrop";

    const panel = document.createElement("section");
    panel.className = "nexa-song-picker";

    const handle = document.createElement("div");
    handle.className = "nexa-song-picker-handle";

    const heading = document.createElement("h3");
    heading.textContent = "Playlist-এ গান যোগ করুন";

    const count = document.createElement("p");
    count.className = "nexa-song-picker-count";

    const search = document.createElement("input");
    search.type = "search";
    search.className = "nexa-song-picker-search";
    search.placeholder = "গানের নাম লিখে খুঁজুন…";
    search.setAttribute("aria-label", "গান খুঁজুন");

    const list = document.createElement("div");
    list.className = "nexa-song-picker-list";

    const actions = document.createElement("div");
    actions.className = "nexa-song-picker-actions";

    function closePicker() {
      backdrop.classList.remove("show");
      setTimeout(() => backdrop.remove(), 220);
    }

    function updateCount() {
      count.textContent =
        selected.size + "টি গান নির্বাচন করা হয়েছে";

      add.disabled = selected.size === 0;

      add.textContent = selected.size
        ? selected.size + "টি গান Playlist-এ যোগ করুন"
        : "নির্বাচিত গান যোগ করুন";
    }

    function renderSongRows() {
      list.innerHTML = "";

      const query = search.value.trim().toLocaleLowerCase();
      let visible = 0;

      songs.forEach(song => {
        const name = song.file?.name || "Unknown media";

        if (
          query &&
          !name.toLocaleLowerCase().includes(query)
        ) {
          return;
        }

        visible++;

        const key = songKey(song);
        const alreadyAdded = playlist.songs.includes(key);

        const row = document.createElement("div");
        row.className = "nexa-song-picker-row";
        row.setAttribute("role", "checkbox");
        row.setAttribute("aria-checked", "false");
        row.tabIndex = alreadyAdded ? -1 : 0;

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = selected.has(key);
        checkbox.disabled = alreadyAdded;
        row.setAttribute("aria-checked", checkbox.checked ? "true" : "false");

        function syncSelection() {
          if (checkbox.checked) {
            selected.add(key);
          } else {
            selected.delete(key);
          }

          row.setAttribute("aria-checked", checkbox.checked ? "true" : "false");
          updateCount();
        }

        checkbox.addEventListener("change", syncSelection);

        row.addEventListener("click", event => {
          if (checkbox.disabled || event.target === checkbox) return;
          checkbox.checked = !checkbox.checked;
          syncSelection();
        });

        row.addEventListener("keydown", event => {
          if (
            checkbox.disabled ||
            (event.key !== "Enter" && event.key !== " ")
          ) return;

          event.preventDefault();
          checkbox.checked = !checkbox.checked;
          syncSelection();
        });

        const title = document.createElement("span");
        title.className = "nexa-song-picker-name";
        title.textContent = name;

        row.append(checkbox, title);

        if (alreadyAdded) {
          const status = document.createElement("small");
          status.className = "nexa-song-picker-added";
          status.textContent = "যোগ করা আছে";
          row.appendChild(status);
        }

        list.appendChild(row);
      });

      if (!visible) {
        const empty = document.createElement("div");
        empty.className = "nexa-song-picker-empty";
        empty.textContent = "এই নামে কোনো গান পাওয়া যায়নি";
        list.appendChild(empty);
      }

      updateCount();
    }

    function addSelected() {
      if (!selected.size) return;

      let added = 0;

      songs.forEach(song => {
        const key = songKey(song);

        if (
          selected.has(key) &&
          !playlist.songs.includes(key)
        ) {
          playlist.songs.push(key);
          added++;
        }
      });

      savePlaylists();
      closePicker();
      renderPlaylists();

      toast(added + "টি গান Playlist-এ যোগ হয়েছে");
    }

    const cancel = makeButton(
      "বন্ধ করুন",
      closePicker
    );

    const add = makeButton(
      "নির্বাচিত গান যোগ করুন",
      addSelected,
      "primary"
    );

    add.disabled = true;

    search.addEventListener("input", renderSongRows);

    actions.append(cancel, add);
    panel.append(handle, heading, count, search, list, actions);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);

    backdrop.addEventListener("click", event => {
      if (event.target === backdrop) closePicker();
    });

    renderSongRows();

    requestAnimationFrame(() => {
      backdrop.classList.add("show");
      search.focus({ preventScroll: true });
    });
  }

  /* ---------- RENDER PLAYLISTS ---------- */

  function renderPlaylists() {
    const root = pageRoot();
    root.innerHTML = "";

    const heading = document.createElement("h2");
    heading.className = "page-title";
    heading.textContent = "Playlists";
    root.appendChild(heading);

    const subtitle = document.createElement("p");
    subtitle.className = "page-subtitle";
    subtitle.textContent = "আপনার পছন্দের গানগুলো একসাথে রাখুন";
    root.appendChild(subtitle);

    root.appendChild(
      makeButton("＋ Create Playlist", createPlaylist)
    );

    if (!playlists.length) {
      const empty = document.createElement("div");
      empty.className = "nexa-empty";
      empty.textContent = "এখনো কোনো Playlist তৈরি করা হয়নি";
      root.appendChild(empty);
      return;
    }

    playlists.forEach(playlist => {
      const card = document.createElement("section");
      card.className = "nexa-playlist-card";

      const title = document.createElement("h3");
      title.textContent = "♫  " + playlist.name;

      const playlistSongs = playlist.songs
        .map(getSong)
        .filter(Boolean);

      const count = document.createElement("p");
      count.textContent =
        playlistSongs.length +
        " songs • মোট সময়: " +
        formatPlaylistDuration(playlistSongs);

      const actions = document.createElement("div");
      actions.className = "nexa-playlist-actions";

      actions.appendChild(
        makeButton("▶ Play", () => {
          const songs = playlist.songs
            .map(getSong)
            .filter(Boolean);

          if (!songs.length) {
            toast("এই Playlist-এ চালানোর মতো গান নেই");
            return;
          }

          playAudio(songs, 0);
        })
      );

      actions.appendChild(
        makeButton("＋ Add Songs", () => {
          openSongPicker(playlist);
        })
      );

      actions.appendChild(
        makeButton("✎ Rename", () => {
          const name = prompt(
            "নতুন নাম লিখুন:",
            playlist.name
          );

          if (name?.trim()) {
            playlist.name = name.trim();
            savePlaylists();
            renderPlaylists();
          }
        })
      );

      actions.appendChild(
        makeButton("🗑 Delete", () => {
          if (!confirm("এই Playlist মুছে ফেলবেন?")) return;

          playlists = playlists.filter(
            p => p.id !== playlist.id
          );

          savePlaylists();
          renderPlaylists();
        })
      );

      card.append(title, count, actions);

      playlist.songs.forEach(key => {
        const song = getSong(key);
        if (!song) return;

        const row = document.createElement("div");
        row.className = "media-item";

        const name = document.createElement("span");
        name.className = "media-details";
        name.textContent = song.file.name;

        const play = makeButton("▶", () => {
          const songs = playlist.songs
            .map(getSong)
            .filter(Boolean);

          playAudio(songs, songs.indexOf(song));
        });

        const remove = makeButton("✕", () => {
          playlist.songs = playlist.songs.filter(
            k => k !== key
          );

          savePlaylists();
          renderPlaylists();
        });

        row.append(name, play, remove);
        card.appendChild(row);
      });

      root.appendChild(card);
    });
  }

  /* ---------- FOLDER VIEW ---------- */

  function renderStorageFolderContents(folder, root) {
    root.innerHTML = "";

    const heading = document.createElement("h2");
    heading.className = "page-title";
    heading.textContent = "📁 " + (folder.name || "Storage Folder");

    const subtitle = document.createElement("p");
    subtitle.className = "page-subtitle";
    subtitle.textContent = "এই ফোল্ডার ও এর সাব-ফোল্ডারের Audio ও Video";

    const back = makeButton("← সব ফোল্ডার", renderFolders, "nexa-folder-back");
    root.append(heading, subtitle, back);

    const loading = document.createElement("div");
    loading.className = "nexa-empty";
    loading.textContent = "ফোল্ডার স্ক্যান হচ্ছে...";
    root.appendChild(loading);

    NativeMediaScanner.listStorageFolder({ uri: folder.uri }).then(result => {
      if (!root.isConnected || currentPage !== "folders") return;

      const rawItems = result?.items || [];
      const audioItems = rawItems
        .filter(item => item.mediaType === "audio")
        .map(item => makeMediaItem(item, "audio"));
      const videoItems = rawItems
        .filter(item => item.mediaType === "video")
        .map(item => makeMediaItem(item, "video"));

      loading.remove();

      const summary = document.createElement("p");
      summary.className = "page-subtitle";
      summary.textContent = audioItems.length + "টি গান • " +
        videoItems.length + "টি ভিডিও";
      root.appendChild(summary);

      [
        { title: "♫ Audio", items: audioItems, type: "audio" },
        { title: "▶ Video", items: videoItems, type: "video" }
      ].forEach(group => {
        const section = document.createElement("h3");
        section.className = "nexa-folder-heading";
        section.textContent = group.title + " • " + group.items.length;
        root.appendChild(section);

        if (!group.items.length) {
          const empty = document.createElement("div");
          empty.className = "nexa-empty";
          empty.textContent = "কোনো মিডিয়া পাওয়া যায়নি";
          root.appendChild(empty);
          return;
        }

        const list = document.createElement("div");
        list.className = "media-list";
        list.dataset.nexaType = group.type;
        root.appendChild(list);
        drawList(group.items, group.type, list);
      });

      attachLongPress();
    }).catch(error => {
      console.error("Storage folder scan failed:", error);
      loading.textContent = "ফোল্ডার পড়া যায়নি। অনুমতি আবার দিন অথবা ফোল্ডারটি পুনরায় যোগ করুন।";
    });
  }

  async function loadStorageFolderCards(container) {
    if (!NativeMediaScanner?.getSavedStorageFolders) {
      const note = document.createElement("div");
      note.className = "nexa-empty";
      note.textContent = "ফোনের Storage Folder Picker ব্যবহার করতে ইনস্টল করা Android অ্যাপ খুলুন।";
      container.appendChild(note);
      return;
    }

    try {
      const response = await NativeMediaScanner.getSavedStorageFolders();
      const folders = response?.folders || [];

      if (!folders.length) {
        const empty = document.createElement("div");
        empty.className = "nexa-empty";
        empty.textContent = "এখনো কোনো Storage Folder যোগ করা হয়নি";
        container.appendChild(empty);
        return;
      }

      folders.forEach(folder => {
        const row = document.createElement("div");
        row.className = "nexa-storage-folder";

        const open = makeButton(
          "📁  " + (folder.name || "Storage Folder") + "  ›",
          () => renderStorageFolderContents(folder, pageRoot()),
          "nexa-storage-open"
        );

        const remove = makeButton("বাদ দিন", async () => {
          if (!confirm("এই ফোল্ডারটি তালিকা থেকে বাদ দেবেন?")) return;
          try {
            await NativeMediaScanner.removeStorageFolder({ uri: folder.uri });
            toast("ফোল্ডারটি বাদ দেওয়া হয়েছে");
            renderFolders();
          } catch (error) {
            console.error(error);
            toast("ফোল্ডারটি বাদ দেওয়া যায়নি");
          }
        }, "nexa-storage-remove");

        row.append(open, remove);
        container.appendChild(row);
      });
    } catch (error) {
      console.error("Saved storage folders unavailable:", error);
      const note = document.createElement("div");
      note.className = "nexa-empty";
      note.textContent = "Storage Folder তালিকা লোড করা যায়নি";
      container.appendChild(note);
    }
  }

  function renderFolders() {
    const root = pageRoot();
    root.innerHTML = "";

    const heading = document.createElement("h2");
    heading.className = "page-title";
    heading.textContent = "Folders";

    const subtitle = document.createElement("p");
    subtitle.className = "page-subtitle";
    subtitle.textContent = "Internal Storage ও SD Card-এর ফোল্ডার ব্রাউজ করুন";

    root.append(heading, subtitle);

    const quickNav = document.createElement("nav");
    quickNav.className = "nexa-folder-nav";
    quickNav.setAttribute("aria-label", "অন্য পেজে যান");

    [
      ["⌂ Home", "home"],
      ["♫ Music", "music"],
      ["▶ Video", "video"],
      ["♫ Playlists", "playlists"],
      ["⚙ Settings", "settings"]
    ].forEach(([label, page]) => {
      const button = makeButton(label, () => renderPage(page));
      quickNav.appendChild(button);
    });

    root.appendChild(quickNav);

    const storageHeading = document.createElement("h3");
    storageHeading.className = "nexa-folder-heading";
    storageHeading.textContent = "📂 Storage Folders";

    const storageActions = document.createElement("div");
    storageActions.className = "nexa-storage-actions";

    const storageHint = document.createElement("span");
    storageHint.className = "page-subtitle";
    storageHint.textContent = "ফোন বা SD Card থেকে ফোল্ডার যোগ করুন";

    const addButton = makeButton("＋ Add Folder", async () => {
      if (!NativeMediaScanner?.pickStorageFolder) {
        toast("এই সুবিধার জন্য Android অ্যাপ ব্যবহার করুন");
        return;
      }
      try {
        const selected = await NativeMediaScanner.pickStorageFolder();
        if (selected?.uri) {
          toast(selected.alreadyAdded ? "ফোল্ডারটি আগে থেকেই যোগ করা আছে" : "ফোল্ডার যোগ হয়েছে");
          renderFolders();
        }
      } catch (error) {
        console.error("Storage folder picker failed:", error);
        toast("ফোল্ডার নির্বাচন করা যায়নি");
      }
    }, "nexa-storage-add");

    storageActions.append(storageHint, addButton);
    const storageList = document.createElement("div");
    root.append(storageHeading, storageActions, storageList);
    loadStorageFolderCards(storageList);

    const libraryHeading = document.createElement("h3");
    libraryHeading.className = "nexa-folder-heading";
    libraryHeading.textContent = "♫ Scanned Library Folders";
    root.appendChild(libraryHeading);

    [
      { title: "♫ Music", list: getMusic(), type: "audio" },
      { title: "▶ Videos", list: getVideos(), type: "video" }
    ].forEach(group => {
      const sectionTitle = document.createElement("h3");
      sectionTitle.className = "nexa-folder-heading";
      sectionTitle.textContent = group.title;
      root.appendChild(sectionTitle);

      const folders = new Map();
      group.list.forEach(item => {
        const rawPath = String(item.folderPath || "")
          .replace(/\\/g, "/")
          .trim();
        const parts = rawPath.split("/").filter(Boolean);
        let folderName = parts.length ? parts[parts.length - 1] : "অন্যান্য";

        if (/\\.[a-z0-9]{1,8}$/i.test(folderName) && parts.length > 1) {
          folderName = parts[parts.length - 2];
        }

        if (!folders.has(folderName)) folders.set(folderName, []);
        folders.get(folderName).push(item);
      });

      if (!folders.size) {
        const empty = document.createElement("div");
        empty.className = "nexa-empty";
        empty.textContent = "কোনো মিডিয়া পাওয়া যায়নি";
        root.appendChild(empty);
      }

      folders.forEach((items, folderName) => {
        const folderTitle = document.createElement("div");
        folderTitle.className = "nexa-folder-heading";
        folderTitle.textContent = "📁 " + folderName + " • " + items.length;
        root.appendChild(folderTitle);

        const box = document.createElement("div");
        box.className = "media-list";
        box.dataset.nexaType = group.type;
        root.appendChild(box);
        drawList(items, group.type, box);
      });
    });

    attachLongPress();
  }

  /* ---------- WRAP ORIGINAL RENDERERS ---------- */

  const originalDrawList = window.drawList;
  const originalRenderPage = window.renderPage;

  if (typeof originalDrawList === "function") {
    window.drawList = function(list, type, container) {
      container.dataset.nexaType = type;
      originalDrawList(list, type, container);
      attachLongPress();
    };
  }

  if (typeof originalRenderPage === "function") {
    window.renderPage = function(page) {
      if (page === "playlists") {
        currentPage = page;

        if (typeof setNavigation === "function") {
          setNavigation(page);
        }

        if (typeof homeMode === "function") {
          homeMode(false);
        }

        renderPlaylists();
        return;
      }

      if (page === "folders") {
        currentPage = page;

        if (typeof setNavigation === "function") {
          setNavigation(page);
        }

        if (typeof homeMode === "function") {
          homeMode(false);
        }

        renderFolders();
        return;
      }

      originalRenderPage(page);
      attachLongPress();
    };
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });

})();
