
"use strict";

/* =========================================
   NEXA PLAYER - LIBRARY FEATURES
   Playlists / Folders / Long Press Menu / Share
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
  const totalMs = songs.reduce((total, song) => {
    return total + Math.max(0, Number(song.duration || 0));
  }, 0);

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

  /* ---------- MENU STYLE ---------- */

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
    .nexa-menu-backdrop.show { opacity:1; }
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
      width:38px;height:4px;border-radius:9px;
      background:#68716c;margin:2px auto 16px;
    }
    .nexa-menu-heading {
      font-size:16px;font-weight:700;
      overflow:hidden;text-overflow:ellipsis;
      white-space:nowrap;margin:0 4px 14px;
    }
    .nexa-menu-option {
      width:100%;border:0;background:transparent;
      color:#f3f6f4;text-align:left;
      padding:14px 12px;border-radius:13px;
      font-size:15px;display:flex;align-items:center;
      gap:13px;cursor:pointer;
    }
    .nexa-menu-option:active {
      background:rgba(25,212,123,.15);
      transform:scale(.985);
    }
    .nexa-menu-option.danger { color:#ff7777; }
    .nexa-menu-option + .nexa-menu-option { margin-top:2px; }
    .nexa-playlist-card {
      background:rgba(255,255,255,.055);
      border:1px solid rgba(255,255,255,.07);
      padding:15px;border-radius:16px;margin:10px 0;
    }
    .nexa-playlist-card h3 { margin:0 0 5px; }
    .nexa-playlist-card p { opacity:.65;margin:0 0 12px;font-size:13px; }
    .nexa-playlist-actions {
      display:flex;flex-wrap:wrap;gap:8px;
    }
    .nexa-playlist-actions button {
      border:0;border-radius:10px;padding:9px 12px;
      background:rgba(25,212,123,.14);color:#19d47b;
    }
    .nexa-folder-heading {
      margin:20px 0 10px;
      padding:10px 12px;
      border-radius:12px;
      background:rgba(25,212,123,.09);
      font-weight:700;
    }
    .nexa-empty {
      padding:24px 12px;text-align:center;opacity:.65;
    }
  `;
  document.head.appendChild(style);

  /* ---------- MENU ---------- */

  function closeMenu() {
    if (activeMenu) {
      activeMenu.classList.remove("show");
      const old = activeMenu;
      setTimeout(() => old.remove(), 220);
      activeMenu = null;
    }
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
      const button = makeButton(label, () => {
        closeMenu();
        action();
      }, "nexa-menu-option" + (danger ? " danger" : ""));
      menu.appendChild(button);
    };

    addOption("▶  গানটি চালাও", () => {
      if (type === "audio") playAudio(getMusic(), getMusic().indexOf(item));
      else playVideo(item);
    });

    if (type === "audio") {
      addOption("＋  Playlist-এ যোগ করো", () => openPlaylistPicker(item));

      addOption(
        isFavorite(item) ? "♥  প্রিয় গান থেকে বাদ দাও" : "♡  প্রিয় গানে যোগ করো",
        () => {
          toggleFavorite(item);
          toast(isFavorite(item) ? "প্রিয় গানে যোগ হয়েছে" : "প্রিয় গান থেকে বাদ হয়েছে");
          if (typeof renderPage === "function") renderPage(currentPage);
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
        "ফাইল সাইজ: " + (Number(item.file.size || 0) / 1048576).toFixed(2) + " MB",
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

  /* ---------- ANDROID / FILE SHARE ---------- */

  async function shareMedia(item, type) {
    try {
      if (item.nativeUri && NativeMediaScanner?.shareMedia) {
        await NativeMediaScanner.shareMedia({ uri: item.nativeUri });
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

      const title = row.querySelector(".media-details h4")?.textContent || "";
      const list = row.closest(".media-list");
      if (!list) return;

      let item = null;
      let type = "audio";

      if (list.dataset.nexaType) type = list.dataset.nexaType;

      const source = type === "video" ? getVideos() : getMusic();
      item = source.find(entry =>
        entry.file?.name === title ||
        entry.file?.name?.replace(/\.[^/.]+$/, "") === title
      );

      if (!item) return;

      row.addEventListener("pointerdown", event => {
        if (event.target.closest("button")) return;

        clearTimeout(longPressTimer);
        longPressTimer = setTimeout(() => {
          suppressNextClick = true;
          openMenu(item, type);
        }, 550);
      });

      ["pointerup", "pointerleave", "pointercancel"].forEach(name => {
        row.addEventListener(name, () => clearTimeout(longPressTimer));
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
    if (playlists.some(p => p.name.toLowerCase() === cleanName.toLowerCase())) {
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

  function openPlaylistPicker(item) {
    if (!playlists.length) {
      const create = confirm("কোনো Playlist নেই। নতুন Playlist তৈরি করবেন?");
      if (create) {
        const name = prompt("Playlist-এর নাম লিখুন:");
        if (name?.trim()) {
          const playlist = {
            id: Date.now().toString(),
            name: name.trim(),
            songs: [songKey(item)]
          };
          playlists.push(playlist);
          savePlaylists();
          toast("Playlist তৈরি এবং গান যোগ হয়েছে");
        }
      }
      return;
    }

    const choices = playlists.map((p, i) => `${i + 1}. ${p.name}`).join("\n");
    const answer = prompt("কোন Playlist-এ যোগ করবেন?\n" + choices + "\n\nনম্বর লিখুন:");
    const index = Number(answer) - 1;

    if (!Number.isInteger(index) || index < 0 || index >= playlists.length) return;

    addToPlaylist(item, playlists[index]);
  }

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

    root.appendChild(makeButton("＋ Create Playlist", createPlaylist));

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

      const count = document.createElement("p");
const playlistSongs = playlist.songs.map(getSong).filter(Boolean);

count.textContent =
  playlistSongs.length + " songs • মোট সময়: " +
  formatPlaylistDuration(playlistSongs);

      const actions = document.createElement("div");
      actions.className = "nexa-playlist-actions";

      actions.appendChild(makeButton("▶ Play", () => {
        const songs = playlist.songs.map(getSong).filter(Boolean);
        if (!songs.length) {
          toast("এই Playlist-এ চালানোর মতো গান নেই");
          return;
        }
        playAudio(songs, 0);
      }));

      actions.appendChild(makeButton("＋ Add Songs", () => {
        const songs = getMusic();
        if (!songs.length) {
          toast("আগে গান স্ক্যান বা Import করুন");
          return;
        }
        const names = songs.map((s, i) => `${i + 1}. ${s.file.name}`).join("\n");
        const answer = prompt("গানের নম্বর লিখুন:\n" + names);
        const index = Number(answer) - 1;
        if (Number.isInteger(index) && songs[index]) {
          addToPlaylist(songs[index], playlist);
          renderPlaylists();
        }
      }));

      actions.appendChild(makeButton("✎ Rename", () => {
        const name = prompt("নতুন নাম লিখুন:", playlist.name);
        if (name?.trim()) {
          playlist.name = name.trim();
          savePlaylists();
          renderPlaylists();
        }
      }));

      actions.appendChild(makeButton("🗑 Delete", () => {
        if (!confirm("এই Playlist মুছে ফেলবেন?")) return;
        playlists = playlists.filter(p => p.id !== playlist.id);
        savePlaylists();
        renderPlaylists();
      }));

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
          const songs = playlist.songs.map(getSong).filter(Boolean);
          playAudio(songs, songs.indexOf(song));
        });

        const remove = makeButton("✕", () => {
          playlist.songs = playlist.songs.filter(k => k !== key);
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

  function renderFolders() {
    const root = pageRoot();
    root.innerHTML = "";

    const heading = document.createElement("h2");
    heading.className = "page-title";
    heading.textContent = "Folders";

    const subtitle = document.createElement("p");
    subtitle.className = "page-subtitle";
    subtitle.textContent = "ফোল্ডার অনুযায়ী আপনার Audio ও Video";

    root.append(heading, subtitle);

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
        const path = item.folderPath || "ফোল্ডারের তথ্য পাওয়া যায়নি";
        if (!folders.has(path)) folders.set(path, []);
        folders.get(path).push(item);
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

  /* ---------- WRAP ORIGINAL LIST RENDERER ---------- */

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
        if (typeof setNavigation === "function") setNavigation(page);
        if (typeof homeMode === "function") homeMode(false);
        renderPlaylists();
        return;
      }

      if (page === "folders") {
        currentPage = page;
        if (typeof setNavigation === "function") setNavigation(page);
        if (typeof homeMode === "function") homeMode(false);
        renderFolders();
        return;
      }

      originalRenderPage(page);
      attachLongPress();
    };
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });

})();
