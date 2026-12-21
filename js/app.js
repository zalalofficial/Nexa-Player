
"use strict";

/* =========================================
   NEXA PLAYER - PREMIUM APP CORE
   Playback Restore + Native Media Scanner
========================================= */

const $ = id => document.getElementById(id);
const audio = $("audioPlayer");
const video = $("videoPlayer");
const videoModal = $("videoModal");
const videoStage = $("videoStage");

const NativeMediaScanner =
  window.Capacitor?.registerPlugin?.("MediaScanner") || null;

let musicFiles = [];
let videoFiles = [];
let currentList = [];
let currentIndex = -1;

function safeRead(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch (_) {
    return fallback;
  }
}

let favorites = safeRead("nexaFavorites", []);
let recent = safeRead("nexaRecent", []);
let settings = safeRead("nexaSettings", {
  autoplay: true,
  accent: "green"
});

if (!Array.isArray(favorites)) favorites = [];
if (!Array.isArray(recent)) recent = [];
if (!settings || typeof settings !== "object") {
  settings = { autoplay: true, accent: "green" };
}

let currentPage = "home";
let shuffled = false;
let repeatMode = "off";
let seekDragging = false;
let playerClosing = false;
let playerScreen = null;

let isMediaScanning = false;
let nativeScanPromise = null;
let nativeScanCompleted = false;
let audioLoadToken = 0;
let videoLoadToken = 0;
let videoControlsTimer = null;
let videoSeekDragging = false;

let lastVideoTap = 0;
let lastTapSide = "";
let lastTapX = 0;
let lastTapY = 0;

let videoSpeed = 1;
let videoOrientation = false;
let videoRatioIndex = 0;

let playbackRestoreDone = false;
let playbackRestoring = false;
let playbackSaveTimer = null;
let lastPlaybackSave = 0;
let lastNativePlaybackSync = 0;
let notificationPermissionRequested = false;
let queuedNativeMediaAction = null;

const PLAYBACK_KEY = "nexaPlaybackState";
const videoSpeeds = [0.5, 1, 1.25, 1.5, 2];
const videoRatios = ["16:9", "4:3", "1:1", "Fill"];

/* =========================================
   ANIMATION SYSTEM
========================================= */

const animationCSS = document.createElement("style");

animationCSS.textContent = `
:root {
  --nexa-motion: cubic-bezier(.22,1,.36,1);
  --nexa-fast: 180ms;
  --nexa-normal: 300ms;
}

button {
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

button, .nav-item, .media-item, .mini-player {
  transition:
    transform .22s var(--nexa-motion),
    background .25s ease,
    color .25s ease,
    border-color .25s ease,
    box-shadow .25s ease,
    opacity .2s ease;
}

button:active,
.nav-item:active,
.media-item:active,
.mini-player:active {
  transform: scale(.94);
}

button:focus-visible {
  outline: 2px solid var(--green);
  outline-offset: 3px;
}

.nexa-ripple {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  background: currentColor;
  opacity: .18;
  transform: scale(0);
  animation: nexaRipple .55s ease-out forwards;
}

@keyframes nexaRipple {
  to { transform: scale(1); opacity: 0; }
}

.page-view {
  animation: pageEnter .42s var(--nexa-motion) both;
}

.page-view.page-exit {
  animation: pageExit .16s ease both;
}

@keyframes pageEnter {
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes pageExit {
  to { opacity: 0; transform: translateY(-7px); }
}

.media-item {
  animation: mediaEnter .35s var(--nexa-motion) both;
}

@keyframes mediaEnter {
  from { opacity: 0; transform: translateY(12px) scale(.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.media-item:nth-child(1) { animation-delay: .02s; }
.media-item:nth-child(2) { animation-delay: .04s; }
.media-item:nth-child(3) { animation-delay: .06s; }
.media-item:nth-child(4) { animation-delay: .08s; }
.media-item:nth-child(5) { animation-delay: .10s; }
.media-item:nth-child(6) { animation-delay: .12s; }

.media-item.is-current {
  background: #19d47b18 !important;
  border-color: #19d47b70 !important;
  box-shadow: inset 3px 0 0 var(--green);
}

.media-item.is-playing .media-details h4 {
  color: var(--green) !important;
  font-weight: 800;
}

.media-item.is-current .media-play {
  color: var(--green) !important;
  background: #19d47b20 !important;
}

.media-item.is-playing .media-cover {
  color: var(--green);
  box-shadow: 0 0 15px #19d47b30;
}

.nav-item.active {
  animation: navActivate .3s var(--nexa-motion);
}

@keyframes navActivate {
  0% { transform: scale(.9); }
  60% { transform: scale(1.09); }
  100% { transform: scale(1); }
}

#nexaToast {
  animation: toastEnter .32s var(--nexa-motion) both;
  backdrop-filter: blur(14px);
}

@keyframes toastEnter {
  from { opacity: 0; transform: translate(-50%, 22px) scale(.92); }
  to { opacity: 1; transform: translate(-50%, 0) scale(1); }
}

@keyframes toastExit {
  to { opacity: 0; transform: translate(-50%, 15px) scale(.95); }
}

.player-screen {
  touch-action: pan-y;
  animation: playerEnter .42s var(--nexa-motion) both;
}

.player-screen.closing {
  animation: playerExit .28s ease forwards;
}

@keyframes playerEnter {
  from { opacity: 0; transform: translateY(50px) scale(.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes playerExit {
  to { opacity: 0; transform: translateY(35px) scale(.97); }
}

.player-screen.is-playing .player-art {
  animation: rotateDisc 16s linear infinite, glowPulse 4s ease-in-out infinite;
}

.player-screen:not(.is-playing) .player-art {
  animation: glowPulse 4s ease-in-out infinite;
}

@keyframes rotateDisc {
  to { transform: rotate(360deg); }
}

@keyframes glowPulse {
  0%,100% { filter: drop-shadow(0 0 8px #19d47b30); }
  50% { filter: drop-shadow(0 0 25px #19d47b85); }
}

.player-controls button,
.player-extra button {
  transition: transform .22s var(--nexa-motion), color .2s, background .2s;
}

.player-controls button:active,
.player-extra button:active {
  transform: scale(.82);
}

.player-extra button.on {
  transform: scale(1.08);
  color: var(--green);
  animation: optionPulse .3s ease;
}

@keyframes optionPulse {
  50% { transform: scale(1.2); }
}

.big-play {
  animation: playButtonPulse 2.5s ease-in-out infinite;
}

@keyframes playButtonPulse {
  0%,100% { box-shadow: 0 0 0 0 #19d47b20; }
  50% { box-shadow: 0 0 0 10px #19d47b00; }
}

.player-visualizer {
  height: 23px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin: 0 auto 12px;
}

.player-visualizer i {
  display: block;
  width: 3px;
  height: 7px;
  border-radius: 5px;
  background: var(--green);
  transform-origin: center;
  opacity: .7;
}

.player-screen.is-playing .player-visualizer i {
  animation: equalizer .65s ease-in-out infinite;
}

.player-visualizer i:nth-child(2) { animation-delay: .1s; }
.player-visualizer i:nth-child(3) { animation-delay: .2s; }
.player-visualizer i:nth-child(4) { animation-delay: .3s; }
.player-visualizer i:nth-child(5) { animation-delay: .15s; }

@keyframes equalizer {
  0%,100% { transform: scaleY(.3); }
  50% { transform: scaleY(2.5); }
}

.player-screen:not(.is-playing) .player-visualizer i {
  animation: none;
  transform: scaleY(.35);
}

.queue-panel {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 15px;
  z-index: 5;
  max-height: 55%;
  overflow-y: auto;
  padding: 18px;
  border: 1px solid #ffffff20;
  border-radius: 22px;
  background: #14271d;
  box-shadow: 0 15px 50px #0009;
  animation: panelEnter .32s var(--nexa-motion) both;
}

.queue-panel.panel-exit {
  animation: panelExit .2s ease forwards;
}

@keyframes panelEnter {
  from { opacity: 0; transform: translateY(25px) scale(.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes panelExit {
  to { opacity: 0; transform: translateY(15px) scale(.97); }
}

.queue-panel h3 {
  margin-bottom: 14px;
  font-size: 16px;
}

.queue-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 8px;
  border-bottom: 1px solid #ffffff12;
  background: transparent;
  color: var(--text);
  text-align: left;
  font-size: 13px;
}

.queue-item.current { color: var(--green); }

.queue-item span {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.queue-close {
  float: right;
  padding: 5px 10px;
  border-radius: 10px;
  background: #ffffff15;
}

.seek-wrap input {
  touch-action: pan-x;
  accent-color: var(--green);
}

.seek-wrap input:active { transform: scaleY(1.25); }

.setting-row { transition: background .25s ease; }
.setting-row:active { background: #19d47b0d; }

.accent-dot {
  transition: transform .25s var(--nexa-motion), box-shadow .25s;
}

.accent-dot:active { transform: scale(.8); }

#videoStage {
  position: relative;
  touch-action: manipulation;
  overflow: hidden;
}

.video-modal {
  animation: videoModalEnter .3s ease both;
}

@keyframes videoModalEnter {
  from { opacity: 0; }
  to { opacity: 1; }
}

.video-modal.controls-hidden .video-top-bar,
.video-modal.controls-hidden .video-controls {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity .3s ease, visibility .3s ease;
}

.video-top-bar,
.video-controls {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transition: opacity .3s ease, visibility .3s ease;
}

#videoBackward,
#videoForward {
  display: none !important;
}

#videoStage video {
  max-width: 100%;
  max-height: 100%;
  transition: object-fit .25s ease;
}

#videoStage.ratio-16-9 video { object-fit: contain; }
#videoStage.ratio-4-3 video { object-fit: contain; aspect-ratio: 4/3; }
#videoStage.ratio-1-1 video { object-fit: contain; aspect-ratio: 1/1; }
#videoStage.ratio-fill video { object-fit: cover; }

#videoStage.landscape-mode {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  z-index: 9999 !important;
  background: #000;
}

#videoStage.portrait-mode { transform: none; }

.video-seek-feedback {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 105px;
  height: 105px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  z-index: 20;
  color: white;
  background: #ffffff20;
  border: 1px solid #ffffff30;
  backdrop-filter: blur(9px);
  pointer-events: none;
  animation: seekFeedback .55s var(--nexa-motion) both;
}

.video-seek-feedback.left { left: 12%; }
.video-seek-feedback.right { right: 12%; }

.video-seek-feedback strong {
  font-size: 21px;
  font-weight: 900;
}

.video-seek-feedback small {
  font-size: 11px;
  opacity: .9;
}

.video-seek-feedback .seek-arrow {
  font-size: 22px;
  line-height: 1;
}

@keyframes seekFeedback {
  0% { opacity: 0; scale: .55; }
  35% { opacity: 1; scale: 1.12; }
  65% { opacity: 1; scale: 1; }
  100% { opacity: 0; scale: .92; }
}

.video-control-buttons button {
  transition: transform .2s var(--nexa-motion), background .2s, box-shadow .2s;
}

.video-control-buttons button:active {
  transform: scale(.82);
  box-shadow: 0 0 18px #19d47b65;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

document.head.appendChild(animationCSS);

/* =========================================
   HELPERS
========================================= */

function fileName(item) {
  return item?.file?.name?.replace(/\.[^/.]+$/, "") || "Unknown";
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  return Math.floor(seconds / 60) + ":" +
    String(Math.floor(seconds % 60)).padStart(2, "0");
}

function saveData() {
  try {
    localStorage.setItem("nexaFavorites", JSON.stringify(favorites));
    localStorage.setItem("nexaRecent", JSON.stringify(recent));
    localStorage.setItem("nexaSettings", JSON.stringify(settings));
  } catch (error) {
    console.warn("Could not save app data:", error);
  }
}

// Stable identity for favorites/recent. File names alone collide
// (e.g. two different "recording.mp3" files in different folders).
function mediaKey(item) {
  if (!item) return "";
  return item.nativeUri || [
    item.file?.name || "",
    Number(item.file?.size || 0),
    Number(item.file?.lastModified || 0)
  ].join("|");
}

function isFavorite(item) {
  return !!item && (
    favorites.includes(mediaKey(item)) ||
    favorites.includes(item.file.name) // legacy entries saved by name
  );
}

// Old saves stored plain file names. Upgrade each one to a stable key when
// it matches exactly one library item; ambiguous names are left untouched.
function migrateLegacyKeys() {
  const byName = new Map();

  [...musicFiles, ...videoFiles].forEach(item => {
    const name = item.file?.name;
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(item);
  });

  const convert = list => list.map(entry => {
    const matches = byName.get(entry);
    return matches && matches.length === 1 ? mediaKey(matches[0]) : entry;
  });

  favorites = convert(favorites);
  recent = convert(recent);
  saveData();
}

function getCurrentItem() {
  return currentList[currentIndex] || null;
}

function sameMedia(a, b) {
  if (!a || !b) return false;
  if (a.nativeUri && b.nativeUri) return a.nativeUri === b.nativeUri;

  return (
    a.file?.name === b.file?.name &&
    Number(a.file?.size || 0) === Number(b.file?.size || 0) &&
    Number(a.file?.lastModified || 0) === Number(b.file?.lastModified || 0)
  );
}

/* =========================================
   PLAYBACK MEMORY
========================================= */

function savePlaybackState(force = false) {
  if (!audio || !getCurrentItem()) return;

  const now = Date.now();
  if (!force && now - lastPlaybackSave < 2200) return;

  lastPlaybackSave = now;

  const item = getCurrentItem();

  const state = {
    name: item.file?.name || "",
    size: Number(item.file?.size || 0),
    lastModified: Number(item.file?.lastModified || 0),
    nativeUri: item.nativeUri || "",
    position: Number(audio.currentTime || 0),
    wasPlaying: !audio.paused,
    savedAt: now
  };

  try {
    localStorage.setItem(PLAYBACK_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Playback state save failed:", error);
  }
}

function readPlaybackState() {
  return safeRead(PLAYBACK_KEY, null);
}

async function restorePlaybackState() {
  if (playbackRestoreDone || playbackRestoring || !musicFiles.length) {
    return;
  }

  const state = readPlaybackState();
  if (!state) {
    playbackRestoreDone = true;
    return;
  }

  const item = musicFiles.find(entry => {
    if (state.nativeUri && entry.nativeUri) {
      return state.nativeUri === entry.nativeUri;
    }

    return (
      entry.file?.name === state.name &&
      Number(entry.file?.size || 0) === Number(state.size || 0) &&
      Number(entry.file?.lastModified || 0) === Number(state.lastModified || 0)
    );
  });

  if (!item) return;

  playbackRestoring = true;

  try {
    currentList = musicFiles;
    currentIndex = musicFiles.indexOf(item);

    const url = await ensureMediaUrl(item);

    audio.pause();
    audio.src = url;
    audio.load();

    const restorePosition = () => {
      const duration = Number(audio.duration || 0);
      const position = Math.max(0, Number(state.position || 0));

      if (duration > 0) {
        audio.currentTime = Math.min(position, Math.max(0, duration - 0.5));
      } else if (position > 0) {
        try { audio.currentTime = position; } catch (_) {}
      }

      syncPlayer();
      syncMediaRows();
    };

    if (audio.readyState >= 1) {
      restorePosition();
    } else {
      audio.addEventListener("loadedmetadata", restorePosition, { once: true });
    }

    const title = $("nowPlayingTitle");
    if (title) title.textContent = item.details?.title || fileName(item);

    const artist = $("nowPlayingArtist");
    if (artist) artist.textContent = item.details?.artist || "Nexa Player";

    updateMediaSession(item, item.details || {});
    syncPlayer();
    syncMediaRows();

    playbackRestoreDone = true;

    showToast("আগের গানটি প্রস্তুত — Play চাপুন");

  } catch (error) {
    console.warn("Playback restore failed:", error);
  } finally {
    playbackRestoring = false;
  }
}

/* =========================================
   ACTIVE SONG UI
========================================= */

function syncMediaRows() {
  if (!audio) return;

  const current = getCurrentItem();

  document.querySelectorAll(".media-item").forEach(row => {
    const item = row._nexaItem;
    if (!item || row.dataset.mediaType === "video") return;

    const active = sameMedia(item, current);
    const playing = active && !audio.paused;

    row.classList.toggle("is-current", active);
    row.classList.toggle("is-playing", playing);
    row.classList.toggle("is-paused", active && audio.paused);

    const button = row.querySelector(".media-play");
    if (button) {
      button.textContent = active && playing ? "Ⅱ" : "▶";
      button.setAttribute(
        "aria-label",
        active && playing ? "Pause" : "Play"
      );
    }
  });

  document.querySelectorAll("#mediaList .media-item").forEach(row => {
    if (!row._nexaItem) return;

    const active = sameMedia(row._nexaItem, current);
    const button = row.querySelector(".media-play");

    row.classList.toggle("is-current", active);
    row.classList.toggle("is-playing", active && !audio.paused);

    if (button) button.textContent = active && !audio.paused ? "Ⅱ" : "▶";
  });
}

/* =========================================
   RIPPLE EFFECT
========================================= */

document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;

  if (button.closest("#videoStage") && button.closest("input")) return;

  const rect = button.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  if (getComputedStyle(button).position === "static") {
    button.style.position = "relative";
  }

  button.style.overflow = "hidden";

  const ripple = document.createElement("span");
  ripple.className = "nexa-ripple";

  const size = Math.max(rect.width, rect.height) * 1.8;
  const x = event.clientX ? event.clientX - rect.left : rect.width / 2;
  const y = event.clientY ? event.clientY - rect.top : rect.height / 2;

  ripple.style.width = size + "px";
  ripple.style.height = size + "px";
  ripple.style.left = x - size / 2 + "px";
  ripple.style.top = y - size / 2 + "px";

  button.appendChild(ripple);
  ripple.addEventListener("animationend", () => ripple.remove());
});

/* =========================================
   TOAST
========================================= */

function showToast(message) {
  let toast = $("nexaToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "nexaToast";
    toast.style.cssText = `
      position:fixed;
      left:50%;
      bottom:calc(155px + env(safe-area-inset-bottom));
      z-index:300;
      max-width:85%;
      padding:12px 18px;
      border:1px solid #ffffff22;
      border-radius:14px;
      background:#183526ee;
      color:#fff;
      font-size:13px;
      text-align:center;
      box-shadow:0 8px 30px #0008;
      opacity:0;
      transform:translate(-50%,15px);
      pointer-events:none;
      backdrop-filter:blur(14px);
    `;
    document.body.appendChild(toast);
  }

  clearTimeout(toast._timer);
  toast.classList.remove("toast-exit");
  toast.textContent = message;
  toast.style.opacity = "1";
  toast.style.transform = "translate(-50%,0)";

  void toast.offsetWidth;
  toast.style.animation = "toastEnter .32s cubic-bezier(.22,1,.36,1) both";

  toast._timer = setTimeout(() => {
    toast.style.animation = "toastExit .25s ease both";
    toast._timer = setTimeout(() => {
      toast.style.opacity = "0";
    }, 250);
  }, 2200);
}

/* =========================================
   MEDIA ITEM / NATIVE FILE URL
========================================= */

function makeMediaItem(data, type) {
  const name = data.name || "Unknown media";
  const size = Number(data.size || 0);
  const dateAdded = Number(data.dateAdded || 0);
  const mime = data.mimeType ||
    (type === "audio" ? "audio/*" : "video/*");

  return {
    file: {
      name,
      size,
      type: mime,
      lastModified: dateAdded * 1000
    },
    url: null,
    nativeUri: data.uri,
    folderPath: data.folderPath || "",
    native: true,
    duration: Number(data.duration || 0)
  };
}

async function ensureMediaUrl(item) {
  if (!item) throw new Error("Media item missing");
  if (item.url) return item.url;

  if (!item.nativeUri || !NativeMediaScanner) {
    throw new Error("Media file unavailable");
  }

  const result = await NativeMediaScanner.getMediaFile({
    uri: item.nativeUri
  });

  if (!result?.path) throw new Error("Media file could not be loaded");

  item.url = window.Capacitor?.convertFileSrc
    ? window.Capacitor.convertFileSrc(result.path)
    : result.path;

  return item.url;
}

/* =========================================
   MEDIA DETAILS - LAZY LOADING
========================================= */

async function loadMediaDetails(item, type) {
  if (!item) return {};
  if (item.detailsLoaded) return item.details || {};
  if (item.detailsPromise) return item.detailsPromise;

  if (!item.nativeUri || !NativeMediaScanner?.getMediaDetails) {
    item.detailsLoaded = true;
    item.details = {};
    return {};
  }

  item.detailsPromise = NativeMediaScanner.getMediaDetails({
    uri: item.nativeUri,
    type
  }).then(details => {
    item.details = details || {};

    const durationMs = Number(item.details.duration || 0);
    if (Number.isFinite(durationMs) && durationMs > 0) {
      item.duration = durationMs;
    }

    item.detailsLoaded = true;
    return item.details;
  }).catch(error => {
    console.warn("Media metadata unavailable:", error);
    item.details = {};
    item.detailsLoaded = true;
    return {};
  });

  return item.detailsPromise;
}

function setCover(element, artwork, fallback = "♫") {
  if (!element) return;

  // syncPlayer() runs several times a second; do not rebuild an unchanged cover.
  if (artwork && element.dataset.coverSrc === artwork && element.querySelector("img")) {
    return;
  }

  element.replaceChildren();

  if (artwork) {
    const image = document.createElement("img");
    image.src = artwork;
    image.alt = "Media artwork";
    image.loading = "lazy";
    element.appendChild(image);
    element.dataset.coverSrc = artwork;
    element.classList.add("has-artwork");
  } else {
    delete element.dataset.coverSrc;
    element.textContent = fallback;
    element.classList.remove("has-artwork");
  }
}

/* =========================================
   MEDIA SESSION / NOTIFICATION
========================================= */

function resumeCurrentAudio() {
  if (!audio) return;

  if (audio.src) {
    audio.play().catch(error => {
      console.warn("Audio resume failed:", error);
      showToast("গান চালু করা যাচ্ছে না");
    });
    return;
  }

  const state = readPlaybackState();

  if (state && musicFiles.length) {
    restorePlaybackState().then(() => {
      if (audio.src) audio.play().catch(() => {});
    });
  }
}

function updateMediaSession(item, details = {}) {
  if (!item) return;

  const title = details.title || fileName(item);
  const artist = details.artist || "Nexa Player";
  const artwork = details.artwork;

  try {
    if ("mediaSession" in navigator && typeof MediaMetadata !== "undefined") {
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist,
        album: details.album || "Nexa Player",
        artwork: artwork ? [
          { src: artwork, sizes: "512x512", type: "image/jpeg" }
        ] : []
      });

      navigator.mediaSession.setActionHandler("play", resumeCurrentAudio);
      navigator.mediaSession.setActionHandler("pause", () => audio.pause());
      navigator.mediaSession.setActionHandler("previoustrack", previousSong);
      navigator.mediaSession.setActionHandler("nexttrack", nextSong);

      navigator.mediaSession.setActionHandler("seekbackward", action => {
        audio.currentTime = Math.max(
          0,
          audio.currentTime - (action.seekOffset || 10)
        );
      });

      navigator.mediaSession.setActionHandler("seekforward", action => {
        audio.currentTime = Math.min(
          audio.duration || Infinity,
          audio.currentTime + (action.seekOffset || 10)
        );
      });

      navigator.mediaSession.playbackState = audio.paused
        ? "paused"
        : "playing";
    }
  } catch (error) {
    console.warn("Media Session unavailable:", error);
  }

  if (NativeMediaScanner?.startMediaSession) {
    NativeMediaScanner.startMediaSession({
      title,
      artist,
      album: details.album || "Nexa Player",
      artwork: artwork || ""
    }).catch(error =>
      console.warn("Native media notification unavailable:", error)
    );
  }
}

function updateNativePlaybackState(force = false) {
  if (!NativeMediaScanner?.updateMediaPlaybackState) return;

  const now = Date.now();
  if (!force && now - lastNativePlaybackSync < 1200) return;
  lastNativePlaybackSync = now;

  NativeMediaScanner.updateMediaPlaybackState({
    playing: !audio.paused,
    position: Math.floor((audio.currentTime || 0) * 1000),
    duration: Math.floor((audio.duration || 0) * 1000)
  }).catch(error =>
    console.warn("Native media state update failed:", error)
  );
}

function handleNativeMediaAction(event = {}) {
  const action = String(event?.action || "").toLowerCase();

  const audioActions = [
    "play", "pause", "next", "previous", "seek", "forward", "rewind"
  ];

  // A cold launch may deliver the notification intent before MediaStore
  // scanning has finished. Keep the command until the library is ready.
  if (audioActions.includes(action) && !musicFiles.length) {
    queuedNativeMediaAction = { ...event, action };
    return;
  }

  if (action === "video_pip_play_pause") {
    if (!videoModal.hidden) {
      if (video.paused) video.play().catch(() => {});
      else video.pause();
    }
    return;
  }

  if (action === "video_pip_rewind") {
    if (!videoModal.hidden && Number.isFinite(video.duration)) {
      video.currentTime = Math.max(0, video.currentTime - 10);
    }
    return;
  }

  if (action === "video_pip_forward") {
    if (!videoModal.hidden && Number.isFinite(video.duration)) {
      video.currentTime = Math.min(video.duration, video.currentTime + 10);
    }
    return;
  }

  if (action === "play") {
    resumeCurrentAudio();
  } else if (action === "pause") {
    audio.pause();
  } else if (action === "next") {
    nextSong();
  } else if (action === "previous") {
    previousSong();
  } else if (action === "seek" && Number.isFinite(Number(event.position))) {
    audio.currentTime = Math.max(
      0,
      Math.min(audio.duration || Infinity, Number(event.position) / 1000)
    );
  } else if (action === "forward") {
    audio.currentTime = Math.min(
      audio.duration || Infinity,
      audio.currentTime + 10
    );
  } else if (action === "rewind") {
    audio.currentTime = Math.max(0, audio.currentTime - 10);
  }
}

async function consumePendingNativeMediaAction() {
  if (!NativeMediaScanner?.consumePendingMediaAction) return;

  try {
    const result = await NativeMediaScanner.consumePendingMediaAction();
    if (result?.action) {
      handleNativeMediaAction(result);
    }
  } catch (error) {
    console.warn("Pending notification action unavailable:", error);
  }
}

if (NativeMediaScanner?.addListener) {
  NativeMediaScanner.addListener("mediaAction", handleNativeMediaAction);
}

window.addEventListener("nexaMediaActionIntent", () => {
  consumePendingNativeMediaAction();
});

/* =========================================
   FAVORITES
========================================= */

function toggleFavorite(item) {
  if (!item) return;

  if (isFavorite(item)) {
    const favKey = mediaKey(item);
    favorites = favorites.filter(entry =>
      entry !== favKey && entry !== item.file.name
    );
    showToast("Favorites থেকে সরানো হয়েছে");
  } else {
    favorites.push(mediaKey(item));
    showToast("Favorites-এ যোগ হয়েছে ♥");
  }

  saveData();

  if (currentPage === "favorites") renderPage("favorites");
  syncPlayer();
}

/* =========================================
   NAVIGATION
========================================= */

function pageRoot() {
  let root = $("pageView");

  if (!root) {
    root = document.createElement("main");
    root.id = "pageView";
    root.className = "page-view";

    const nav = document.querySelector(".bottom-nav");
    if (nav) nav.before(root);
    else document.body.appendChild(root);
  }

  return root;
}

function homeMode(show) {
  document.querySelectorAll(
    ".header,.search-area,.welcome,.quick-actions,.app > .section"
  ).forEach(element => {
    element.style.display = show ? "" : "none";
  });

  pageRoot().style.display = show ? "none" : "block";

  // Search results should retain access to the search input.
  if (currentPage === "search") {
    const searchArea = document.querySelector(".search-area");
    if (searchArea) searchArea.style.display = "";
  }
}

function setNavigation(page) {
  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });
}

function renderPage(page) {
  currentPage = page;
  setNavigation(page);

  if (page === "home") {
    homeMode(true);
    return;
  }

  homeMode(false);

  const root = pageRoot();
  root.classList.remove("page-exit");
  root.innerHTML = "";

  void root.offsetWidth;

  const titles = {
    music: "Music Library",
    video: "Video Library",
    folders: "Your Media",
    settings: "Settings",
    favorites: "Favorites",
    recent: "Recently Played"
  };

  const heading = document.createElement("h2");
  heading.className = "page-title";
  heading.textContent = titles[page] || "Your Media";
  root.appendChild(heading);

  const subtitle = document.createElement("p");
  subtitle.className = "page-subtitle";
  subtitle.textContent = page === "settings"
    ? "Nexa Player নিজের মতো সাজিয়ে নিন।"
    : "আপনার ফোনের মিডিয়া লাইব্রেরি";
  root.appendChild(subtitle);

  if (page === "settings") {
    renderSettings(root);
    return;
  }

  const actions = document.createElement("div");
  actions.className = "page-actions";

  if (["music", "folders"].includes(page)) {
    const button = document.createElement("button");
    button.textContent = "＋ Add Music";
    button.onclick = () => $("audioInput").click();
    actions.appendChild(button);
  }

  if (["video", "folders"].includes(page)) {
    const button = document.createElement("button");
    button.textContent = "＋ Add Video";
    button.onclick = () => $("videoInput").click();
    actions.appendChild(button);
  }

  root.appendChild(actions);

  if (page === "folders") {
    for (const [label, list, type] of [
      ["Music", musicFiles, "audio"],
      ["Videos", videoFiles, "video"]
    ]) {
      const h = document.createElement("h3");
      h.textContent = label;
      h.style.margin = "20px 0 12px";
      root.appendChild(h);

      const box = document.createElement("div");
      box.className = "media-list";
      root.appendChild(box);

      drawList(list, type, box);
    }
    return;
  }

  const box = document.createElement("div");
  box.className = "media-list";
  root.appendChild(box);

  if (page === "music") drawList(musicFiles, "audio", box);
  if (page === "video") drawList(videoFiles, "video", box);
  if (page === "favorites") {
    const favMusic = musicFiles.filter(isFavorite);
    const favVideos = videoFiles.filter(isFavorite);

    if (favMusic.length || !favVideos.length) {
      drawList(favMusic, "audio", box);
    }

    if (favVideos.length) {
      let videoBox = box;

      if (favMusic.length) {
        const h = document.createElement("h3");
        h.textContent = "Videos";
        h.style.margin = "20px 0 12px";
        root.appendChild(h);

        videoBox = document.createElement("div");
        videoBox.className = "media-list";
        root.appendChild(videoBox);
      }

      drawList(favVideos, "video", videoBox);
    }
  }

  if (page === "recent") {
    const recentFiles = recent.map(entry =>
      musicFiles.find(item =>
        mediaKey(item) === entry || item.file.name === entry
      )
    ).filter(Boolean);

    drawList(recentFiles, "audio", box);
  }
}

/* =========================================
   MEDIA LIST
========================================= */

function drawList(list, type, container) {
  container.innerHTML = "";

  if (!list.length) {
    container.innerHTML =
      '<div class="page-empty"><strong>কোনো মিডিয়া পাওয়া যায়নি</strong>ফোন থেকে ফাইল যোগ করুন অথবা Auto Scan ব্যবহার করুন।</div>';
    return;
  }

  list.forEach(item => {
    const row = document.createElement("div");
    row.className = "media-item";
    row._nexaItem = item;
    row.dataset.mediaType = type;

    const cover = document.createElement("div");
    cover.className = "media-cover";
    cover.textContent = type === "audio" ? "♫" : "▶";
    cover.dataset.mediaCover = "true";

    // Do not load metadata/artwork for every row during list rendering.
    if (item.details?.artwork) {
      setCover(cover, item.details.artwork, type === "audio" ? "♫" : "▶");
    }

    const info = document.createElement("div");
    info.className = "media-details";

    const title = document.createElement("h4");
    title.textContent = item.details?.title || fileName(item);

    const subtitle = document.createElement("p");
    subtitle.textContent = item.details?.artist ||
      ((Number(item.file.size || 0) / 1048576).toFixed(1) + " MB");

    info.append(title, subtitle);

    const favoriteButton = document.createElement("button");
    favoriteButton.className = "fav-toggle";
    favoriteButton.textContent = isFavorite(item) ? "♥" : "♡";

    favoriteButton.onclick = event => {
      event.stopPropagation();
      toggleFavorite(item);
      favoriteButton.textContent = isFavorite(item) ? "♥" : "♡";

      favoriteButton.animate(
        [
          { transform: "scale(.7)" },
          { transform: "scale(1.25)" },
          { transform: "scale(1)" }
        ],
        { duration: 320, easing: "cubic-bezier(.22,1,.36,1)" }
      );
    };

    const playButton = document.createElement("button");
    playButton.className = "media-play";

    const isCurrent = type === "audio" && sameMedia(item, getCurrentItem());
    playButton.textContent = isCurrent && !audio.paused ? "Ⅱ" : "▶";

    playButton.onclick = event => {
      event.stopPropagation();

      if (type === "audio" && sameMedia(item, getCurrentItem())) {
        if (audio.paused) resumeCurrentAudio();
        else audio.pause();
        return;
      }

      if (type === "audio") {
        playAudio(list, list.indexOf(item));
      } else {
        playVideo(item);
      }
    };

    row.append(cover, info, favoriteButton, playButton);

    // Tapping anywhere on the row starts or pauses the song.
    row.onclick = () => playButton.click();

    container.appendChild(row);
  });

  syncMediaRows();
}

/* =========================================
   SETTINGS
========================================= */

function renderSettings(root) {
  const list = document.createElement("div");
  list.className = "settings-list";

  list.innerHTML = `
    <div class="setting-row">
      <div><strong>Autoplay next song</strong><small>পরের গান স্বয়ংক্রিয়ভাবে চালু হবে</small></div>
      <input id="autoplaySetting" type="checkbox">
    </div>
    <div class="setting-row">
      <div><strong>Accent color</strong><small>অ্যাপের প্রধান রঙ নির্বাচন করুন</small></div>
      <div class="accent-options">
        <button class="accent-dot" data-c="green" style="background:#19d47b"></button>
        <button class="accent-dot" data-c="blue" style="background:#4b9cff"></button>
        <button class="accent-dot" data-c="purple" style="background:#ad82ff"></button>
      </div>
    </div>
    <div class="setting-row"><div><strong>App version</strong><small>Nexa Player • 1.0.0</small></div></div>
    <div class="setting-row"><div><strong>Media source</strong><small>Local media on your device</small></div></div>
    <div class="setting-row"><div><strong>Auto Media Scan</strong><small>Android-এর স্থানীয় Audio ও Video লাইব্রেরি</small></div></div>
  `;

  root.appendChild(list);

  $("autoplaySetting").checked = !!settings.autoplay;

  $("autoplaySetting").onchange = event => {
    settings.autoplay = event.target.checked;
    saveData();
    showToast(settings.autoplay ? "Autoplay চালু হয়েছে" : "Autoplay বন্ধ হয়েছে");
  };

  list.querySelectorAll("[data-c]").forEach(button => {
    button.onclick = () => {
      settings.accent = button.dataset.c;
      applyAccent();
      saveData();
      showToast("Theme color updated");
    };
  });

  const actions = document.createElement("div");
  actions.className = "page-actions";

  const scanButton = document.createElement("button");
  scanButton.textContent = "↻ Scan Device";
  scanButton.onclick = scanNativeMedia;

  const musicButton = document.createElement("button");
  musicButton.textContent = "＋ Import Music";
  musicButton.onclick = () => $("audioInput").click();

  const videoButton = document.createElement("button");
  videoButton.textContent = "＋ Import Video";
  videoButton.onclick = () => $("videoInput").click();

  actions.append(scanButton, musicButton, videoButton);
  root.appendChild(actions);
}

function applyAccent() {
  const colors = {
    green: "#19d47b",
    blue: "#4b9cff",
    purple: "#ad82ff"
  };

  document.documentElement.style.setProperty(
    "--green",
    colors[settings.accent] || colors.green
  );
}

/* =========================================
   COUNTS / HOME RECENT / IMPORT
========================================= */

function updateCounts() {
  if ($("musicCount")) $("musicCount").textContent = musicFiles.length + " songs";
  if ($("videoCount")) $("videoCount").textContent = videoFiles.length + " videos";

  if ($("emptyState")) {
    $("emptyState").style.display =
      musicFiles.length || videoFiles.length ? "none" : "flex";
  }

  renderHomeRecent();
}

function renderHomeRecent() {
  const box = $("mediaList");
  if (!box) return;

  box.innerHTML = "";

  const combined = [
    ...musicFiles.map(item => ({ item, type: "audio" })),
    ...videoFiles.map(item => ({ item, type: "video" }))
  ]
    .sort((a, b) =>
      Number(b.item.file?.lastModified || 0) -
      Number(a.item.file?.lastModified || 0)
    )
    .slice(0, 5);

  combined.forEach(entry => {
    const row = document.createElement("div");
    row.className = "media-item";
    row._nexaItem = entry.item;
    row.dataset.mediaType = entry.type;

    const cover = document.createElement("div");
    cover.className = "media-cover";
    cover.textContent = entry.type === "audio" ? "♫" : "▶";

    const info = document.createElement("div");
    info.className = "media-details";

    const title = document.createElement("h4");
    title.textContent = fileName(entry.item);

    const detail = document.createElement("p");
    detail.textContent = entry.type === "audio" ? "Audio" : "Video";

    info.append(title, detail);

    const button = document.createElement("button");
    button.className = "media-play";
    button.textContent = "▶";

    button.onclick = event => {
      event.stopPropagation();

      if (entry.type === "audio") {
        if (sameMedia(entry.item, getCurrentItem())) {
          if (audio.paused) resumeCurrentAudio();
          else audio.pause();
        } else {
          playAudio(musicFiles, musicFiles.indexOf(entry.item));
        }
      } else {
        playVideo(entry.item);
      }
    };

    row.append(cover, info, button);
    row.onclick = () => button.click();

    box.appendChild(row);
  });

  syncMediaRows();
}

function importMedia(files, type) {
  const target = type === "audio" ? musicFiles : videoFiles;
  let added = 0;

  files.forEach(file => {
    const exists = target.some(item =>
      item.file.name === file.name &&
      item.file.size === file.size &&
      item.file.lastModified === file.lastModified
    );

    if (!exists) {
      target.push({
        file,
        url: URL.createObjectURL(file),
        native: false
      });
      added++;
    }
  });

  updateCounts();
  renderPage(type === "audio" ? "music" : "video");

  showToast(
    added ? added + "টি ফাইল যোগ হয়েছে" : "নতুন কোনো ফাইল পাওয়া যায়নি"
  );
}

$("audioInput").onchange = event => {
  const audioExtensions = [
    "mp3", "m4a", "aac", "wav", "flac", "ogg", "oga", "opus", "amr", "mid", "wma"
  ];

  const files = Array.from(event.target.files || []).filter(file => {
    if (file.type.startsWith("audio/")) return true;
    const ext = file.name.split(".").pop().toLowerCase();
    return !file.type && audioExtensions.includes(ext);
  });

  importMedia(files, "audio");
  event.target.value = "";
};

$("videoInput").onchange = event => {
  const extensions = [
    "mp4", "mkv", "webm", "mov", "avi", "3gp", "m4v", "mpeg", "mpg", "ts"
  ];

  const files = Array.from(event.target.files || []).filter(file => {
    const ext = file.name.split(".").pop().toLowerCase();
    return file.type.startsWith("video/") || extensions.includes(ext);
  });

  if (!files.length) showToast("সমর্থিত ভিডিও ফাইল পাওয়া যায়নি");
  else importMedia(files, "video");

  event.target.value = "";
};

/* =========================================
   NATIVE ANDROID MEDIA SCANNER
========================================= */

async function scanNativeMedia() {
  if (!NativeMediaScanner) {
    showToast("Auto Scan শুধু Android APK-তে কাজ করবে");
    return false;
  }

  if (nativeScanPromise) return nativeScanPromise;

  isMediaScanning = true;
  showToast("ফোনের মিডিয়া স্ক্যান হচ্ছে...");

  nativeScanPromise = (async () => {
    try {
      // Request Audio and Video permissions sequentially to avoid
      // overlapping Android permission dialogs on first launch.
      let audioResult = { items: [] };
      let videoResult = { items: [] };
      const scanErrors = [];

      try {
        audioResult = await NativeMediaScanner.scanAudio();
      } catch (error) {
        scanErrors.push(error);
        console.warn("Audio scan failed:", error);
      }

      try {
        videoResult = await NativeMediaScanner.scanVideo();
      } catch (error) {
        scanErrors.push(error);
        console.warn("Video scan failed:", error);
      }

      // Only treat the scan as failed when both parts failed.
      if (scanErrors.length === 2) throw scanErrors[0];

      const scannedAudio = (audioResult?.items || []).map(item =>
        makeMediaItem(item, "audio")
      );

      const scannedVideo = (videoResult?.items || []).map(item =>
        makeMediaItem(item, "video")
      );

      function mergeMedia(target, scanned) {
        scanned.forEach(item => {
          const alreadyPresent = target.some(existing => {
            if (existing.nativeUri && item.nativeUri) {
              return existing.nativeUri === item.nativeUri;
            }

            if (!existing.nativeUri && !item.nativeUri) {
              return sameMedia(existing, item);
            }

            // An imported File and its scanned native counterpart should
            // appear only once in the library.
            return (
              existing.file?.name === item.file?.name &&
              Number(existing.file?.size || 0) ===
                Number(item.file?.size || 0)
            );
          });

          if (!alreadyPresent) target.push(item);
        });
      }

      mergeMedia(musicFiles, scannedAudio);
      mergeMedia(videoFiles, scannedVideo);

      nativeScanCompleted = true;

      migrateLegacyKeys();
      updateCounts();
      renderPage(currentPage === "home" ? "home" : currentPage);

      // Restore previous song after Android library is ready,
      // then process a Play/Next command launched from notification.
      await restorePlaybackState();
      await consumePendingNativeMediaAction();

      if (queuedNativeMediaAction && musicFiles.length) {
        const queuedAction = queuedNativeMediaAction;
        queuedNativeMediaAction = null;
        handleNativeMediaAction(queuedAction);
      }

      showToast(
        scanErrors.length
          ? "Partial scan: one permission was not granted (" +
            scannedAudio.length + " Audio, " + scannedVideo.length + " Video)"
          : "Scan complete: " + scannedAudio.length +
            " Audio, " + scannedVideo.length + " Video"
      );

      return true;

    } catch (error) {
      console.error("Native media scan failed:", error);
      showToast("Media scan ব্যর্থ: Permission দিন");
      return false;
    }
  })();

  try {
    return await nativeScanPromise;
  } finally {
    isMediaScanning = false;
    nativeScanPromise = null;
  }
}

/* =========================================
   HOME BUTTONS / NAVIGATION
========================================= */

async function openMediaLibrary(type) {
  if (nativeScanPromise) {
    try { await nativeScanPromise; } catch (_) {}
  } else if (!nativeScanCompleted && NativeMediaScanner) {
    await scanNativeMedia();
  }

  renderPage(type === "audio" ? "music" : "video");
}

$("addMusicBtn").onclick = () => openMediaLibrary("audio");
$("addVideoBtn").onclick = () => openMediaLibrary("video");
$("importBtn").onclick = () => $("audioInput").click();

$("libraryMusicBtn").onclick = () => openMediaLibrary("audio");
$("libraryVideoBtn").onclick = () => openMediaLibrary("video");
$("favoritesBtn").onclick = () => renderPage("favorites");
$("recentBtn").onclick = () => renderPage("recent");
$("browseBtn").onclick = () => renderPage("folders");
$("settingsBtn").onclick = () => renderPage("settings");

document.querySelectorAll(".nav-item").forEach(button => {
  button.onclick = () => renderPage(button.dataset.page);
});

/* =========================================
   AUDIO PLAYBACK
========================================= */

async function playAudio(list, index) {
  if (!list?.length || index < 0 || index >= list.length) return;

  currentList = list;
  currentIndex = index;

  const item = getCurrentItem();
  const token = ++audioLoadToken;

  try {
    // Load playable URL first. Metadata is loaded only for selected track.
    const url = await ensureMediaUrl(item);

    if (token !== audioLoadToken || getCurrentItem() !== item) return;

    audio.pause();
    audio.loop = repeatMode === "one";
    audio.src = url;
    audio.load();

    const titleElement = $("nowPlayingTitle");
    const artistElement = $("nowPlayingArtist");

    if (titleElement) titleElement.textContent = fileName(item);
    if (artistElement) artistElement.textContent = "Nexa Player";

    setCover($("miniCover"), "", "♫");

    if (playerScreen?.querySelector(".player-art")) {
      setCover(playerScreen.querySelector(".player-art"), "", "♫");
    }

    if (
      !notificationPermissionRequested &&
      NativeMediaScanner?.requestNotificationPermission
    ) {
      notificationPermissionRequested = true;
      NativeMediaScanner.requestNotificationPermission().catch(error => {
        console.warn("Notification permission request failed:", error);
      });
    }

    // Start audio without waiting for artwork/metadata.
    const playPromise = audio.play();

    syncPlayer();
    syncMediaRows();
    savePlaybackState(true);

    recent = [
      mediaKey(item),
      ...recent.filter(entry =>
        entry !== mediaKey(item) && entry !== item.file.name
      )
    ].slice(0, 50);

    saveData();

    updateMediaSession(item, {});
    updateNativePlaybackState();

    // Fetch metadata in background after playback begins.
    loadMediaDetails(item, "audio").then(details => {
      if (token !== audioLoadToken || !sameMedia(item, getCurrentItem())) return;

      if (titleElement) titleElement.textContent = details.title || fileName(item);
      if (artistElement) artistElement.textContent = details.artist || "Nexa Player";

      setCover($("miniCover"), details.artwork, "♫");

      const art = playerScreen?.querySelector(".player-art");
      if (art) setCover(art, details.artwork, "♫");

      updateMediaSession(item, details);
      syncPlayer();
    });

    await playPromise;

    syncPlayer();
    syncMediaRows();
    updateNativePlaybackState();

  } catch (error) {
    console.error("Audio playback error:", error);

    if (token === audioLoadToken) {
      if ($("playPauseBtn")) $("playPauseBtn").textContent = "▶";
      syncPlayer();
      syncMediaRows();
      showToast("গানটি চালু করা যাচ্ছে না");
    }
  }
}

// fromEnded must be exactly `true` (natural end of a track). nextSong is also
// used directly as an event handler, so any other argument means "user pressed Next".
function nextSong(fromEnded) {
  if (!currentList.length) return;

  const naturalEnd = fromEnded === true;

  // Track finished on its own and "Autoplay next song" is off: stop here.
  if (naturalEnd && !settings.autoplay) {
    audio.pause();
    audio.currentTime = 0;
    syncPlayer();
    return;
  }

  if (shuffled && currentList.length > 1) {
    let nextIndex;

    do {
      nextIndex = Math.floor(Math.random() * currentList.length);
    } while (nextIndex === currentIndex);

    playAudio(currentList, nextIndex);
    return;
  }

  const isLast = currentIndex >= currentList.length - 1;

  // End of the queue: wrap around only when Repeat All is on.
  if (naturalEnd && isLast && repeatMode !== "all") {
    audio.pause();
    audio.currentTime = 0;
    syncPlayer();
    return;
  }

  // Manual Next always moves on (and wraps), even in Repeat One.
  playAudio(currentList, isLast ? 0 : currentIndex + 1);
}

function previousSong() {
  if (!currentList.length) return;

  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }

  playAudio(
    currentList,
    (currentIndex - 1 + currentList.length) % currentList.length
  );
}

$("playPauseBtn").onclick = event => {
  event.stopPropagation();

  if (!audio.src) {
    resumeCurrentAudio();
    return;
  }

  if (audio.paused) resumeCurrentAudio();
  else audio.pause();
};

$("nextBtn").onclick = event => {
  event.stopPropagation();
  nextSong();
};

$("previousBtn").onclick = event => {
  event.stopPropagation();
  previousSong();
};

audio.addEventListener("play", () => {
  savePlaybackState(true);
  syncPlayer();
  syncMediaRows();
  updateNativePlaybackState(true);
});

audio.addEventListener("pause", () => {
  savePlaybackState(true);
  syncPlayer();
  syncMediaRows();
  updateNativePlaybackState(true);
});

audio.addEventListener("ended", () => {
  savePlaybackState(true);
  if (repeatMode !== "one") nextSong(true);
});

audio.addEventListener("timeupdate", () => {
  // Row highlight only changes on play/pause/track change, not every tick.
  syncPlayer(false);
  savePlaybackState();
  updateNativePlaybackState();
});

audio.addEventListener("loadedmetadata", () => {
  syncPlayer();
  syncMediaRows();
  updateNativePlaybackState(true);
});

/* =========================================
   FULL AUDIO PLAYER
========================================= */

function createPlayer() {
  if ($("playerScreen")) {
    playerScreen = $("playerScreen");
    return playerScreen;
  }

  const screen = document.createElement("section");
  screen.id = "playerScreen";
  screen.className = "player-screen";

  screen.innerHTML = `
    <div class="player-top">
      <button id="closePlayer" aria-label="Close">⌄</button>
      <span>NOW PLAYING</span>
      <button id="queueBtn" aria-label="Queue">☷</button>
    </div>
    <div class="player-art">♫</div>
    <div class="player-track">
      <h2 id="fullTitle">Nothing Playing</h2>
      <p>Nexa Player</p>
    </div>
    <div class="player-visualizer" aria-hidden="true">
      <i></i><i></i><i></i><i></i><i></i>
    </div>
    <div class="seek-wrap">
      <input id="seekBar" type="range" min="0" max="1000" value="0">
      <div class="time-row">
        <span id="elapsed">0:00</span>
        <span id="duration">0:00</span>
      </div>
    </div>
    <div class="player-controls">
      <button id="fullPrev" aria-label="Previous">|◀</button>
      <button id="fullPlay" class="big-play" aria-label="Play">▶</button>
      <button id="fullNext" aria-label="Next">▶|</button>
    </div>
    <div class="player-extra">
      <button id="fullFav" aria-label="Favorite">♡</button>
      <button id="shuffleBtn" aria-label="Shuffle">⤨</button>
      <button id="repeatBtn" aria-label="Repeat">↻</button>
    </div>
  `;

  document.body.appendChild(screen);
  playerScreen = screen;

  $("closePlayer").onclick = closePlayer;

  $("fullPlay").onclick = () =>
    audio.paused ? resumeCurrentAudio() : audio.pause();

  $("fullPrev").onclick = previousSong;
  $("fullNext").onclick = nextSong;

  const seekBar = $("seekBar");

  seekBar.addEventListener("input", event => {
    seekDragging = true;

    if (audio.duration) {
      $("elapsed").textContent =
        formatTime(audio.duration * Number(event.target.value) / 1000);
    }
  });

  seekBar.addEventListener("change", event => {
    if (audio.duration) {
      audio.currentTime =
        audio.duration * Number(event.target.value) / 1000;
    }

    seekDragging = false;
    syncPlayer();
    savePlaybackState(true);
  });

  $("fullFav").onclick = () => toggleFavorite(getCurrentItem());

  $("shuffleBtn").onclick = () => {
    shuffled = !shuffled;
    syncPlayer();

    showToast(shuffled ? "Shuffle চালু হয়েছে" : "Shuffle বন্ধ হয়েছে");
  };

  $("repeatBtn").onclick = () => {
    const modes = ["off", "all", "one"];

    repeatMode = modes[
      (modes.indexOf(repeatMode) + 1) % modes.length
    ];

    audio.loop = repeatMode === "one";
    syncPlayer();

    showToast({
      off: "Repeat বন্ধ",
      all: "Repeat All চালু",
      one: "Repeat One চালু"
    }[repeatMode]);
  };

  $("queueBtn").onclick = openQueue;

  return screen;
}

function openPlayer() {
  if (!audio.src) {
    showToast("প্রথমে একটি গান চালু করুন");
    return;
  }

  playerClosing = false;

  const screen = createPlayer();

  screen.classList.remove("closing");
  screen.style.display = "flex";

  syncPlayer();

  const item = getCurrentItem();

  if (item) {
    loadMediaDetails(item, "audio").then(details => {
      const art = playerScreen?.querySelector(".player-art");
      if (art) setCover(art, details.artwork, "♫");
      syncPlayer();
    });
  }
}

function closePlayer() {
  if (!playerScreen || playerClosing) return;

  playerClosing = true;
  playerScreen.classList.add("closing");

  setTimeout(() => {
    if (playerScreen) {
      playerScreen.remove();
      playerScreen = null;
    }

    playerClosing = false;
  }, 280);
}

function syncPlayer(updateRows = true) {
  const item = getCurrentItem();

  if ($("playPauseBtn")) {
    $("playPauseBtn").textContent = audio.paused ? "▶" : "Ⅱ";
  }

  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.playbackState = audio.paused
        ? "paused"
        : "playing";
    } catch (_) {}
  }

  if (!playerScreen || !playerScreen.isConnected) {
    if (updateRows) syncMediaRows();
    return;
  }

  playerScreen.classList.toggle(
    "is-playing",
    !audio.paused && !!audio.src
  );

  $("fullTitle").textContent = item
    ? (item.details?.title || fileName(item))
    : "Nothing Playing";

  const fullArtist = playerScreen.querySelector(".player-track p");
  if (fullArtist) {
    fullArtist.textContent = item?.details?.artist || "Nexa Player";
  }

  if (item?.details?.artwork) {
    setCover(
      playerScreen.querySelector(".player-art"),
      item.details.artwork,
      "♫"
    );
  }

  $("fullPlay").textContent = audio.paused ? "▶" : "Ⅱ";

  if (!seekDragging) {
    $("seekBar").value = audio.duration
      ? Math.round(audio.currentTime / audio.duration * 1000)
      : 0;

    $("elapsed").textContent = formatTime(audio.currentTime);
  }

  $("duration").textContent = formatTime(audio.duration);

  $("fullFav").textContent =
    item && isFavorite(item) ? "♥" : "♡";

  $("fullFav").classList.toggle(
    "on",
    !!item && isFavorite(item)
  );

  $("shuffleBtn").classList.toggle("on", shuffled);
  $("repeatBtn").classList.toggle("on", repeatMode !== "off");

  $("repeatBtn").textContent =
    repeatMode === "one" ? "↻¹" : "↻";

  if (updateRows) syncMediaRows();
}

$("miniPlayer").onclick = openPlayer;

/* =========================================
   QUEUE
========================================= */

function openQueue() {
  if (!playerScreen) return;

  const old = $("queuePanel");

  if (old) {
    old.classList.add("panel-exit");
    setTimeout(() => old.remove(), 200);
    return;
  }

  const panel = document.createElement("div");
  panel.id = "queuePanel";
  panel.className = "queue-panel";

  const heading = document.createElement("h3");
  heading.textContent = "Playing Queue";

  const close = document.createElement("button");
  close.className = "queue-close";
  close.textContent = "✕";

  close.onclick = () => {
    panel.classList.add("panel-exit");
    setTimeout(() => panel.remove(), 200);
  };

  heading.appendChild(close);
  panel.appendChild(heading);

  currentList.forEach((item, index) => {
    const button = document.createElement("button");
    button.className = "queue-item";

    if (index === currentIndex) button.classList.add("current");

    const number = document.createElement("b");
    number.textContent = index === currentIndex ? "♫" : index + 1;

    const title = document.createElement("span");
    title.textContent = fileName(item);

    button.append(number, title);

    button.onclick = () => {
      playAudio(currentList, index);
      panel.classList.add("panel-exit");
      setTimeout(() => panel.remove(), 200);
    };

    panel.appendChild(button);
  });

  if (!currentList.length) panel.append("Queue is empty");

  playerScreen.appendChild(panel);
}

/* =========================================
   VIDEO PLAYBACK
========================================= */

async function playVideo(item) {
  if (!item) return;

  const token = ++videoLoadToken;

  audio.pause();
  video.pause();

  try {
    const url = await ensureMediaUrl(item);

    if (token !== videoLoadToken) return;

    video.src = url;
    video.playbackRate = 1;

    videoSpeed = 1;
    videoOrientation = false;
    videoRatioIndex = 0;

    $("videoTitle").textContent = fileName(item);

    video.removeAttribute("poster");

    videoModal.hidden = false;
    videoModal.classList.remove("controls-hidden");

    videoStage.classList.remove(
      "landscape-mode",
      "portrait-mode",
      "orientation-landscape",
      "orientation-vertical",
      "ratio-4-3",
      "ratio-1-1",
      "ratio-fill"
    );

    videoStage.classList.add("ratio-16-9");

    updateVideoControls();
    showVideoControls();

    const playPromise = video.play();

    // Metadata/artwork should not delay video startup.
    loadMediaDetails(item, "video").then(details => {
      if (token !== videoLoadToken) return;

      if (details.title) $("videoTitle").textContent = details.title;
      if (details.artwork) video.poster = details.artwork;
    });

    await playPromise;
    showVideoControls();

  } catch (error) {
    console.error("Video playback error:", error);

    if (token === videoLoadToken) {
      showToast("ভিডিওটি চালু করা যাচ্ছে না");
    }
  }
}

$("closeVideoBtn").onclick = () => {
  videoLoadToken++;

  video.pause();

  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }

  try { screen.orientation?.unlock?.(); } catch (_) {}

  if (NativeMediaScanner?.setVideoOrientation) {
    NativeMediaScanner.setVideoOrientation({ orientation: "portrait" })
      .catch(error =>
        console.warn("Could not restore portrait orientation:", error)
      );
  }

  videoOrientation = false;
  video.removeAttribute("src");
  video.load();

  videoModal.hidden = true;
  videoModal.classList.remove("controls-hidden");

  clearTimeout(videoControlsTimer);
  lastVideoTap = 0;
};

videoModal.onclick = event => {
  if (event.target === videoModal) {
    $("closeVideoBtn").click();
  }
};

/* =========================================
   VIDEO CONTROL FUNCTIONS
========================================= */

function updateVideoControls() {
  if (!video) return;

  if ($("videoPlayPause")) {
    $("videoPlayPause").textContent = video.paused ? "▶" : "Ⅱ";
  }

  if ($("videoCurrentTime")) {
    $("videoCurrentTime").textContent = formatTime(video.currentTime);
  }

  if ($("videoDuration")) {
    $("videoDuration").textContent = formatTime(video.duration);
  }

  if (!videoSeekDragging && $("videoSeekBar")) {
    $("videoSeekBar").value = video.duration
      ? Math.round(video.currentTime / video.duration * 1000)
      : 0;
  }

  if ($("videoSpeedBtn")) {
    $("videoSpeedBtn").textContent = "x" + videoSpeed;
  }

  if ($("videoOrientationBtn")) {
    $("videoOrientationBtn").textContent = videoOrientation ? "↕" : "↻";
  }

  if ($("videoRatioBtn")) {
    $("videoRatioBtn").textContent = videoRatios[videoRatioIndex];
  }
}

function showVideoControls() {
  if (!videoModal || videoModal.hidden) return;

  videoModal.classList.remove("controls-hidden");
  clearTimeout(videoControlsTimer);

  // Keep controls visible while paused; hide only during playback.
  if (!video.paused) {
    videoControlsTimer = setTimeout(() => {
      videoModal.classList.add("controls-hidden");
    }, 5000);
  }
}

$("videoPlayPause").onclick = () => {
  if (video.paused) video.play().catch(() => {});
  else video.pause();

  showVideoControls();
};

$("videoSpeedBtn").onclick = () => {
  const index = videoSpeeds.indexOf(videoSpeed);

  videoSpeed = videoSpeeds[
    (index + 1) % videoSpeeds.length
  ];

  video.playbackRate = videoSpeed;

  updateVideoControls();
  showVideoControls();
};

$("videoOrientationBtn").onclick = async () => {
  videoOrientation = !videoOrientation;

  videoStage.classList.toggle("orientation-landscape", videoOrientation);
  videoStage.classList.toggle("orientation-vertical", !videoOrientation);
  videoStage.classList.toggle("landscape-mode", videoOrientation);
  videoStage.classList.toggle("portrait-mode", !videoOrientation);

  try {
    if (NativeMediaScanner?.setVideoOrientation) {
      await NativeMediaScanner.setVideoOrientation({
        orientation: videoOrientation ? "landscape" : "portrait"
      });
    } else if (videoOrientation && screen.orientation?.lock) {
      await screen.orientation.lock("landscape");
    } else if (screen.orientation?.unlock) {
      screen.orientation.unlock();
    }
  } catch (error) {
    console.log("Orientation change limited by device:", error);
    showToast("এই ডিভাইসে স্বয়ংক্রিয় ঘূর্ণন সীমাবদ্ধ");
  }

  updateVideoControls();
  showVideoControls();
};

$("videoRatioBtn").onclick = () => {
  videoRatioIndex = (videoRatioIndex + 1) % videoRatios.length;

  const classes = [
    "ratio-16-9",
    "ratio-4-3",
    "ratio-1-1",
    "ratio-fill"
  ];

  videoStage.classList.remove(...classes);
  videoStage.classList.add(classes[videoRatioIndex]);

  updateVideoControls();
  showVideoControls();
};

$("videoSeekBar").addEventListener("input", event => {
  videoSeekDragging = true;

  if (video.duration) {
    $("videoCurrentTime").textContent =
      formatTime(video.duration * Number(event.target.value) / 1000);
  }
});

$("videoSeekBar").addEventListener("change", event => {
  if (video.duration) {
    video.currentTime =
      video.duration * Number(event.target.value) / 1000;
  }

  videoSeekDragging = false;
  updateVideoControls();
  showVideoControls();
});

video.addEventListener("timeupdate", updateVideoControls);
video.addEventListener("loadedmetadata", updateVideoControls);

function syncPipActionState() {
  if (NativeMediaScanner?.updatePictureInPictureActions) {
    NativeMediaScanner.updatePictureInPictureActions({
      playing: !video.paused
    }).catch(error =>
      console.warn("PiP action update failed:", error)
    );
  }
}

video.addEventListener("play", () => {
  updateVideoControls();
  syncPipActionState();
  showVideoControls();
});

video.addEventListener("pause", () => {
  syncPipActionState();
  videoModal.classList.remove("controls-hidden");
  clearTimeout(videoControlsTimer);
  updateVideoControls();
});

video.addEventListener("ended", () => {
  videoModal.classList.remove("controls-hidden");
  clearTimeout(videoControlsTimer);
  updateVideoControls();
});

const pipButton = $("videoPipBtn");

if (pipButton) {
  pipButton.onclick = async event => {
    event?.stopPropagation?.();

    try {
      if (NativeMediaScanner?.enterPictureInPicture) {
        await NativeMediaScanner.enterPictureInPicture({
          playing: !video.paused
        });
      } else if (
        document.pictureInPictureEnabled &&
        video.requestPictureInPicture
      ) {
        await video.requestPictureInPicture();
      } else {
        throw new Error("PiP unavailable");
      }
    } catch (error) {
      console.error("PiP error:", error);
      showToast("Floating Window চালু করা যায়নি");
      showVideoControls();
    }
  };
}

$("videoFullscreenBtn").onclick = async event => {
  event?.stopPropagation?.();

  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (video.requestFullscreen) {
      await video.requestFullscreen();
    } else if (video.webkitEnterFullscreen) {
      video.webkitEnterFullscreen();
    } else if (videoModal.requestFullscreen) {
      await videoModal.requestFullscreen();
    } else {
      throw new Error("Fullscreen unavailable");
    }
  } catch (error) {
    console.error("Fullscreen error:", error);
    showToast("Fullscreen চালু করা যায়নি");
  }
};

/* =========================================
   VIDEO SEEK FEEDBACK
========================================= */

function showSeekFeedback(side, seconds) {
  const old = videoStage.querySelector(".video-seek-feedback");
  if (old) old.remove();

  const feedback = document.createElement("div");
  feedback.className = "video-seek-feedback " + side;

  const arrow = document.createElement("span");
  arrow.className = "seek-arrow";
  arrow.textContent = side === "left" ? "↶" : "↷";

  const value = document.createElement("strong");
  value.textContent = (side === "left" ? "-" : "+") + seconds + "s";

  const label = document.createElement("small");
  label.textContent = side === "left" ? "পিছনে" : "সামনে";

  feedback.append(arrow, value, label);
  videoStage.appendChild(feedback);

  feedback.addEventListener("animationend", () => {
    feedback.remove();
  }, { once: true });
}

/* =========================================
   VIDEO TOUCH GESTURES
========================================= */

videoStage.addEventListener("touchend", event => {
  if (
    event.target.closest("button") ||
    event.target.closest("input")
  ) return;

  const touch = event.changedTouches[0];
  const x = touch.clientX;
  const y = touch.clientY;

  const rect = videoStage.getBoundingClientRect();

  const side = x < rect.left + rect.width / 2
    ? "left"
    : "right";

  const now = Date.now();

  const doubleTap =
    now - lastVideoTap < 300 &&
    side === lastTapSide &&
    Math.abs(x - lastTapX) < 65 &&
    Math.abs(y - lastTapY) < 65;

  if (doubleTap) {
    clearTimeout(videoControlsTimer);

    if (side === "left") {
      video.currentTime = Math.max(0, video.currentTime - 10);
      showSeekFeedback("left", 10);
      showToast("১০ সেকেন্ড পিছনে");
    } else {
      video.currentTime = Math.min(
        video.duration || Infinity,
        video.currentTime + 10
      );
      showSeekFeedback("right", 10);
      showToast("১০ সেকেন্ড সামনে");
    }

    showVideoControls();
    lastVideoTap = 0;
    lastTapSide = "";
    return;
  }

  lastVideoTap = now;
  lastTapSide = side;
  lastTapX = x;
  lastTapY = y;

}, { passive: true });

videoStage.addEventListener("click", event => {
  if (
    event.target.closest("button") ||
    event.target.closest("input")
  ) return;

  showVideoControls();
});

/* =========================================
   SEARCH
========================================= */

let searchRequestToken = 0;

async function performMediaSearch(rawQuery) {
  const query = rawQuery.toLowerCase().trim();
  const token = ++searchRequestToken;

  if (!query) {
    renderPage("home");
    return;
  }

  currentPage = "search";
  homeMode(false);

  const searchArea = document.querySelector(".search-area");
  if (searchArea) searchArea.style.display = "";

  const root = pageRoot();

  root.style.display = "block";
  root.innerHTML = `
    <h2 class="page-title">Search Results</h2>
    <p class="page-subtitle" id="searchStatus">Searching your media...</p>
    <div class="media-list" id="searchResults"></div>
  `;

  if (nativeScanPromise) {
    try { await nativeScanPromise; } catch (_) {}
  } else if (!nativeScanCompleted && NativeMediaScanner) {
    await scanNativeMedia();
  }

  if (token !== searchRequestToken) return;

  const box = $("searchResults");
  const status = $("searchStatus");

  if (!box || !status) return;

  const matches = [
    ...musicFiles
      .filter(item => fileName(item).toLowerCase().includes(query))
      .map(item => ({ item, type: "audio" })),

    ...videoFiles
      .filter(item => fileName(item).toLowerCase().includes(query))
      .map(item => ({ item, type: "video" }))
  ];

  box.innerHTML = "";
  status.textContent = matches.length + " result(s) found";

  matches.forEach(result => {
    const button = document.createElement("button");
    button.className = "media-item";
    button.type = "button";

    const icon = result.type === "audio" ? "♫" : "▶";
    button.textContent = icon + " " + fileName(result.item);

    button.onclick = () => {
      if (result.type === "audio") {
        const index = musicFiles.indexOf(result.item);
        playAudio(musicFiles, index);
      } else {
        playVideo(result.item);
      }
    };

    box.appendChild(button);
  });

  if (!matches.length) {
    status.textContent = "No media found";
    box.innerHTML = `
      <div class="page-empty">কোনো ফলাফল পাওয়া যায়নি</div>
    `;
  }
}

const searchInput = $("searchInput");

if (searchInput) {
  searchInput.addEventListener("input", event => {
    performMediaSearch(event.target.value);
  });
}

/* =========================================
   APP BACK
========================================= */

function handleAppBack() {
  // Bottom sheets from library-features.js (song menu, playlist/song pickers).
  const sheet = document.querySelector(
    ".nexa-song-picker-backdrop.show, .nexa-menu-backdrop.show"
  );

  if (sheet) {
    sheet.click(); // their own backdrop-click handler closes them
    return;
  }

  const queue = $("queuePanel");

  if (queue) {
    queue.classList.add("panel-exit");
    setTimeout(() => queue.remove(), 200);
    return;
  }

  if (!videoModal.hidden) {
    $("closeVideoBtn").click();
    return;
  }

  if (playerScreen) {
    closePlayer();
    return;
  }

  if (currentPage !== "home") {
    renderPage("home");
    return;
  }

  if (NativeMediaScanner?.minimizeApp) {
    NativeMediaScanner.minimizeApp().catch(error =>
      console.warn("Could not minimize app:", error)
    );
  }
}

document.addEventListener("keydown", event => {
  if (event.key !== "Escape" && event.key !== "Backspace") return;
  if (event.target && /INPUT|TEXTAREA/.test(event.target.tagName)) return;
  handleAppBack();
});

window.addEventListener("nexaAndroidBack", handleAppBack);

/* =========================================
   SAVE PLAYBACK WHEN APP LEAVES
========================================= */

window.addEventListener("pagehide", () => {
  savePlaybackState(true);
});

window.addEventListener("beforeunload", () => {
  savePlaybackState(true);
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    savePlaybackState(true);
  }
});

/* =========================================
   INITIALIZE
========================================= */

applyAccent();
updateCounts();
renderPage("home");

console.log("Nexa Player Premium Animation System initialized.");

if (NativeMediaScanner) {
  scanNativeMedia();
}
