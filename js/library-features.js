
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

    /* Premium long-press action sheet */
    .nexa-menu-backdrop {
      align-items:flex-end;
      padding-top:12px;
      background:rgba(2,8,5,.58);
      backdrop-filter:blur(9px) saturate(1.15);
      -webkit-backdrop-filter:blur(9px) saturate(1.15);
    }
    .nexa-song-menu {
      width:min(100%,560px);
      max-height:min(84dvh,720px);
      overflow-y:auto;
      overscroll-behavior:contain;
      padding:11px 17px calc(20px + env(safe-area-inset-bottom));
      border:1px solid rgba(255,255,255,.12);
      border-bottom:0;
      border-radius:27px 27px 0 0;
      background:linear-gradient(155deg,#1b2a22 0%,#101713 72%);
      box-shadow:0 -20px 65px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,255,255,.08);
    }
    .nexa-menu-handle {
      width:42px;height:5px;margin:2px auto 17px;
      background:rgba(220,239,226,.35);
    }
    .nexa-menu-media-head {
      display:flex;align-items:center;gap:13px;
      padding:2px 2px 17px;margin-bottom:9px;
      border-bottom:1px solid rgba(255,255,255,.09);
    }
    .nexa-menu-media-art {
      width:58px;height:58px;flex:0 0 58px;
      display:grid;place-items:center;
      border-radius:17px;
      color:#eafff3;font-size:27px;
      background:linear-gradient(145deg,#20c77b,#105638);
      box-shadow:0 8px 22px rgba(20,205,120,.2),inset 0 1px 0 #ffffff45;
    }
    .nexa-menu-media-art.video {
      background:linear-gradient(145deg,#9b7bff,#49328d);
      box-shadow:0 8px 22px rgba(140,110,255,.2),inset 0 1px 0 #ffffff45;
    }
    .nexa-menu-media-copy {flex:1;min-width:0}
    .nexa-menu-kicker {
      display:block;margin:0 0 5px;
      color:#72e8ae;font-size:9px;font-weight:900;
      letter-spacing:1.5px;text-transform:uppercase;
    }
    .nexa-menu-heading {
      margin:0;color:#f4fff8;font-size:14px;font-weight:800;
      line-height:1.4;overflow-wrap:anywhere;
      display:-webkit-box;-webkit-box-orient:vertical;
      -webkit-line-clamp:2;overflow:hidden;
    }
    .nexa-menu-meta {
      margin-top:5px;color:#a7b8ad;font-size:10px;
    }
    .nexa-menu-option {
      min-height:49px;margin:5px 0 0;padding:8px 11px;
      gap:12px;border:1px solid rgba(255,255,255,.055);
      border-radius:14px;
      background:rgba(255,255,255,.045);
      color:#edf7f0;font-size:13px;font-weight:650;
      transition:transform .16s ease,background .16s ease,border-color .16s ease;
    }
    .nexa-menu-option-icon {
      width:33px;height:33px;flex:0 0 33px;
      display:grid;place-items:center;
      border-radius:10px;
      background:rgba(255,255,255,.075);
      color:#8cebbb;font-size:16px;
    }
    .nexa-menu-option-label {flex:1;min-width:0}
    .nexa-menu-option:active {
      transform:scale(.985);
      border-color:rgba(36,218,135,.35);
      background:rgba(25,212,123,.14);
    }
    .nexa-menu-option.danger {color:#ff9999}
    .nexa-menu-option.danger .nexa-menu-option-icon {
      color:#ff9999;background:rgba(255,90,90,.12);
    }
    html[data-theme="light"] .nexa-song-menu {
      color:#17251c;background:linear-gradient(155deg,#ffffff,#f0f7f2 80%);
      border-color:rgba(24,70,43,.12);
      box-shadow:0 -18px 55px rgba(24,48,32,.2),inset 0 1px 0 #fff;
    }
    html[data-theme="light"] .nexa-menu-handle {background:#b6c8bc}
    html[data-theme="light"] .nexa-menu-media-head {border-color:rgba(25,75,45,.12)}
    html[data-theme="light"] .nexa-menu-kicker {color:#07864e}
    html[data-theme="light"] .nexa-menu-heading {color:#17251c}
    html[data-theme="light"] .nexa-menu-meta {color:#65766b}
    html[data-theme="light"] .nexa-menu-option {
      color:#20352a;background:rgba(20,80,45,.045);
      border-color:rgba(20,80,45,.08);
    }
    html[data-theme="light"] .nexa-menu-option-icon {
      color:#087c49;background:rgba(17,160,91,.1);
    }
    html[data-theme="light"] .nexa-menu-option:active {
      background:rgba(25,180,105,.13);border-color:rgba(15,150,85,.3);
    }
    html[data-theme="light"] .nexa-menu-option.danger {color:#c83232}
    html[data-theme="light"] .nexa-menu-option.danger .nexa-menu-option-icon {
      color:#c83232;background:rgba(220,50,50,.09);
    }
    @media (min-width:600px) {
      .nexa-menu-backdrop {align-items:center;padding:20px}
      .nexa-song-menu {border-bottom:1px solid rgba(255,255,255,.12);border-radius:25px}
      html[data-theme="light"] .nexa-song-menu {border-bottom-color:rgba(24,70,43,.12)}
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


    .nexa-playlist-toolbar {
      display:flex;
      gap:8px;
      align-items:center;
      margin:12px 0;
    }
    .nexa-playlist-search {
      flex:1;
      min-width:0;
      height:40px;
      box-sizing:border-box;
      border:1px solid rgba(255,255,255,.1);
      border-radius:12px;
      padding:0 12px;
      outline:none;
      background:#18231d;
      color:#f4fff8;
      font-size:12px;
    }
    .nexa-playlist-sort {
      width:112px;
      height:40px;
      border:1px solid rgba(255,255,255,.1);
      border-radius:12px;
      padding:0 7px;
      background:#18231d;
      color:#dce9e1;
      font-size:11px;
    }
    .nexa-playlist-summary {
      display:flex;
      gap:8px;
      margin:10px 0 13px;
    }
    .nexa-playlist-stat {
      flex:1;
      padding:9px 11px;
      border:1px solid rgba(25,212,123,.12);
      border-radius:12px;
      background:linear-gradient(135deg,rgba(25,212,123,.11),rgba(255,255,255,.025));
    }
    .nexa-playlist-stat strong {
      display:block;
      color:#67e6a7;
      font-size:17px;
      line-height:1.2;
    }
    .nexa-playlist-stat small {
      display:block;
      margin-top:3px;
      color:#9aa99f;
      font-size:9px;
    }
    .nexa-playlist-create {
      width:100%;
      min-height:42px;
      border:0;
      border-radius:12px;
      background:linear-gradient(110deg,#21d783,#0ba965);
      color:#052214;
      font-size:12px;
      font-weight:850;
      box-shadow:0 7px 18px rgba(12,180,102,.16);
    }
    .nexa-playlist-card {
      overflow:hidden;
      padding:12px;
      border:1px solid rgba(255,255,255,.09);
      border-radius:17px;
      background:linear-gradient(145deg,rgba(32,66,48,.58),rgba(17,25,21,.94) 62%);
      box-shadow:0 8px 22px rgba(0,0,0,.12);
    }
    .nexa-playlist-top {
      display:flex;
      align-items:center;
      gap:11px;
      margin-bottom:10px;
    }
    .nexa-playlist-art {
      width:54px;
      height:54px;
      flex:0 0 54px;
      display:grid;
      place-items:center;
      border:1px solid rgba(255,255,255,.14);
      border-radius:14px;
      background:linear-gradient(145deg,#1fbd77,#123d2a 75%);
      color:#eafff3;
      font-size:27px;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.15);
    }
    .nexa-playlist-info { flex:1; min-width:0; }
    .nexa-playlist-info h3 {
      overflow:hidden;
      margin:0 0 4px;
      color:#f2fff7;
      font-size:14px;
      text-overflow:ellipsis;
      white-space:nowrap;
    }
    .nexa-playlist-info p {
      margin:0;
      color:#9cafa3;
      font-size:10px;
      line-height:1.45;
    }
    .nexa-playlist-more {
      width:34px;
      height:34px;
      flex:0 0 34px;
      border:1px solid rgba(255,255,255,.12);
      border-radius:11px;
      background:rgba(255,255,255,.07);
      color:#e8f5ed;
      font-size:23px;
      line-height:1;
    }
    .nexa-playlist-track .nexa-playlist-track-play {
      width:30px;
      height:30px;
      flex:0 0 30px;
      border:0;
      border-radius:50%;
      background:#19d47b;
      color:#062013;
      font-size:12px;
    }
    .nexa-playlist-track .nexa-track-more {
      width:30px;
      height:30px;
      flex:0 0 30px;
      border:1px solid rgba(255,255,255,.1);
      border-radius:9px;
      background:rgba(255,255,255,.06);
      color:#dce9e1;
      font-size:19px;
    }
    .nexa-playlist-actions {
      display:flex;
      flex-wrap:wrap;
      gap:6px;
      margin:8px 0 10px;
    }
    .nexa-playlist-actions button {
      min-height:31px;
      border:1px solid rgba(255,255,255,.09);
      border-radius:9px;
      padding:6px 9px;
      background:rgba(255,255,255,.055);
      color:#d8e9df;
      font-size:10px;
      font-weight:700;
    }
    .nexa-playlist-actions button:first-child {
      border-color:rgba(25,212,123,.18);
      background:rgba(25,212,123,.12);
      color:#68e6a7;
    }
    .nexa-playlist-tracklist {
      display:grid;
      gap:5px;
      margin-top:8px;
    }
    .nexa-playlist-track {
      display:flex;
      align-items:center;
      gap:7px;
      min-width:0;
      padding:7px;
      border:1px solid rgba(255,255,255,.045);
      border-radius:10px;
      background:rgba(0,0,0,.13);
    }
    .nexa-playlist-track-number {
      width:18px;
      flex:0 0 18px;
      color:#6f9d82;
      text-align:center;
      font-size:10px;
      font-weight:800;
    }
    .nexa-playlist-track-name {
      flex:1;
      min-width:0;
      overflow:hidden;
      color:#e5eee8;
      font-size:11px;
      text-overflow:ellipsis;
      white-space:nowrap;
    }
    .nexa-playlist-track button {
      width:27px;
      height:27px;
      flex:0 0 27px;
      border:1px solid rgba(255,255,255,.08);
      border-radius:8px;
      background:rgba(255,255,255,.05);
      color:#b9d2c3;
      font-size:11px;
    }
    .nexa-playlist-track button:disabled { opacity:.25; }
    .nexa-playlist-track .nexa-track-remove { color:#ff9696; }
    .nexa-playlist-empty {
      padding:12px 8px;
      border:1px dashed rgba(255,255,255,.12);
      border-radius:10px;
      color:#8fa096;
      text-align:center;
      font-size:10px;
    }
    .nexa-playlist-empty-page {
      margin-top:14px;
      padding:24px 15px;
      border:1px dashed rgba(25,212,123,.22);
      border-radius:16px;
      background:rgba(25,212,123,.035);
      color:#aab8af;
      text-align:center;
      font-size:12px;
      line-height:1.6;
    }
    .nexa-playlist-select-all {
      width:100%;
      margin:0 0 8px;
      padding:8px 10px;
      border:1px solid rgba(25,212,123,.18);
      border-radius:9px;
      background:rgba(25,212,123,.08);
      color:#75e8ae;
      font-size:11px;
      font-weight:700;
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
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-modal", "true");
    menu.setAttribute("aria-label", type === "video" ? "ভিডিও অপশন" : "গানের অপশন");

    const handle = document.createElement("div");
    handle.className = "nexa-menu-handle";

    const mediaHead = document.createElement("div");
    mediaHead.className = "nexa-menu-media-head";

    const art = document.createElement("div");
    art.className = "nexa-menu-media-art" + (type === "video" ? " video" : "");
    art.textContent = type === "video" ? "▶" : "♫";

    const copy = document.createElement("div");
    copy.className = "nexa-menu-media-copy";

    const kicker = document.createElement("span");
    kicker.className = "nexa-menu-kicker";
    kicker.textContent = type === "video" ? "VIDEO OPTIONS" : "AUDIO OPTIONS";

    const heading = document.createElement("h3");
    heading.className = "nexa-menu-heading";
    heading.textContent = item.file?.name || "Unknown media";

    const meta = document.createElement("div");
    meta.className = "nexa-menu-meta";
    const size = Number(item.file?.size || 0);
    meta.textContent = (type === "video" ? "ভিডিও" : "অডিও") +
      (size ? "  •  " + (size / 1048576).toFixed(1) + " MB" : "");

    copy.append(kicker, heading, meta);
    mediaHead.append(art, copy);
    menu.append(handle, mediaHead);

    const addOption = (label, action, danger = false) => {
      const button = makeButton("", () => {
        closeMenu();
        action();
      }, "nexa-menu-option" + (danger ? " danger" : ""));

      const firstSpace = label.indexOf("  ");
      const iconText = firstSpace > 0 ? label.slice(0, firstSpace).trim() : "•";
      const optionText = firstSpace > 0 ? label.slice(firstSpace + 2).trim() : label;

      const icon = document.createElement("span");
      icon.className = "nexa-menu-option-icon";
      icon.textContent = iconText;

      const text = document.createElement("span");
      text.className = "nexa-menu-option-label";
      text.textContent = optionText;

      button.append(icon, text);
      menu.appendChild(button);
    };

    addOption("▶  " + (type === "video" ? "ভিডিওটি চালাও" : "গানটি চালাও"), () => {
      if (type === "audio") {
        playAudio(getMusic(), getMusic().indexOf(item));
      } else {
        playVideo(item);
      }
    });

    if (type === "audio") {
      addOption("＋  Playlist-এ যোগ করো", () => openPlaylistPicker(item));
    }

    addOption(
      isFavorite(item) ? "♥  Favorites থেকে বাদ দাও" : "♡  Favorites-এ যোগ করো",
      () => {
        const wasFavorite = isFavorite(item);
        toggleFavorite(item);
        toast(wasFavorite ? "Favorites থেকে বাদ হয়েছে" : "Favorites-এ যোগ হয়েছে");
        if (typeof renderPage === "function") renderPage(currentPage);
      }
    );

    addOption("↗  শেয়ার করো", () => shareMedia(item, type));

    addOption("ℹ  মিডিয়ার তথ্য দেখো", async () => {
      let details = {};
      try { details = await loadMediaDetails(item, type); } catch (_) {}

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

    const onKeyDown = event => {
      if (event.key === "Escape" && activeMenu === backdrop) {
        closeMenu();
        document.removeEventListener("keydown", onKeyDown);
      }
    };
    document.addEventListener("keydown", onKeyDown);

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
      songs: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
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
    playlist.updatedAt = Date.now();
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
        songs: [songKey(item)],
        createdAt: Date.now(),
        updatedAt: Date.now()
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

    const selectVisible = makeButton("সব দৃশ্যমান গান নির্বাচন করুন", () => {
      const query = search.value.trim().toLocaleLowerCase();
      const visibleSongs = songs.filter(song => {
        const name = song.file?.name || "Unknown media";
        return (!query || name.toLocaleLowerCase().includes(query)) &&
          !playlist.songs.includes(songKey(song));
      });
      const allSelected = visibleSongs.length &&
        visibleSongs.every(song => selected.has(songKey(song)));
      visibleSongs.forEach(song => {
        const key = songKey(song);
        if (allSelected) selected.delete(key);
        else selected.add(key);
      });
      renderSongRows();
    }, "nexa-playlist-select-all");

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

      if (added) playlist.updatedAt = Date.now();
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
    panel.append(handle, heading, count, search, selectVisible, list, actions);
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

  function renamePlaylist(playlist) {
    const name = prompt("Playlist-এর নতুন নাম লিখুন:", playlist.name);
    if (!name || !name.trim()) return;
    const clean = name.trim();
    if (playlists.some(item =>
      item.id !== playlist.id &&
      item.name.toLocaleLowerCase() === clean.toLocaleLowerCase()
    )) {
      toast("এই নামে অন্য Playlist আছে");
      return;
    }
    playlist.name = clean;
    savePlaylists();
    renderPlaylists();
    toast("Playlist-এর নাম পরিবর্তন হয়েছে");
  }

  function getPlaylistSongs(playlist) {
    return (playlist.songs || []).map(getSong).filter(Boolean);
  }

  function playPlaylist(playlist, shuffle = false) {
    let songs = getPlaylistSongs(playlist);
    if (!songs.length) {
      toast("এই Playlist-এ চালানোর মতো গান নেই");
      return;
    }
    if (shuffle) {
      songs = songs.slice();
      for (let i = songs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [songs[i], songs[j]] = [songs[j], songs[i]];
      }
    }
    playAudio(songs, 0);
  }

  function openOptionsMenu(title, options) {
    closeMenu();
    const backdrop = document.createElement("div");
    backdrop.className = "nexa-menu-backdrop";
    const menu = document.createElement("div");
    menu.className = "nexa-song-menu";
    const handle = document.createElement("div");
    handle.className = "nexa-menu-handle";
    const heading = document.createElement("h3");
    heading.className = "nexa-menu-heading";
    heading.textContent = title;
    menu.append(handle, heading);
    options.forEach(option => {
      const button = makeButton(option.label, () => {
        closeMenu();
        option.action();
      }, "nexa-menu-option" + (option.danger ? " danger" : ""));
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

  function renderPlaylists() {
    const root = pageRoot();
    root.innerHTML = "";

    const heading = document.createElement("h2");
    heading.className = "page-title";
    heading.textContent = "♫ Playlists";

    const subtitle = document.createElement("p");
    subtitle.className = "page-subtitle";
    subtitle.textContent = "নিজের পছন্দের গান সাজান, সংরক্ষণ করুন ও একসঙ্গে শুনুন";

    const totalSongs = playlists.reduce((total, playlist) =>
      total + getPlaylistSongs(playlist).length, 0
    );

    const summary = document.createElement("div");
    summary.className = "nexa-playlist-summary";
    [
      [playlists.length, "মোট Playlist"],
      [totalSongs, "সংরক্ষিত গান"]
    ].forEach(([value, label]) => {
      const stat = document.createElement("div");
      stat.className = "nexa-playlist-stat";
      const number = document.createElement("strong");
      number.textContent = value;
      const caption = document.createElement("small");
      caption.textContent = label;
      stat.append(number, caption);
      summary.appendChild(stat);
    });

    const create = makeButton("＋  নতুন Playlist তৈরি করুন", createPlaylist, "nexa-playlist-create");

    const toolbar = document.createElement("div");
    toolbar.className = "nexa-playlist-toolbar";

    const search = document.createElement("input");
    search.type = "search";
    search.className = "nexa-playlist-search";
    search.placeholder = "Playlist খুঁজুন...";
    search.setAttribute("aria-label", "Playlist খুঁজুন");

    const sort = document.createElement("select");
    sort.className = "nexa-playlist-sort";
    [
      ["recent", "সর্বশেষ"],
      ["name", "নাম অনুযায়ী"],
      ["songs", "গানের সংখ্যা"]
    ].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      sort.appendChild(option);
    });

    const cards = document.createElement("div");
    cards.className = "nexa-playlist-list";

    function renderCards() {
      cards.innerHTML = "";
      const query = search.value.trim().toLocaleLowerCase();
      let visible = playlists.filter(playlist =>
        String(playlist.name || "").toLocaleLowerCase().includes(query)
      );

      if (sort.value === "name") {
        visible.sort((a, b) => a.name.localeCompare(b.name));
      } else if (sort.value === "songs") {
        visible.sort((a, b) => getPlaylistSongs(b).length - getPlaylistSongs(a).length);
      } else {
        visible.sort((a, b) => Number(b.updatedAt || b.createdAt || b.id) -
          Number(a.updatedAt || a.createdAt || a.id));
      }

      if (!visible.length) {
        const empty = document.createElement("div");
        empty.className = "nexa-playlist-empty-page";
        empty.textContent = playlists.length
          ? "এই নামে কোনো Playlist পাওয়া যায়নি"
          : "এখনো কোনো Playlist নেই। নতুন Playlist তৈরি করে আপনার পছন্দের গান যোগ করুন।";
        cards.appendChild(empty);
        return;
      }

      visible.forEach(playlist => {
        if (!Array.isArray(playlist.songs)) playlist.songs = [];
        const playlistSongs = getPlaylistSongs(playlist);
        const card = document.createElement("section");
        card.className = "nexa-playlist-card";

        const top = document.createElement("div");
        top.className = "nexa-playlist-top";

        const art = document.createElement("div");
        art.className = "nexa-playlist-art";
        art.textContent = playlist.cover || "♫";

        const info = document.createElement("div");
        info.className = "nexa-playlist-info";

        const title = document.createElement("h3");
        title.textContent = playlist.name || "My Playlist";

        const meta = document.createElement("p");
        meta.textContent = playlistSongs.length + "টি গান • " +
          formatPlaylistDuration(playlistSongs);

        info.append(title, meta);

        const more = makeButton("⋮", () => openOptionsMenu(playlist.name || "Playlist", [
          { label: "▶  Play All", action: () => playPlaylist(playlist) },
          { label: "⤨  Shuffle Play", action: () => playPlaylist(playlist, true) },
          { label: "＋  গান যোগ", action: () => openSongPicker(playlist) },
          { label: "✎  Rename", action: () => renamePlaylist(playlist) },
          { label: "↕  Sort A–Z", action: () => {
            const sorted = playlistSongs.slice().sort((a, b) =>
              (a.file?.name || "").localeCompare(b.file?.name || "")
            );
            playlist.songs = sorted.map(songKey);
            playlist.updatedAt = Date.now();
            savePlaylists();
            renderPlaylists();
            toast("গানগুলো নাম অনুযায়ী সাজানো হয়েছে");
          }},
          { label: "⌫  Clear Playlist", action: () => {
            if (!playlist.songs.length) { toast("Playlist আগে থেকেই খালি"); return; }
            if (!confirm("এই Playlist-এর সব গান সরিয়ে ফেলবেন?")) return;
            playlist.songs = [];
            playlist.updatedAt = Date.now();
            savePlaylists();
            renderPlaylists();
            toast("Playlist খালি করা হয়েছে");
          }},
          { label: "🗑  Delete Playlist", danger: true, action: () => {
            if (!confirm('"' + playlist.name + '" Playlist মুছে ফেলবেন?')) return;
            playlists = playlists.filter(item => item.id !== playlist.id);
            savePlaylists();
            renderPlaylists();
            toast("Playlist মুছে ফেলা হয়েছে");
          }}
        ]), "nexa-playlist-more");
        more.setAttribute("aria-label", "Playlist options");
        more.title = "আরও অপশন";
        top.append(art, info, more);

        const tracklist = document.createElement("div");
        tracklist.className = "nexa-playlist-tracklist";

        if (!playlist.songs.length) {
          const empty = document.createElement("div");
          empty.className = "nexa-playlist-empty";
          empty.textContent = "এই Playlist-এ এখনো গান যোগ করা হয়নি";
          tracklist.appendChild(empty);
        } else {
          playlist.songs.forEach((key, index) => {
            const song = getSong(key);
            if (!song) return;

            const row = document.createElement("div");
            row.className = "nexa-playlist-track";

            const number = document.createElement("span");
            number.className = "nexa-playlist-track-number";
            number.textContent = String(index + 1).padStart(2, "0");

            const name = document.createElement("span");
            name.className = "nexa-playlist-track-name";
            name.textContent = song.file?.name || "Unknown song";
            name.title = name.textContent;

            const playTrack = makeButton("▶", () => {
              const songs = getPlaylistSongs(playlist);
              const target = songs.findIndex(item => songKey(item) === key);
              if (target >= 0) playAudio(songs, target);
            });

            playTrack.className = "nexa-playlist-track-play";
            const trackMore = makeButton("⋮", () => openOptionsMenu(song.file?.name || "গান", [
              { label: "↑  উপরে নিন", action: () => {
                if (index <= 0) return;
                [playlist.songs[index - 1], playlist.songs[index]] =
                  [playlist.songs[index], playlist.songs[index - 1]];
                playlist.updatedAt = Date.now();
                savePlaylists();
                renderPlaylists();
              }},
              { label: "↓  নিচে নিন", action: () => {
                if (index >= playlist.songs.length - 1) return;
                [playlist.songs[index + 1], playlist.songs[index]] =
                  [playlist.songs[index], playlist.songs[index + 1]];
                playlist.updatedAt = Date.now();
                savePlaylists();
                renderPlaylists();
              }},
              { label: "✕  Playlist থেকে সরান", danger: true, action: () => {
                playlist.songs = playlist.songs.filter((item, i) => i !== index);
                playlist.updatedAt = Date.now();
                savePlaylists();
                renderPlaylists();
                toast("গানটি Playlist থেকে সরানো হয়েছে");
              }}
            ]));
            trackMore.className = "nexa-track-more";
            trackMore.setAttribute("aria-label", "গানের অপশন");
            row.append(number, name, playTrack, trackMore);
            tracklist.appendChild(row);
          });
        }

        card.append(top, tracklist);
        cards.appendChild(card);
      });
    }

    search.addEventListener("input", renderCards);
    sort.addEventListener("change", renderCards);
    toolbar.append(search, sort);
    root.append(heading, subtitle, summary, create, toolbar, cards);
    renderCards();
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

  const openFolders = new Set();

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
        // A card for each folder; tap it to show or hide the files.
        const key = group.type + ":" + folderName;
        const folderTitle = document.createElement("button");
        folderTitle.type = "button";
        folderTitle.className = "nexa-folder-card";
        const name = document.createElement("strong");
        name.textContent = folderName;
        const count = document.createElement("small");
        count.textContent = items.length + (group.type === "video" ? "টি ভিডিও" : "টি গান");
        folderTitle.append(name, count);
        root.appendChild(folderTitle);

        const box = document.createElement("div");
        box.className = "media-list";
        box.dataset.nexaType = group.type;
        const show = open => {
          box.hidden = !open;
          folderTitle.setAttribute("aria-expanded", String(open));
        };
        show(openFolders.has(key));
        folderTitle.onclick = () => {
          const open = box.hidden;
          if (open) openFolders.add(key); else openFolders.delete(key);
          show(open);
        };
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
