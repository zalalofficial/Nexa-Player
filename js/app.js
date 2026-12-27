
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
window.NexaNativeMediaScanner = NativeMediaScanner;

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

let appTheme = localStorage.getItem("nexaAppTheme") === "light" ? "light" : "dark";
function applyAppTheme() {
  document.documentElement.dataset.theme = appTheme;
}
applyAppTheme();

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
let playerCloseTimer = null;
let playerScreen = null;

let isMediaScanning = false;
let nativeScanPromise = null;
let nativeScanCompleted = false;
let audioLoadToken = 0;
let videoLoadToken = 0;
let currentVideoIndex = -1;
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

/* Mini player visibility: show only when an audio track is loaded,
   and keep it out of the way while the video player is open. */
let miniWasAppVisible = document.visibilityState !== "hidden";
function syncMiniPlayerVisibility() {
  const mini = $("miniPlayer");
  if (!mini) return;
  const hasLoadedAudio = !!(audio && audio.src && getCurrentItem());
  const videoMode = !!(videoModal && !videoModal.hidden);
  const appVisible = document.visibilityState !== "hidden";
  miniWasAppVisible = appVisible;
  const visible = hasLoadedAudio && !videoMode && appVisible && mini.dataset.dismissed !== "true";
  mini.classList.toggle("is-visible", visible);
  mini.setAttribute("aria-hidden", String(!visible));
}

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

function favoriteKey(item) {
  if (!item?.file?.name) return "";
  const type = videoFiles.includes(item) ? "video" : "audio";
  return type + "::" + item.file.name;
}

function isFavorite(item) {
  if (!item?.file?.name) return false;
  const key = favoriteKey(item);
  return favorites.includes(key) ||
    (videoFiles.includes(item) === false && favorites.includes(item.file.name));
}

function getCurrentItem() {
  return currentList[currentIndex] || null;
}

window.NexaRingtoneBridge = {
  getCurrentItem: () => getCurrentItem(),
  getNativePlugin: () => NativeMediaScanner,
  getAudioElement: () => audio
};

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

  let state = readPlaybackState();
  let nativeSnapshot = null;
  if (NativeMediaScanner?.getNativePlaybackSnapshot) {
    try {
      nativeSnapshot = await NativeMediaScanner.getNativePlaybackSnapshot();
    } catch (error) {
      console.warn("Native playback snapshot unavailable:", error);
    }
  }
  if (nativeSnapshot?.uri && nativeSnapshot?.playing) {
    state = {
      ...(state || {}),
      nativeUri: nativeSnapshot.uri,
      position: Math.max(0, Number(nativeSnapshot.position || 0)) / 1000,
      wasPlaying: true
    };
  }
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
    syncMiniPlayerVisibility();
    if (item.nativeUri && NativeMediaScanner?.setNativePlaybackSource) {
      NativeMediaScanner.setNativePlaybackSource({
        uri: item.nativeUri,
        title: fileName(item),
        artist: item.details?.artist || "Nexa Player",
        album: item.details?.album || "Nexa Player"
      }).catch(error => console.warn("Native audio preparation failed:", error));
    }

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
      if (state.wasPlaying) {
        audio.play().catch(error => console.warn("Native-to-WebView playback handoff failed:", error));
      }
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

  element.replaceChildren();

  if (artwork) {
    const image = document.createElement("img");
    image.src = artwork;
    image.alt = "Media artwork";
    image.loading = "lazy";
    element.appendChild(image);
    element.classList.add("has-artwork");
  } else {
    element.textContent = fallback;
    element.classList.remove("has-artwork");
  }
}

/* Load metadata only when a media row approaches the viewport. */
const mediaMetadataObserver = typeof IntersectionObserver !== "undefined"
  ? new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const row = entry.target;
        mediaMetadataObserver.unobserve(row);
        loadRowMetadata(row);
      });
    }, { rootMargin: "180px 0px", threshold: 0.01 })
  : null;

function loadRowMetadata(row) {
  if (!row || row.dataset.metadataLoading === "1") return;
  const item = row._nexaItem;
  const type = row.dataset.mediaType || "audio";
  if (!item?.nativeUri) return;
  row.dataset.metadataLoading = "1";

  loadMediaDetails(item, type).then(details => {
    if (!row.isConnected) return;
    const title = row.querySelector(".media-details h4");
    const subtitle = row.querySelector(".media-details p");
    const cover = row.querySelector("[data-media-cover]");
    if (title) title.textContent = details.title || fileName(item);

    const parts = [];
    if (details.artist) parts.push(details.artist);
    if (details.album) parts.push(details.album);
    if (details.genre) parts.push(details.genre);
    if (details.year) parts.push(String(details.year));
    if (!parts.length) parts.push((Number(item.file.size || 0) / 1048576).toFixed(1) + " MB");
    if (subtitle) subtitle.textContent = parts.join(" • ");
    if (cover && details.artwork) {
      setCover(cover, details.artwork, type === "audio" ? "♫" : "▶");
    }
  });
}

function observeMediaMetadata(row) {
  if (!row) return;
  if (mediaMetadataObserver) mediaMetadataObserver.observe(row);
  else loadRowMetadata(row);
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
  if (audioActions.includes(action) && !musicFiles.length && !currentList.length) {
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

  const key = favoriteKey(item);
  const legacyAudioKey = videoFiles.includes(item) ? "" : item.file.name;
  if (isFavorite(item)) {
    favorites = favorites.filter(name => name !== key && (!legacyAudioKey || name !== legacyAudioKey));
    showToast("Favorites থেকে সরানো হয়েছে");
  } else {
    favorites.push(key);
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
    const favoriteAudio = musicFiles.filter(isFavorite);
    const favoriteVideo = videoFiles.filter(isFavorite);
    if (favoriteAudio.length) {
      const audioHeading = document.createElement("h3");
      audioHeading.className = "page-section-title";
      audioHeading.textContent = "♫ Favorite Audio";
      box.appendChild(audioHeading);
      const audioList = document.createElement("div");
      audioList.className = "media-list";
      box.appendChild(audioList);
      drawList(favoriteAudio, "audio", audioList);
    }
    if (favoriteVideo.length) {
      const videoHeading = document.createElement("h3");
      videoHeading.className = "page-section-title";
      videoHeading.textContent = "▶ Favorite Videos";
      box.appendChild(videoHeading);
      const videoList = document.createElement("div");
      videoList.className = "media-list";
      box.appendChild(videoList);
      drawList(favoriteVideo, "video", videoList);
    }
    if (!favoriteAudio.length && !favoriteVideo.length) {
      drawList([], "audio", box);
    }
  }

  if (page === "recent") {
    const recentFiles = recent.map(name =>
      musicFiles.find(item => item.file.name === name)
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
    favoriteButton.classList.toggle("on", isFavorite(item));
    favoriteButton.setAttribute("aria-label", "Favorite");

    favoriteButton.onclick = event => {
      event.stopPropagation();
      toggleFavorite(item);
      favoriteButton.textContent = isFavorite(item) ? "♥" : "♡";
      favoriteButton.classList.toggle("on", isFavorite(item));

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
    observeMediaMetadata(row);

    // Tapping anywhere on the row starts or pauses the song.
    row.onclick = () => playButton.click();

    container.appendChild(row);
  });

  syncMediaRows();
}

/* =========================================
   SETTINGS
========================================= */


async function setupAppUpdateCard() {
  const card = $("appUpdateCard");
  const status = $("appUpdateStatus");
  const installedLabel = $("appInstalledVersion");
  const action = $("appUpdateAction");
  if (!card || card.dataset.bound === "1") return;
  card.dataset.bound = "1";

  let latestApkUrl = "";
  let updateAvailable = false;
  let checking = false;

  const setState = (message, buttonText, disabled = false) => {
    if (status) status.textContent = message;
    if (action) action.textContent = buttonText;
    card.disabled = disabled;
    card.classList.toggle("is-current", !updateAvailable && !checking);
    card.classList.toggle("has-update", updateAvailable);
  };

  let latestVersion = "";
  let ready = false;
  let poll = null;
  const bar = document.createElement("span");
  bar.className = "nexa-update-bar";
  bar.hidden = true;
  bar.innerHTML = "<b></b>";
  card.appendChild(bar);

  // Show the download inside the app and offer Install when it finishes.
  const showDownload = state => {
    const running = state.status === "downloading";
    ready = state.status === "done";
    bar.hidden = !running;
    bar.firstChild.style.width = (state.progress || 0) + "%";
    if (running) setState("ডাউনলোড হচ্ছে… " + (state.progress || 0) + "%", "Downloading", true);
    else if (ready) setState("ডাউনলোড সম্পন্ন হয়েছে", "Install", false);
    else if (state.status === "failed") setState("ডাউনলোড ব্যর্থ হয়েছে", "Download", false);
    clearTimeout(poll);
    if (running && card.isConnected) poll = setTimeout(async () => {
      try { showDownload(await NativeMediaScanner.getUpdateStatus()); }
      catch (error) { console.warn(error); }
    }, 700);
  };

  const checkUpdate = async () => {
    if (checking) return;
    checking = true;
    setState("সর্বশেষ ভার্সন খোঁজা হচ্ছে...", "Checking", true);
    try {
      const native = NativeMediaScanner;
      let installed = "";
      let abi = "";
      if (native?.getAppVersion) {
        const info = await native.getAppVersion();
        installed = String(info?.versionName || "");
        abi = String(info?.abi || "");
      }
      if (!installed) throw new Error("Installed version unavailable");
      if (installedLabel) installedLabel.textContent = "Installed: " + installed;

      const response = await fetch("https://api.github.com/repos/zalalofficial/Nexa-Player/releases/latest", {
        headers: { "Accept": "application/vnd.github+json" },
        cache: "no-store"
      });
      if (!response.ok) throw new Error(response.status === 404 ? "No release published yet" : "Update check failed");
      const release = await response.json();
      // Releases carry one APK per processor type; take the one for this phone.
      const apks = (release.assets || []).filter(item =>
        /\.apk$/i.test(item.name) && item.browser_download_url
      );
      const named = part => apks.find(item => item.name.includes(part));
      const asset = (abi && named(abi)) || named("universal") ||
        apks.find(item => item.name === "app-debug.apk") || named("arm64-v8a") || apks[0];
      if (!asset) throw new Error("APK asset not found in latest release");

      const latest = String(release.tag_name || release.name || "").replace(/^v/i, "").trim();
      if (!latest) throw new Error("Latest version is unavailable");

      const compare = (a, b) => {
        const aa = a.split(".").map(x => parseInt(x, 10) || 0);
        const bb = b.split(".").map(x => parseInt(x, 10) || 0);
        for (let i = 0; i < Math.max(aa.length, bb.length); i++) {
          if ((aa[i] || 0) !== (bb[i] || 0)) return (aa[i] || 0) - (bb[i] || 0);
        }
        return 0;
      };

      latestApkUrl = asset.browser_download_url;
      updateAvailable = compare(latest, installed) > 0;
      if (updateAvailable) {
        setState("নতুন ভার্সন " + latest + " পাওয়া গেছে", "Download", false);
        if (installedLabel) installedLabel.textContent = "Installed: " + installed + "  •  Latest: " + latest;
        latestVersion = latest;
        const state = await native.getUpdateStatus?.();
        if (state && state.version === latest && state.status !== "none") showDownload(state);
      } else {
        setState("আপনার অ্যাপ সর্বশেষ ভার্সনে আছে", "Up to date", true);
        if (installedLabel) installedLabel.textContent = "Installed: " + installed;
      }
    } catch (error) {
      console.warn("Nexa update check failed:", error);
      updateAvailable = false;
      setState(error.message === "No release published yet"
        ? "এখনো কোনো Latest Release প্রকাশ করা হয়নি"
        : "আপডেট যাচাই করা যায়নি • আবার চেষ্টা করুন", "Retry", false);
    } finally {
      checking = false;
      if (!updateAvailable && action?.textContent === "Checking") setState("আপডেট যাচাই করা যায়নি", "Retry", false);
    }
  };

  card.addEventListener("click", async () => {
    if (ready) {
      try { await NativeMediaScanner.installUpdate(); }
      catch (error) { if (status) status.textContent = error?.message || "ইন্সটল করা যায়নি"; }
      return;
    }
    if (updateAvailable && latestApkUrl) {
      try {
        const native = NativeMediaScanner;
        if (native?.downloadAppUpdate) {
          const result = await native.downloadAppUpdate({ url: latestApkUrl, version: latestVersion });
          if (result?.downloadId) {
            showDownload({ status: "downloading", progress: 0 });
            return;
          }
        }
        window.location.href = latestApkUrl;
      } catch (error) {
        console.warn("APK download could not start:", error);
        setState("ডাউনলোড শুরু হয়নি • আবার চেষ্টা করুন", "Retry", false);
        updateAvailable = true;
      }
      return;
    }
    await checkUpdate();
  });

  await checkUpdate();
}

function renderSettings(root) {
  const list = document.createElement("div");
  list.className = "settings-list nexa-settings-list";

  const musicTotal = musicFiles.length;
  const videoTotal = videoFiles.length;

  list.innerHTML = `
    <section class="nexa-settings-section">
      <div class="nexa-settings-section-title"><span>◉</span><div><strong>Playback</strong><small>প্লেব্যাকের পছন্দ</small></div></div>
      <div class="setting-row nexa-setting-row">
        <div><strong>Autoplay next song</strong><small>বর্তমান গান শেষ হলে পরের গান চালু হবে</small></div>
        <input id="autoplaySetting" type="checkbox" aria-label="Autoplay next song">
      </div>
      <button class="setting-row nexa-setting-row nexa-setting-button sleep-timer-placeholder" type="button" id="sleepTimerInfo">
        <div><strong>Sleep Timer</strong><small>নির্দিষ্ট সময় পর অডিও ও ভিডিও বন্ধ করুন</small></div><span class="nexa-setting-chevron">›</span>
      </button>
    </section>

    <section class="nexa-settings-section">
      <div class="nexa-settings-section-title"><span>◐</span><div><strong>Appearance</strong><small>অ্যাপের রঙ ও লুক</small></div></div>
      <div class="setting-row nexa-setting-row">
        <div><strong>Dark / Light Mode</strong><small>অ্যাপের জন্য পছন্দের থিম বেছে নিন</small></div>
        <label class="nexa-theme-switch" for="appThemeSetting"><input id="appThemeSetting" type="checkbox" aria-label="Light theme"><span></span></label>
      </div>
      <div class="setting-row nexa-setting-row">
        <div><strong>Accent color</strong><small>আপনার পছন্দের প্রধান রঙ নির্বাচন করুন</small></div>
        <div class="accent-options">
          <button class="accent-dot" data-c="green" aria-label="Green accent" title="Green" style="background:#19d47b"></button>
          <button class="accent-dot" data-c="blue" aria-label="Blue accent" title="Blue" style="background:#4b9cff"></button>
          <button class="accent-dot" data-c="purple" aria-label="Purple accent" title="Purple" style="background:#ad82ff"></button>
        </div>
      </div>
      <div class="nexa-settings-note"><span>♫</span><div><strong>Audio Player Themes</strong><small>অডিও প্লেয়ার খুলে Theme বাটন থেকে ১৪টি ডিজাইনের যেকোনোটি বেছে নিন।</small></div></div>
    </section>

    <section class="nexa-settings-section">
      <div class="nexa-settings-section-title"><span>▤</span><div><strong>Library & Storage</strong><small>আপনার মিডিয়া লাইব্রেরি পরিচালনা</small></div></div>
      <div class="nexa-settings-stats">
        <div><strong id="settingsMusicCount">${musicTotal}</strong><small>Audio files</small></div>
        <div><strong id="settingsVideoCount">${videoTotal}</strong><small>Video files</small></div>
      </div>
      <div class="nexa-setting-info"><strong>Local media only</strong><small>আপনার গান ও ভিডিও ফোনের স্থানীয় লাইব্রেরি থেকে ব্যবহার করা হয়।</small></div>
      <button class="setting-row nexa-setting-row nexa-setting-button" type="button" id="clearRecentSetting">
        <div><strong>Clear recently played</strong><small>শুধু Recently Played তালিকা মুছে যাবে</small></div><span class="nexa-setting-chevron">›</span>
      </button>
    </section>

    <section class="nexa-settings-section">
      <div class="nexa-settings-section-title"><span>⚙</span><div><strong>App</strong><small>অ্যাপের তথ্য ও পছন্দ</small></div></div>
      <button class="nexa-update-card" type="button" id="appUpdateCard">
        <span class="nexa-update-icon">↻</span>
        <span class="nexa-update-copy"><strong>App Update</strong><small id="appUpdateStatus">সর্বশেষ ভার্সন খোঁজা হচ্ছে...</small><small id="appInstalledVersion">Installed: যাচাই হচ্ছে</small></span>
        <span class="nexa-update-action" id="appUpdateAction">Checking</span>
      </button>
      <div class="setting-row nexa-setting-row"><div><strong>Nexa Player</strong><small>Audio • Video • Your Media</small></div><span class="nexa-version-pill">APP</span></div>
      <button class="setting-row nexa-setting-row nexa-setting-button" type="button" id="resetSettings">
        <div><strong>Reset app preferences</strong><small>Autoplay, accent color ও theme ডিফল্টে ফিরবে</small></div><span class="nexa-setting-chevron">›</span>
      </button>
    </section>
  `;

  root.appendChild(list);

  setupAppUpdateCard();

  const actions = document.createElement("div");
  actions.className = "page-actions nexa-settings-actions";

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

  const developer = document.createElement("section");
  developer.className = "nexa-developer-card";
  developer.innerHTML = `
    <div class="nexa-dev-avatar"><img src="assets/zalal-khan-rony.jpg" alt="Zalal Khan Rony"></div>
    <div class="nexa-dev-copy">
      <span class="nexa-dev-kicker">DESIGNED & DEVELOPED BY</span>
      <strong>Zalal Khan Rony</strong>
      <small>Independent Developer • Nexa Player</small>
      <a class="nexa-dev-facebook" href="https://www.facebook.com/its.jkrrony" target="_blank" rel="noopener noreferrer" aria-label="Facebook profile of Zalal Khan Rony">f&nbsp; Facebook Profile ↗</a>
    </div>
    <span class="nexa-dev-spark" aria-hidden="true">✦</span>
  `;
  root.appendChild(developer);

  $("autoplaySetting").checked = !!settings.autoplay;
  $("autoplaySetting").onchange = event => {
    settings.autoplay = event.target.checked;
    saveData();
    showToast(settings.autoplay ? "Autoplay চালু হয়েছে" : "Autoplay বন্ধ হয়েছে");
  };

  const themeToggle = $("appThemeSetting");
  if (themeToggle) {
    themeToggle.checked = appTheme === "light";
    themeToggle.onchange = () => {
      appTheme = themeToggle.checked ? "light" : "dark";
      localStorage.setItem("nexaAppTheme", appTheme);
      applyAppTheme();
      showToast(appTheme === "light" ? "Light Mode চালু হয়েছে" : "Dark Mode চালু হয়েছে");
    };
  }

  list.querySelectorAll("[data-c]").forEach(button => {
    button.classList.toggle("selected", button.dataset.c === (settings.accent || "green"));
    button.onclick = () => {
      settings.accent = button.dataset.c;
      applyAccent();
      saveData();
      list.querySelectorAll("[data-c]").forEach(item => item.classList.toggle("selected", item === button));
      showToast("Accent color updated");
    };
  });

  const sleepInfo = $("sleepTimerInfo");
  if (sleepInfo) sleepInfo.addEventListener("click", () => {
    const timerButton = document.querySelector(".sleep-timer-open");
    if (timerButton) timerButton.click();
    else showToast("Sleep Timer লোড হচ্ছে, একটু পরে চেষ্টা করুন");
  });

  $("clearRecentSetting").onclick = () => {
    if (!window.confirm("Recently Played তালিকা মুছে ফেলবেন?")) return;
    recent = [];
    saveData();
    showToast("Recently Played তালিকা পরিষ্কার হয়েছে");
    if (currentPage === "recent") renderPage("recent");
  };

  $("resetSettings").onclick = () => {
    if (!window.confirm("Autoplay ও Accent color ডিফল্টে ফিরিয়ে আনবেন?")) return;
    settings = { ...settings, autoplay: true, accent: "green" };
    appTheme = "dark";
    localStorage.setItem("nexaAppTheme", appTheme);
    applyAppTheme();
    applyAccent();
    saveData();
    showToast("App preferences reset হয়েছে");
    renderPage("settings");
  };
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
  ].slice(-5).reverse();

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
  const files = Array.from(event.target.files || [])
    .filter(file => file.type.startsWith("audio/"));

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
      const audioResult = await NativeMediaScanner.scanAudio();
      const videoResult = await NativeMediaScanner.scanVideo();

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
        "Scan complete: " + scannedAudio.length +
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

function syncNativePlaybackQueue() {
  if (!NativeMediaScanner?.setNativePlaybackQueue || !Array.isArray(currentList)) return;
  const tracks = [];
  let selectedIndex = -1;
  currentList.forEach((entry, index) => {
    if (!entry?.nativeUri) return;
    if (index === currentIndex) selectedIndex = tracks.length;
    tracks.push({
      uri: entry.nativeUri,
      title: entry.details?.title || fileName(entry),
      artist: entry.details?.artist || "Nexa Player",
      album: entry.details?.album || "Nexa Player"
    });
  });
  if (!tracks.length || selectedIndex < 0) return;
  NativeMediaScanner.setNativePlaybackQueue({
    queue: JSON.stringify(tracks),
    index: selectedIndex
  }).catch(error => console.warn("Native playback queue update failed:", error));
}

async function playAudio(list, index) {
  if (!list?.length || index < 0 || index >= list.length) return;

  window.NexaCrossfade?.cancel?.();
  currentList = list;
  currentIndex = index;

  syncNativePlaybackQueue();

  const item = getCurrentItem();
  if (item?.nativeUri && NativeMediaScanner?.setNativePlaybackSource) {
    NativeMediaScanner.setNativePlaybackSource({
      uri: item.nativeUri,
      title: item.details?.title || fileName(item),
      artist: item.details?.artist || "Nexa Player",
      album: item.details?.album || "Nexa Player"
    }).catch(error => console.warn("Native playback source update failed:", error));
  }
  const token = ++audioLoadToken;

  try {
    // Load playable URL first. Metadata is loaded only for selected track.
    const url = await ensureMediaUrl(item);

    if (token !== audioLoadToken || getCurrentItem() !== item) return;

    audio.pause();
    audio.loop = repeatMode === "one";
    audio.src = url;
    audio.load();
    syncMiniPlayerVisibility();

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
      item.file.name,
      ...recent.filter(name => name !== item.file.name)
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


/* Crossfade / gapless bridge for the dual audio deck. */
window.NexaPlaybackBridge = {
  getCurrentItem() { return getCurrentItem(); },
  removeCurrentFromQueue() {
    if (!currentList.length || currentIndex < 0) return null;
    const nextList = currentList.slice();
    nextList.splice(currentIndex, 1);
    const nextIndex = Math.min(currentIndex, nextList.length - 1);
    if (!nextList.length) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      currentList = [];
      currentIndex = -1;
      syncPlayer();
      syncMiniPlayerVisibility();
      savePlaybackState(true);
      return { remaining: 0 };
    }
    playAudio(nextList, nextIndex);
    return { remaining: nextList.length };
  },
  updateCurrentMetadata(data) {
    const item = getCurrentItem();
    if (!item) return false;
    item.details = { ...(item.details || {}), title: String(data.title || "").trim(), artist: String(data.artist || "").trim(), album: String(data.album || "").trim() };
    const title = $("nowPlayingTitle"), artist = $("nowPlayingArtist");
    if (title) title.textContent = item.details.title || fileName(item);
    if (artist) artist.textContent = item.details.artist || "Nexa Player";
    const fullTitle = $("fullTitle");
    if (fullTitle) fullTitle.textContent = item.details.title || fileName(item);
    updateMediaSession(item, item.details);
    syncPlayer();
    return true;
  },
  getNextTrack() {
    if (repeatMode === "one") return null;
    if (!currentList.length || (currentIndex === currentList.length - 1 && !settings.autoplay && repeatMode !== "all")) return null;
    let index;
    if (shuffled && currentList.length > 1) {
      do { index = Math.floor(Math.random() * currentList.length); } while (index === currentIndex);
    } else {
      index = (currentIndex + 1) % currentList.length;
    }
    return { item: currentList[index], index, list: currentList };
  },
  async prepare(item) { return ensureMediaUrl(item); },
  fallbackNext() { nextSong(); },
  activate(item, index, list) {
    currentList = list;
    currentIndex = index;
    syncNativePlaybackQueue();
    if (item?.nativeUri && NativeMediaScanner?.setNativePlaybackSource) {
      NativeMediaScanner.setNativePlaybackSource({
        uri: item.nativeUri,
        title: item.details?.title || fileName(item),
        artist: item.details?.artist || "Nexa Player",
        album: item.details?.album || "Nexa Player"
      }).catch(error => console.warn("Native playback source update failed:", error));
    }
    const title = $("nowPlayingTitle");
    const artist = $("nowPlayingArtist");
    if (title) title.textContent = item.details?.title || fileName(item);
    if (artist) artist.textContent = item.details?.artist || "Nexa Player";
    recent = [item.file.name, ...recent.filter(name => name !== item.file.name)].slice(0, 50);
    saveData();
    savePlaybackState(true);
    updateMediaSession(item, item.details || {});
    syncPlayer();
    syncMediaRows();
    updateNativePlaybackState(true);
    loadMediaDetails(item, "audio").then(details => {
      if (!sameMedia(item, getCurrentItem())) return;
      if (title) title.textContent = details.title || fileName(item);
      if (artist) artist.textContent = details.artist || "Nexa Player";
      setCover($("miniCover"), details.artwork, "♫");
      const art = playerScreen?.querySelector(".player-art");
      if (art) setCover(art, details.artwork, "♫");
      updateMediaSession(item, details);
      syncPlayer();
    });
  }
};

function nextSong() {
  if (!currentList.length) return;

  if (repeatMode === "one") {
    audio.currentTime = 0;
    audio.play().catch(() => {});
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

  if (currentIndex === currentList.length - 1 && !settings.autoplay) {
    audio.pause();
    audio.currentTime = 0;
    syncPlayer();
    return;
  }

  playAudio(currentList, (currentIndex + 1) % currentList.length);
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
  syncMiniPlayerVisibility();
});

audio.addEventListener("pause", () => {
  savePlaybackState(true);
  syncPlayer();
  syncMediaRows();
  updateNativePlaybackState(true);
  syncMiniPlayerVisibility();
});

audio.addEventListener("ended", () => {
  savePlaybackState(true);
  syncMiniPlayerVisibility();
  if (window.NexaCrossfade?.handleEnded?.()) return;
  if (repeatMode !== "one") nextSong();
});

audio.addEventListener("timeupdate", () => {
  // Update the player clock only; scanning every library row on each
  // playback tick can stall WebView on large media libraries.
  syncPlayer(false);
  savePlaybackState();
  updateNativePlaybackState();
});

audio.addEventListener("loadedmetadata", () => {
  syncPlayer();
  syncMediaRows();
  updateNativePlaybackState(true);
  syncMiniPlayerVisibility();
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
    <div class="player-top player-reference-top">
      <button id="closePlayer" aria-label="Close">⌄</button>
      <span></span>
      <div class="player-toolbar-actions"></div>
    </div>
    <div class="player-deck">
      <div class="player-art">♫</div>
    </div>
    <div class="player-track">
      <h2 id="fullTitle">Nothing Playing</h2>
      <div class="player-meta">
        <p>Nexa Player</p>
        <button id="fullFav" aria-label="Favorite" title="Favorite">☆</button>
      </div>
    </div>
    <div class="player-lyrics">
      <span id="lyricsText">No lyrics</span>
      <button id="lyricsBtn" type="button">Add</button>
    </div>
    <div class="seek-wrap">
      <input id="seekBar" type="range" min="0" max="1000" value="0">
      <div class="time-row">
        <span id="elapsed">0:00</span>
        <span id="duration">0:00</span>
      </div>
    </div>
    <div class="player-controls player-reference-controls">
      <button id="repeatBtn" aria-label="Repeat" title="Repeat"></button>
      <button id="fullPrev" aria-label="Previous" title="Previous"></button>
      <button id="fullPlay" class="big-play" aria-label="Play or pause" title="Play or pause">▶</button>
      <button id="fullNext" aria-label="Next" title="Next"></button>
      <button id="queueBtn" aria-label="Queue" title="Playing queue"></button>
    </div>
    <div class="player-extra">
      <button id="shuffleBtn" aria-label="Shuffle" title="Shuffle">⤨<small>Shuffle</small></button>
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
    event.target.style.setProperty("--p", event.target.value / 10 + "%");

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
  $("lyricsBtn").onclick = editLyrics;

  return screen;
}

/* Lyrics: saved on this phone, one entry per song. */
const LYRICS_KEY = "nexaLyrics";

function readLyrics() {
  try { return JSON.parse(localStorage.getItem(LYRICS_KEY)) || {}; }
  catch (_) { return {}; }
}

function syncLyrics(item, force = false) {
  const box = $("lyricsText");
  if (!box) return;
  const key = item ? favoriteKey(item) : "";
  if (!force && box.dataset.key === key) return;
  box.dataset.key = key;
  const text = key ? readLyrics()[key] : "";
  box.textContent = text || "No lyrics";
  box.scrollTop = 0;
  $("lyricsBtn").textContent = text ? "Edit" : "Add";
}

function editLyrics() {
  const item = getCurrentItem();
  if (!item || !playerScreen || $("lyricsEditor")) return;
  const key = favoriteKey(item);
  const panel = document.createElement("div");
  panel.id = "lyricsEditor";
  panel.innerHTML = '<textarea aria-label="Lyrics" placeholder="এখানে লিরিক্স লিখুন বা পেস্ট করুন"></textarea>' +
    '<div><button type="button" data-cancel>বাতিল</button><button type="button" data-save>সেভ করুন</button></div>';
  const area = panel.querySelector("textarea");
  area.value = readLyrics()[key] || "";
  panel.querySelector("[data-cancel]").onclick = () => panel.remove();
  panel.querySelector("[data-save]").onclick = () => {
    const all = readLyrics();
    if (area.value.trim()) all[key] = area.value.trim();
    else delete all[key];
    try { localStorage.setItem(LYRICS_KEY, JSON.stringify(all)); }
    catch (_) { showToast("লিরিক্স সেভ করা যায়নি"); return; }
    panel.remove();
    syncLyrics(getCurrentItem(), true);
  };
  playerScreen.appendChild(panel);
}

function openPlayer() {
  if (!audio.src) {
    showToast("প্রথমে একটি গান চালু করুন");
    return;
  }

  // Cancel a pending close if the mini-player is tapped again during
  // the closing animation. Reuse the existing screen instead of creating
  // competing player instances.
  if (playerCloseTimer) {
    clearTimeout(playerCloseTimer);
    playerCloseTimer = null;
  }
  playerClosing = false;

  const screen = createPlayer();

  screen.classList.remove("closing");
  screen.style.display = "flex";

  // Opening the full-screen UI does not change track-row state.
  syncPlayer(false);

  const item = getCurrentItem();

  if (item) {
    // loadMediaDetails may return either a Promise or an already-cached
    // plain object. Normalize both paths so opening the player never throws.
    Promise.resolve(loadMediaDetails(item, "audio"))
      .then(details => {
        if (!playerScreen || !playerScreen.isConnected) return;
        const art = playerScreen.querySelector(".player-art");
        if (art) setCover(art, details?.artwork, "♫");
        syncPlayer();
      })
      .catch(error => {
        console.warn("Player artwork metadata unavailable:", error);
      });
  }
}

function closePlayer() {
  if (!playerScreen || playerClosing) return;

  playerClosing = true;
  playerScreen.classList.add("closing");

  const closingScreen = playerScreen;
  playerCloseTimer = setTimeout(() => {
    if (playerScreen === closingScreen && playerClosing) {
      closingScreen?.remove();
      playerScreen = null;
    }
    playerCloseTimer = null;
    playerClosing = false;
  }, 280);
}

function syncPlayer(updateRows = true) {
  const item = getCurrentItem();

  if ($("playPauseBtn")) {
    $("playPauseBtn").textContent = audio.paused ? "▶" : "Ⅱ";
    $("miniPlayer").classList.toggle("playing", !audio.paused && !!audio.src);
    $("miniPlayer").style.setProperty("--p", (audio.duration ? audio.currentTime / audio.duration * 100 : 0) + "%");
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
    $("seekBar").style.setProperty("--p", $("seekBar").value / 10 + "%");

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

  $("repeatBtn").classList.toggle("one", repeatMode === "one");
  syncLyrics(item);

  if (updateRows) syncMediaRows();
}

$("miniPlayer").onclick = openPlayer;

// Swipe down hides only the mini-player. Audio keeps playing.
function restoreMiniPlayer() {
  $("miniPlayer").dataset.dismissed = "false";
  syncMiniPlayerVisibility();
}

(() => {
  const mini = $("miniPlayer");
  if (!mini) return;
  let start = null, dy = 0, moved = false;
  const begin = p => { start = { x: p.clientX, y: p.clientY }; dy = 0; moved = false; };
  const move = (p, event) => {
    if (!start) return;
    dy = p.clientY - start.y;
    if (!moved && dy > 8 && dy > Math.abs(p.clientX - start.x)) moved = true;
    if (!moved) return;
    if (event.cancelable) event.preventDefault();
    mini.classList.add("dragging");
    mini.style.translate = `0 ${Math.max(0, dy)}px`;
  };
  const end = () => {
    if (!start) return;
    start = null;
    mini.classList.remove("dragging");
    mini.style.translate = "";
    if (moved && dy > 30) {
      mini.dataset.dismissed = "true";
      syncMiniPlayerVisibility();
    }
    setTimeout(() => { moved = false; }, 350);
  };
  mini.addEventListener("touchstart", e => begin(e.touches[0]), { passive: true });
  mini.addEventListener("touchmove", e => move(e.touches[0], e), { passive: false });
  mini.addEventListener("touchend", end);
  mini.addEventListener("touchcancel", end);
  mini.addEventListener("mousedown", begin);
  window.addEventListener("mousemove", e => move(e, e));
  window.addEventListener("mouseup", end);
  mini.addEventListener("click", event => {
    if (moved) event.stopImmediatePropagation();
  }, true);
})();

// Tapping any song or resuming playback brings the mini-player back.
document.addEventListener("click", event => {
  const row = event.target.closest?.(".media-item, .queue-item");
  if (row && row.dataset.mediaType !== "video" && !event.target.closest(".fav-toggle")) restoreMiniPlayer();
}, true);
audio.addEventListener("play", () => {
  if (audio.currentTime > 0.5) restoreMiniPlayer();
});
document.addEventListener("visibilitychange", syncMiniPlayerVisibility);
window.addEventListener("pageshow", syncMiniPlayerVisibility);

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

  const foundIndex = videoFiles.findIndex(entry => sameMedia(entry, item));
  if (foundIndex >= 0) currentVideoIndex = foundIndex;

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
    syncMiniPlayerVisibility();
    videoLocked = false;
    videoModal.classList.remove("controls-hidden", "video-locked");

    videoStage.classList.remove(
      "ratio-4-3",
      "ratio-1-1",
      "ratio-fill"
    );
    videoStage.classList.add("ratio-16-9");
    videoOrientation = false;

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

function playVideoAt(index) {
  if (!videoFiles.length) return;
  const safeIndex = (index + videoFiles.length) % videoFiles.length;
  currentVideoIndex = safeIndex;
  playVideo(videoFiles[safeIndex]);
}

function nextVideo() {
  if (currentVideoIndex < 0 || !videoFiles.length) return;
  playVideoAt(currentVideoIndex + 1);
}

function previousVideo() {
  if (currentVideoIndex < 0 || !videoFiles.length) return;
  // Restart the current video if it has already played for more than 3 seconds.
  if (video.currentTime > 3) {
    video.currentTime = 0;
    updateVideoControls();
    showVideoControls();
    return;
  }
  playVideoAt(currentVideoIndex - 1);
}

$("closeVideoBtn").onclick = () => {
  videoLoadToken++;

  video.pause();

  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }

  try { screen.orientation?.unlock?.(); } catch (_) {}

  if (NativeMediaScanner?.setVideoImmersive) NativeMediaScanner.setVideoImmersive({ enabled: false }).catch(() => {});
  if (NativeMediaScanner?.setVideoBrightness) NativeMediaScanner.setVideoBrightness({ level: -1 }).catch(() => {});
  if (NativeMediaScanner?.setVideoOrientation) {
    NativeMediaScanner.setVideoOrientation({ orientation: "portrait" })
      .catch(error =>
        console.warn("Could not restore portrait orientation:", error)
      );
  }

  videoOrientation = false;
  videoStage.classList.remove("orientation-landscape", "orientation-vertical", "landscape-mode", "portrait-mode");
  video.removeAttribute("src");
  video.load();

  videoModal.hidden = true;
  videoModal.classList.remove("controls-hidden");
  syncMiniPlayerVisibility();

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
let videoLocked=false,videoGesture=null,videoGestureLastUpdate=0,videoGestureMoved=false,videoIgnoreClickUntil=0;
function updateVideoControls(){
 if(!video)return;
 $("videoPlayPause").classList.toggle("playing",!video.paused);
 if($("videoCurrentTime"))$("videoCurrentTime").textContent=formatTime(video.currentTime);
 if($("videoDuration"))$("videoDuration").textContent=formatTime(video.duration);
 if(!videoSeekDragging&&$("videoSeekBar"))$("videoSeekBar").value=video.duration?Math.round(video.currentTime/video.duration*1000):0;
 if($("videoSpeedBtn"))$("videoSpeedBtn").textContent="x"+videoSpeed;
 $("videoOrientationBtn").textContent=videoOrientation?"Portrait":"Rotate";
 if($("videoRatioBtn"))$("videoRatioBtn").textContent=videoRatios[videoRatioIndex];
 $("videoLockBtn").classList.toggle("on",videoLocked);
 $("videoSeekBar").style.setProperty("--p",$("videoSeekBar").value/10+"%");
}
function hideVideoControls(){if(!videoModal||videoModal.hidden||videoLocked)return;videoModal.classList.add("controls-hidden");clearTimeout(videoControlsTimer);}
function showVideoControls(){if(!videoModal||videoModal.hidden||videoLocked)return;videoModal.classList.remove("controls-hidden");clearTimeout(videoControlsTimer);if(!video.paused)videoControlsTimer=setTimeout(hideVideoControls,5000);}
let videoPeekTimer=null;
function peekVideoLock(){videoModal.classList.add("lock-peek");clearTimeout(videoPeekTimer);videoPeekTimer=setTimeout(()=>videoModal.classList.remove("lock-peek"),2500);}
["waiting","seeking"].forEach(n=>video.addEventListener(n,()=>videoModal.classList.add("buffering")));
["playing","seeked","canplay","pause","emptied","error"].forEach(n=>video.addEventListener(n,()=>videoModal.classList.remove("buffering")));
function toggleVideoControls(){if(videoLocked)return;if(videoModal.classList.contains("controls-hidden"))showVideoControls();else hideVideoControls();}
function setVideoLocked(v){videoLocked=!!v;videoModal.classList.toggle("video-locked",videoLocked);if(videoLocked)peekVideoLock();clearTimeout(videoControlsTimer);if(!videoLocked)showVideoControls();updateVideoControls();showToast(videoLocked?"ভিডিও কন্ট্রোল লক করা হয়েছে":"ভিডিও কন্ট্রোল আনলক হয়েছে");}
async function setVideoImmersive(v){if(NativeMediaScanner?.setVideoImmersive)await NativeMediaScanner.setVideoImmersive({enabled:!!v});}
async function changeVideoOrientation(v){if(NativeMediaScanner?.setVideoOrientation)await NativeMediaScanner.setVideoOrientation({orientation:v?"landscape":"portrait"});else if(v&&screen.orientation?.lock)await screen.orientation.lock("landscape");else if(!v&&screen.orientation?.unlock)screen.orientation.unlock();await setVideoImmersive(v);videoOrientation=!!v;updateVideoControls();}
$("videoPrevBtn").onclick=()=>{if(!videoLocked)previousVideo();};
$("videoNextBtn").onclick=()=>{if(!videoLocked)nextVideo();};
$("videoBackward").onclick=()=>{if(videoLocked)return;video.currentTime=Math.max(0,(video.currentTime||0)-10);updateVideoControls();showSeekFeedback("left",10);showVideoControls();};
$("videoForward").onclick=()=>{if(videoLocked)return;video.currentTime=Math.min(video.duration||Infinity,(video.currentTime||0)+10);updateVideoControls();showSeekFeedback("right",10);showVideoControls();};
$("videoPlayPause").onclick=()=>{if(videoLocked)return;if(video.paused)video.play().catch(()=>{});else video.pause();showVideoControls();};
$("videoSpeedBtn").onclick=()=>{if(videoLocked)return;let i=videoSpeeds.indexOf(videoSpeed);videoSpeed=videoSpeeds[(i+1)%videoSpeeds.length];video.playbackRate=videoSpeed;updateVideoControls();showVideoControls();};
$("videoOrientationBtn").onclick=async()=>{if(videoLocked)return;try{await changeVideoOrientation(!videoOrientation);showVideoControls();}catch(e){console.warn(e);showToast("Landscape চালু করা যায়নি");}};
$("videoRatioBtn").onclick=()=>{if(videoLocked)return;videoRatioIndex=(videoRatioIndex+1)%videoRatios.length;const c=["ratio-16-9","ratio-4-3","ratio-1-1","ratio-fill"];videoStage.classList.remove(...c);videoStage.classList.add(c[videoRatioIndex]);updateVideoControls();showVideoControls();};
$("videoLockBtn").onclick=e=>{e.stopPropagation();setVideoLocked(!videoLocked);};
$("videoSeekBar").addEventListener("input",e=>{if(videoLocked)return;videoSeekDragging=true;e.target.style.setProperty("--p",e.target.value/10+"%");clearTimeout(videoControlsTimer);if(video.duration)$("videoCurrentTime").textContent=formatTime(video.duration*Number(e.target.value)/1000);});
$("videoSeekBar").addEventListener("change",e=>{if(videoLocked)return;if(video.duration)video.currentTime=video.duration*Number(e.target.value)/1000;videoSeekDragging=false;updateVideoControls();showVideoControls();});
video.addEventListener("timeupdate",updateVideoControls);video.addEventListener("loadedmetadata",updateVideoControls);
function syncPipActionState(){if(NativeMediaScanner?.updatePictureInPictureActions)NativeMediaScanner.updatePictureInPictureActions({playing:!video.paused}).catch(e=>console.warn(e));}
video.addEventListener("play",()=>{syncMiniPlayerVisibility();updateVideoControls();syncPipActionState();showVideoControls();});
video.addEventListener("pause",()=>{syncMiniPlayerVisibility();syncPipActionState();clearTimeout(videoControlsTimer);if(!videoLocked)videoModal.classList.remove("controls-hidden");updateVideoControls();});
video.addEventListener("ended",()=>{clearTimeout(videoControlsTimer);if(!videoLocked)videoModal.classList.remove("controls-hidden");updateVideoControls();if(currentVideoIndex>=0&&currentVideoIndex<videoFiles.length-1)nextVideo();});
const pipButton=$("videoPipBtn");
if(pipButton)pipButton.onclick=async e=>{e?.stopPropagation?.();if(videoLocked)return;try{if(NativeMediaScanner?.enterPictureInPicture)await NativeMediaScanner.enterPictureInPicture({playing:!video.paused});else if(document.pictureInPictureEnabled&&video.requestPictureInPicture)await video.requestPictureInPicture();else throw Error("PiP unavailable");}catch(err){console.error(err);showToast("Floating Window চালু করা যায়নি");showVideoControls();}};
$("videoFullscreenBtn").onclick=async e=>{e?.stopPropagation?.();if(videoLocked)return;try{await changeVideoOrientation(!videoOrientation);showVideoControls();}catch(err){console.error(err);showToast("Fullscreen চালু করা যায়নি");}};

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
function updateGestureFeedback(k,v){let p=$("videoGestureFeedback");if(!p){p=document.createElement("div");p.id="videoGestureFeedback";p.className="video-gesture-feedback";videoStage.appendChild(p);}p.textContent=(k==="seek"?"Seek":k==="brightness"?"Brightness":"Volume")+" "+(k==="seek"?Math.round(v)+"s":Math.round(v*100)+"%");p.classList.add("visible");}
function applyVideoGesture(){
 if(!videoGesture||!videoGestureMoved)return;const g=videoGesture,r=videoStage.getBoundingClientRect(),dx=g.lastX-g.startX,dy=g.lastY-g.startY;
 if(g.kind==="seek"){const d=Number(video.duration||0),delta=d>0?dx/Math.max(1,r.width)*Math.min(d,180):dx/8;video.currentTime=Math.max(0,Math.min(d||Infinity,g.startTime+delta));updateVideoControls();updateGestureFeedback("seek",delta);}
 else if(Date.now()-videoGestureLastUpdate>70){videoGestureLastUpdate=Date.now();const level=Math.max(0,Math.min(1,g.startValue-dy/Math.max(1,r.height)*1.25));g.currentValue=level;if(g.kind==="brightness"&&NativeMediaScanner?.setVideoBrightness)NativeMediaScanner.setVideoBrightness({level}).catch(()=>{});if(g.kind==="volume"&&NativeMediaScanner?.setMediaVolume)NativeMediaScanner.setMediaVolume({level}).catch(()=>{});updateGestureFeedback(g.kind,level);}
}
// Double tap: left side goes back 10 seconds, right side goes forward.
let tapTimer=null,tapSide="";
function handleVideoTap(e){
 const r=videoStage.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;
 const side=x<.4?"left":x>.6?"right":"";
 const now=Date.now(),double=side&&side===tapSide&&now-lastVideoTap<320;
 lastVideoTap=now;tapSide=side;clearTimeout(tapTimer);
 if(!double){tapTimer=setTimeout(toggleVideoControls,side?320:0);return;}
 const end=Number.isFinite(video.duration)?video.duration:Infinity;
 video.currentTime=Math.max(0,Math.min(end,video.currentTime+(side==="left"?-10:10)));
 updateVideoControls();showSeekFeedback(side,10);
}
videoStage.addEventListener("touchstart",e=>{if(videoLocked||e.target.closest("button")||e.target.closest("input")||e.touches.length!==1)return;const t=e.touches[0],r=videoStage.getBoundingClientRect();videoGesture={startX:t.clientX,startY:t.clientY,lastX:t.clientX,lastY:t.clientY,startTime:Number(video.currentTime||0),startValue:.5,side:t.clientX<r.left+r.width/2?"left":"right",kind:null};videoGestureMoved=false;},{passive:true});
videoStage.addEventListener("touchmove",e=>{if(!videoGesture||videoLocked||e.touches.length!==1)return;const t=e.touches[0],g=videoGesture;g.lastX=t.clientX;g.lastY=t.clientY;const dx=g.lastX-g.startX,dy=g.lastY-g.startY;if(!g.kind&&Math.max(Math.abs(dx),Math.abs(dy))>12){g.kind=Math.abs(dx)>Math.abs(dy)?"seek":g.side==="left"?"brightness":"volume";videoGestureMoved=true;clearTimeout(videoControlsTimer);const getter=g.kind==="brightness"?"getVideoBrightness":g.kind==="volume"?"getMediaVolume":null;if(getter&&NativeMediaScanner?.[getter])NativeMediaScanner[getter]().then(v=>{if(videoGesture===g&&typeof v.level==="number")g.startValue=v.level;}).catch(()=>{});}if(g.kind){videoGestureMoved=true;e.preventDefault();applyVideoGesture();}},{passive:false});
videoStage.addEventListener("touchend",()=>{if(!videoGesture)return;const g=videoGesture;if(g.kind&&videoGestureMoved){videoIgnoreClickUntil=Date.now()+450;if(g.kind==="seek")showSeekFeedback(g.lastX<g.startX?"left":"right",Math.abs((video.currentTime||0)-g.startTime).toFixed(0));else showToast(g.kind==="brightness"?"স্ক্রিনের উজ্জ্বলতা পরিবর্তন হয়েছে":"ভিডিওর ভলিউম পরিবর্তন হয়েছে");const p=$("videoGestureFeedback");if(p)setTimeout(()=>p.classList.remove("visible"),650);showVideoControls();}videoGesture=null;videoGestureMoved=false;},{passive:true});
videoStage.addEventListener("touchcancel",()=>{videoGesture=null;videoGestureMoved=false;},{passive:true});
videoStage.addEventListener("click",e=>{if(e.target.closest("button")||e.target.closest("input"))return;if(Date.now()<videoIgnoreClickUntil)return;if(videoLocked){peekVideoLock();return;}handleVideoTap(e);});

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
const searchArea = $("searchArea");
const searchToggleBtn = $("searchToggleBtn");

function setSearchOpen(open) {
  if (!searchArea || !searchToggleBtn) return;
  searchArea.classList.toggle("search-open", open);
  searchToggleBtn.setAttribute("aria-expanded", String(open));
  searchToggleBtn.setAttribute("aria-label", open ? "Close search" : "Search");
  searchToggleBtn.title = open ? "Close search" : "Search";
  if (open) {
    setTimeout(() => searchInput?.focus(), 80);
  } else if (searchInput) {
    searchInput.value = "";
    if (currentPage === "search") renderPage("home");
  }
}

if (searchToggleBtn) {
  searchToggleBtn.addEventListener("click", () => {
    const isOpen = searchArea?.classList.contains("search-open");
    setSearchOpen(!isOpen);
  });
}

const searchCloseBtn = $("searchCloseBtn");
if (searchCloseBtn) {
  searchCloseBtn.addEventListener("click", () => {
    setSearchOpen(false);
    searchToggleBtn?.focus();
  });
}

if (searchInput) {
  searchInput.addEventListener("input", event => {
    performMediaSearch(event.target.value);
  });
  searchInput.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      setSearchOpen(false);
      searchToggleBtn?.focus();
    }
  });
}

/* =========================================
   APP BACK
========================================= */

function handleAppBack() {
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

/* "Open with Nexa Player": play the file Android handed to the app. */
(() => {
  const plugin = window.Capacitor?.registerPlugin?.("YtDownload");
  if (!plugin) return;
  async function playOpened() {
    try {
      const data = await plugin.takeOpenedMedia();
      if (!data?.uri) return;
      const isVideo = String(data.mime).startsWith("video/");
      const media = makeMediaItem({ uri: data.uri, name: data.name, size: data.size, mimeType: data.mime }, isVideo ? "video" : "audio");
      if (isVideo) await playVideo(media);
      else {
        $("miniPlayer").dataset.dismissed = "false";
        await playAudio([media], 0);
        openPlayer();
      }
    } catch (error) {
      console.warn("Open with failed:", error);
      showToast("ফাইলটি চালানো যায়নি");
    }
  }
  window.addEventListener("nexaMediaActionIntent", playOpened);
  setTimeout(playOpened, 900);
})();

/* Only one of audio or video may play at a time. */
function stopAllAudio() {
  window.NexaCrossfade?.cancel?.();
  audioLoadToken++;
  audio.pause();
  document.getElementById("nexaCrossfadeDeck")?.pause();
  // Also stops the native background player.
  NativeMediaScanner?.updateMediaPlaybackState?.({ playing: false, position: Math.round(audio.currentTime * 1000), duration: Math.round((audio.duration || 0) * 1000) })?.catch?.(() => {});
}
video.addEventListener("play", stopAllAudio);
audio.addEventListener("play", () => {
  if (!videoModal.hidden && !video.paused) audio.pause();
});
