
"use strict";

/* =========================================
   NEXA PLAYER - APP CORE
========================================= */

const $ = id => document.getElementById(id);

const audio = $("audioPlayer");
const video = $("videoPlayer");

let musicFiles = [];
let videoFiles = [];
let currentList = [];
let currentIndex = -1;

let favorites = JSON.parse(
  localStorage.getItem("nexaFavorites") || "[]"
);

let recent = JSON.parse(
  localStorage.getItem("nexaRecent") || "[]"
);

let settings = JSON.parse(
  localStorage.getItem("nexaSettings") ||
  '{"autoplay":true,"accent":"green"}'
);

let currentPage = "home";
let shuffled = false;
let repeatMode = "off";
let seekDragging = false;
let playerClosing = false;

let playerScreen = null;

/* =========================================
   HELPERS
========================================= */

function fileName(item) {
  return item.file.name.replace(/\.[^/.]+$/, "");
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";

  return Math.floor(seconds / 60) + ":" +
    String(Math.floor(seconds % 60)).padStart(2, "0");
}

function saveData() {
  localStorage.setItem(
    "nexaFavorites",
    JSON.stringify(favorites)
  );

  localStorage.setItem(
    "nexaRecent",
    JSON.stringify(recent)
  );

  localStorage.setItem(
    "nexaSettings",
    JSON.stringify(settings)
  );
}

function isFavorite(item) {
  return !!item && favorites.includes(item.file.name);
}

function getCurrentItem() {
  return currentList[currentIndex] || null;
}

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
      border:1px solid #ffffff18;
      border-radius:14px;
      background:#183526;
      color:#fff;
      font-size:13px;
      text-align:center;
      box-shadow:0 8px 30px #0008;
      opacity:0;
      transform:translate(-50%,15px);
      transition:.25s ease;
      pointer-events:none;
    `;

    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.style.opacity = "1";
  toast.style.transform = "translate(-50%,0)";

  clearTimeout(toast._timer);

  toast._timer = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translate(-50%,15px)";
  }, 2200);
}

/* =========================================
   PLAYER DESIGN
========================================= */

const playerCSS = document.createElement("style");

playerCSS.textContent = `
  .page-view {
    padding:8px 0 35px;
    min-height:45vh;
  }

  .page-title {
    font-size:25px;
    font-weight:800;
    margin:6px 0;
  }

  .page-subtitle {
    color:var(--muted);
    font-size:12px;
    margin-bottom:20px;
  }

  .page-actions {
    display:flex;
    gap:9px;
    margin:14px 0 20px;
    flex-wrap:wrap;
  }

  .page-actions button {
    padding:11px 15px;
    border-radius:12px;
    background:var(--surface-2);
    color:var(--green);
    font-weight:700;
  }

  .page-empty {
    text-align:center;
    padding:32px 15px;
    color:var(--muted);
    background:var(--surface);
    border-radius:18px;
    line-height:1.7;
  }

  .page-empty strong {
    display:block;
    color:var(--text);
    font-size:16px;
  }

  .settings-list {
    background:var(--surface);
    border:1px solid var(--border);
    border-radius:18px;
    overflow:hidden;
  }

  .setting-row {
    display:flex;
    align-items:center;
    justify-content:space-between;
    padding:16px;
    border-bottom:1px solid var(--border);
    gap:12px;
  }

  .setting-row strong { font-size:13px; }

  .setting-row small {
    display:block;
    color:var(--muted);
    font-size:11px;
    margin-top:4px;
  }

  .setting-row input {
    width:22px;
    height:22px;
    accent-color:var(--green);
  }

  .accent-options {
    display:flex;
    gap:8px;
  }

  .accent-dot {
    width:27px;
    height:27px;
    border-radius:50%;
    border:2px solid #fff5;
  }

  .mini-player { cursor:pointer; }

  .player-screen {
    touch-action:pan-y;
  }

  .player-screen.closing {
    animation:playerExit .28s ease forwards;
  }

  @keyframes playerExit {
    to {
      opacity:0;
      transform:translateY(35px) scale(.97);
    }
  }

  .player-screen.is-playing .player-art {
    animation:
      rotateDisc 16s linear infinite,
      glowPulse 4s ease-in-out infinite;
  }

  .player-screen:not(.is-playing) .player-art {
    animation:glowPulse 4s ease-in-out infinite;
  }

  .player-controls button,
  .player-extra button {
    -webkit-user-select:none;
    user-select:none;
  }

  .player-extra button.on {
    transform:scale(1.06);
  }

  .player-visualizer {
    height:23px;
    display:flex;
    align-items:center;
    justify-content:center;
    gap:4px;
    margin:0 auto 12px;
  }

  .player-visualizer i {
    display:block;
    width:3px;
    height:7px;
    border-radius:5px;
    background:var(--green);
    transform-origin:center;
    opacity:.7;
  }

  .player-screen.is-playing .player-visualizer i {
    animation:equalizer .65s ease-in-out infinite;
  }

  .player-visualizer i:nth-child(2) { animation-delay:.1s; }
  .player-visualizer i:nth-child(3) { animation-delay:.2s; }
  .player-visualizer i:nth-child(4) { animation-delay:.3s; }
  .player-visualizer i:nth-child(5) { animation-delay:.15s; }

  .player-screen:not(.is-playing) .player-visualizer i {
    animation:none;
    transform:scaleY(.35);
  }

  .queue-panel {
    position:absolute;
    left:12px;
    right:12px;
    bottom:15px;
    z-index:5;
    max-height:55%;
    overflow-y:auto;
    padding:18px;
    border:1px solid #ffffff20;
    border-radius:22px;
    background:#14271d;
    box-shadow:0 15px 50px #0009;
    animation:fadeUp .25s ease both;
  }

  .queue-panel h3 {
    margin-bottom:14px;
    font-size:16px;
  }

  .queue-item {
    width:100%;
    display:flex;
    align-items:center;
    gap:10px;
    padding:12px 8px;
    border-bottom:1px solid #ffffff12;
    background:transparent;
    color:var(--text);
    text-align:left;
    font-size:13px;
  }

  .queue-item.current {
    color:var(--green);
  }

  .queue-item span {
    flex:1;
    overflow:hidden;
    text-overflow:ellipsis;
    white-space:nowrap;
  }

  .queue-close {
    float:right;
    padding:5px 10px;
    border-radius:10px;
    background:#ffffff15;
  }

  .seek-wrap input {
    touch-action:pan-x;
  }

  .media-item {
    animation:fadeUp .3s ease both;
  }
`;

document.head.appendChild(playerCSS);

/* =========================================
   FAVORITES
========================================= */

function toggleFavorite(item) {
  if (!item) return;

  if (isFavorite(item)) {
    favorites = favorites.filter(
      name => name !== item.file.name
    );

    showToast("Favorites থেকে সরানো হয়েছে");
  } else {
    favorites.push(item.file.name);
    showToast("Favorites-এ যোগ হয়েছে ♥");
  }

  saveData();

  if (currentPage === "favorites") {
    renderPage("favorites");
  }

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

    document.querySelector(".bottom-nav").before(root);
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
}

function setNavigation(page) {
  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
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
  root.innerHTML = "";

  const titles = {
    music:"Music Library",
    video:"Video Library",
    folders:"Your Media",
    settings:"Settings",
    favorites:"Favorites",
    recent:"Recently Played"
  };

  const heading = document.createElement("h2");
  heading.className = "page-title";
  heading.textContent = titles[page] || "Your Media";
  root.appendChild(heading);

  const subtitle = document.createElement("p");
  subtitle.className = "page-subtitle";
  subtitle.textContent = page === "settings"
    ? "Nexa Player নিজের মতো সাজিয়ে নিন।"
    : "আপনার ফোন থেকে যোগ করা মিডিয়া";

  root.appendChild(subtitle);

  if (page === "settings") {
    renderSettings(root);
    return;
  }

  const actions = document.createElement("div");
  actions.className = "page-actions";

  if (["music","folders"].includes(page)) {
    const button = document.createElement("button");
    button.textContent = "＋ Add Music";
    button.onclick = () => $("audioInput").click();
    actions.appendChild(button);
  }

  if (["video","folders"].includes(page)) {
    const button = document.createElement("button");
    button.textContent = "＋ Add Video";
    button.onclick = () => $("videoInput").click();
    actions.appendChild(button);
  }

  root.appendChild(actions);

  if (page === "folders") {
    const musicHeading = document.createElement("h3");
    musicHeading.textContent = "Music";
    musicHeading.style.margin = "15px 0";
    root.appendChild(musicHeading);

    const musicBox = document.createElement("div");
    musicBox.className = "media-list";
    root.appendChild(musicBox);

    drawList(musicFiles,"audio",musicBox);

    const videoHeading = document.createElement("h3");
    videoHeading.textContent = "Videos";
    videoHeading.style.margin = "25px 0 15px";
    root.appendChild(videoHeading);

    const videoBox = document.createElement("div");
    videoBox.className = "media-list";
    root.appendChild(videoBox);

    drawList(videoFiles,"video",videoBox);
    return;
  }

  const box = document.createElement("div");
  box.className = "media-list";
  root.appendChild(box);

  if (page === "music") {
    drawList(musicFiles,"audio",box);
  }

  if (page === "video") {
    drawList(videoFiles,"video",box);
  }

  if (page === "favorites") {
    drawList(musicFiles.filter(isFavorite),"audio",box);
  }

  if (page === "recent") {
    const recentFiles = recent
      .map(name => musicFiles.find(
        item => item.file.name === name
      ))
      .filter(Boolean);

    drawList(recentFiles,"audio",box);
  }
}

/* =========================================
   MEDIA LIST
========================================= */

function drawList(list,type,container) {
  container.innerHTML = "";

  if (!list.length) {
    container.innerHTML =
      '<div class="page-empty"><strong>কোনো মিডিয়া পাওয়া যায়নি</strong>ফোন থেকে ফাইল যোগ করতে Import বাটনে চাপ দিন।</div>';

    return;
  }

  list.forEach(item => {
    const row = document.createElement("div");
    row.className = "media-item";

    const cover = document.createElement("div");
    cover.className = "media-cover";
    cover.textContent = type === "audio" ? "♫" : "▶";

    const info = document.createElement("div");
    info.className = "media-details";

    const title = document.createElement("h4");
    title.textContent = fileName(item);

    const subtitle = document.createElement("p");
    subtitle.textContent =
      (item.file.size / 1048576).toFixed(1) + " MB";

    info.append(title,subtitle);

    const favoriteButton = document.createElement("button");
    favoriteButton.className = "fav-toggle";
    favoriteButton.textContent =
      isFavorite(item) ? "♥" : "♡";

    favoriteButton.onclick = event => {
      event.stopPropagation();
      toggleFavorite(item);

      favoriteButton.textContent =
        isFavorite(item) ? "♥" : "♡";
    };

    const playButton = document.createElement("button");
    playButton.className = "media-play";
    playButton.textContent = "▶";

    playButton.onclick = event => {
      event.stopPropagation();

      if (type === "audio") {
        playAudio(list,list.indexOf(item));
      } else {
        playVideo(item);
      }
    };

    row.append(cover,info,favoriteButton,playButton);

    row.onclick = () => {
      if (type === "audio") {
        playAudio(list,list.indexOf(item));
      } else {
        playVideo(item);
      }
    };

    container.appendChild(row);
  });
}

/* =========================================
   SETTINGS
========================================= */

function renderSettings(root) {
  const list = document.createElement("div");
  list.className = "settings-list";

  list.innerHTML = `
    <div class="setting-row">
      <div>
        <strong>Autoplay next song</strong>
        <small>পরের গান স্বয়ংক্রিয়ভাবে চালু হবে</small>
      </div>
      <input id="autoplaySetting" type="checkbox">
    </div>

    <div class="setting-row">
      <div>
        <strong>Accent color</strong>
        <small>অ্যাপের প্রধান রঙ নির্বাচন করুন</small>
      </div>
      <div class="accent-options">
        <button class="accent-dot" data-c="green" style="background:#19d47b"></button>
        <button class="accent-dot" data-c="blue" style="background:#4b9cff"></button>
        <button class="accent-dot" data-c="purple" style="background:#ad82ff"></button>
      </div>
    </div>

    <div class="setting-row">
      <div>
        <strong>App version</strong>
        <small>Nexa Player • 1.0.0</small>
      </div>
    </div>

    <div class="setting-row">
      <div>
        <strong>Media source</strong>
        <small>Local media on your device</small>
      </div>
    </div>
  `;

  root.appendChild(list);

  $("autoplaySetting").checked = !!settings.autoplay;

  $("autoplaySetting").onchange = event => {
    settings.autoplay = event.target.checked;
    saveData();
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

  const musicButton = document.createElement("button");
  musicButton.textContent = "＋ Import Music";
  musicButton.onclick = () => $("audioInput").click();

  const videoButton = document.createElement("button");
  videoButton.textContent = "＋ Import Video";
  videoButton.onclick = () => $("videoInput").click();

  actions.append(musicButton,videoButton);
  root.appendChild(actions);

  const note = document.createElement("p");
  note.className = "page-subtitle";
  note.textContent =
    "স্বয়ংক্রিয় Android Media Scan পরবর্তী Native আপডেটে যুক্ত করা হবে।";

  root.appendChild(note);
}

function applyAccent() {
  const colors = {
    green:"#19d47b",
    blue:"#4b9cff",
    purple:"#ad82ff"
  };

  document.documentElement.style.setProperty(
    "--green",
    colors[settings.accent] || colors.green
  );
}

/* =========================================
   COUNTS AND IMPORT
========================================= */

function updateCounts() {
  $("musicCount").textContent =
    musicFiles.length + " songs";

  $("videoCount").textContent =
    videoFiles.length + " videos";

  $("emptyState").style.display =
    musicFiles.length || videoFiles.length
      ? "none"
      : "flex";

  renderHomeRecent();
}

function renderHomeRecent() {
  const box = $("mediaList");

  if (!box) return;

  box.innerHTML = "";

  const combined = [
    ...musicFiles.map(item => ({item,type:"audio"})),
    ...videoFiles.map(item => ({item,type:"video"}))
  ].slice(-5).reverse();

  if (!combined.length) return;

  combined.forEach(entry => {
    const row = document.createElement("div");
    row.className = "media-item";

    const cover = document.createElement("div");
    cover.className = "media-cover";
    cover.textContent =
      entry.type === "audio" ? "♫" : "▶";

    const info = document.createElement("div");
    info.className = "media-details";

    const title = document.createElement("h4");
    title.textContent = fileName(entry.item);

    const detail = document.createElement("p");
    detail.textContent =
      entry.type === "audio" ? "Audio" : "Video";

    info.append(title,detail);

    const button = document.createElement("button");
    button.className = "media-play";
    button.textContent = "▶";

    button.onclick = event => {
      event.stopPropagation();

      if (entry.type === "audio") {
        playAudio(musicFiles,musicFiles.indexOf(entry.item));
      } else {
        playVideo(entry.item);
      }
    };

    row.append(cover,info,button);

    row.onclick = () => button.click();

    box.appendChild(row);
  });
}

function importMedia(files,type) {
  const target =
    type === "audio" ? musicFiles : videoFiles;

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
        url:URL.createObjectURL(file)
      });

      added++;
    }
  });

  updateCounts();

  renderPage(type === "audio" ? "music" : "video");

  showToast(
    added
      ? added + "টি ফাইল যোগ হয়েছে"
      : "নতুন কোনো ফাইল পাওয়া যায়নি"
  );
}

$("audioInput").onchange = event => {
  const files = Array.from(event.target.files || [])
    .filter(file => file.type.startsWith("audio/"));

  importMedia(files,"audio");
  event.target.value = "";
};


$("videoInput").onchange = event => {
  const files = Array.from(event.target.files || []);

  const supportedVideos = [
    "mp4",
    "mkv",
    "webm",
    "mov",
    "avi",
    "3gp",
    "m4v",
    "mpeg",
    "mpg",
    "ts"
  ];

  const videos = files.filter(file => {
    const extension = file.name
      .split(".")
      .pop()
      .toLowerCase();

    return (
      file.type.startsWith("video/") ||
      supportedVideos.includes(extension)
    );
  });

  if (!videos.length) {
    showToast("সমর্থিত ভিডিও ফাইল পাওয়া যায়নি");
  } else {
    importMedia(videos,"video");
  }

  event.target.value = "";
};


/* =========================================
   HOME BUTTONS
========================================= */

$("addMusicBtn").onclick = () => $("audioInput").click();
$("addVideoBtn").onclick = () => $("videoInput").click();
$("importBtn").onclick = () => $("audioInput").click();

$("libraryMusicBtn").onclick = () => renderPage("music");
$("libraryVideoBtn").onclick = () => renderPage("video");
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

function playAudio(list,index) {
  if (!list.length || index < 0 || index >= list.length) {
    return;
  }

  currentList = list;
  currentIndex = index;

  const item = getCurrentItem();

  if (!item) return;

  audio.loop = repeatMode === "one";
  audio.src = item.url;

  $("nowPlayingTitle").textContent = fileName(item);
  $("nowPlayingArtist").textContent = "Nexa Player";
  $("miniCover").textContent = "♫";
  $("playPauseBtn").textContent = "Ⅱ";

  audio.play().then(() => {
    syncPlayer();
  }).catch(() => {
    $("playPauseBtn").textContent = "▶";
    syncPlayer();
    showToast("গানটি চালু করা যাচ্ছে না");
  });

  recent = [
    item.file.name,
    ...recent.filter(name => name !== item.file.name)
  ].slice(0,50);

  saveData();
  syncPlayer();
}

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
      nextIndex = Math.floor(
        Math.random() * currentList.length
      );
    } while (nextIndex === currentIndex);

    playAudio(currentList,nextIndex);
    return;
  }

  if (currentIndex === currentList.length - 1) {
    if (!settings.autoplay) {
      audio.pause();
      audio.currentTime = 0;
      syncPlayer();
      return;
    }
  }

  playAudio(
    currentList,
    (currentIndex + 1) % currentList.length
  );
}

function previousSong() {
  if (!currentList.length) return;

  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }

  playAudio(
    currentList,
    (currentIndex - 1 + currentList.length) %
      currentList.length
  );
}

$("playPauseBtn").onclick = event => {
  event.stopPropagation();

  if (!audio.src) return;

  if (audio.paused) {
    audio.play().catch(() => {});
  } else {
    audio.pause();
  }
};

$("nextBtn").onclick = event => {
  event.stopPropagation();
  nextSong();
};

$("previousBtn").onclick = event => {
  event.stopPropagation();
  previousSong();
};

audio.addEventListener("play",syncPlayer);
audio.addEventListener("pause",syncPlayer);
audio.addEventListener("ended",() => {
  if (repeatMode !== "one") nextSong();
});

audio.addEventListener("timeupdate",syncPlayer);
audio.addEventListener("loadedmetadata",syncPlayer);

/* =========================================
   FULL PLAYER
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
      <input
        id="seekBar"
        type="range"
        min="0"
        max="1000"
        value="0"
      >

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

  $("fullPlay").onclick = () => {
    if (!audio.src) return;

    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  $("fullPrev").onclick = previousSong;
  $("fullNext").onclick = nextSong;

  const seekBar = $("seekBar");

  seekBar.addEventListener("input",event => {
    seekDragging = true;

    if (audio.duration) {
      const value = Number(event.target.value);

      $("elapsed").textContent =
        formatTime(audio.duration * value / 1000);
    }
  });

  seekBar.addEventListener("change",event => {
    if (audio.duration) {
      audio.currentTime =
        audio.duration *
        Number(event.target.value) / 1000;
    }

    seekDragging = false;
    syncPlayer();
  });

  $("fullFav").onclick = () => {
    toggleFavorite(getCurrentItem());
  };

  $("shuffleBtn").onclick = () => {
    shuffled = !shuffled;
    syncPlayer();

    showToast(
      shuffled ? "Shuffle চালু হয়েছে" : "Shuffle বন্ধ হয়েছে"
    );
  };

  $("repeatBtn").onclick = () => {
    const modes = ["off","all","one"];

    repeatMode =
      modes[(modes.indexOf(repeatMode) + 1) % modes.length];

    audio.loop = repeatMode === "one";

    syncPlayer();

    const messages = {
      off:"Repeat বন্ধ",
      all:"Repeat All চালু",
      one:"Repeat One চালু"
    };

    showToast(messages[repeatMode]);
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
  },280);
}

function syncPlayer() {
  const item = getCurrentItem();

  $("playPauseBtn").textContent =
    audio.paused ? "▶" : "Ⅱ";

  if (!playerScreen || !playerScreen.isConnected) {
    return;
  }

  playerScreen.classList.toggle(
    "is-playing",
    !audio.paused && !!audio.src
  );

  $("fullTitle").textContent =
    item ? fileName(item) : "Nothing Playing";

  $("fullPlay").textContent =
    audio.paused ? "▶" : "Ⅱ";

  if (!seekDragging) {
    $("seekBar").value =
      audio.duration
        ? Math.round(
            audio.currentTime / audio.duration * 1000
          )
        : 0;

    $("elapsed").textContent =
      formatTime(audio.currentTime);
  }

  $("duration").textContent =
    formatTime(audio.duration);

  $("fullFav").textContent =
    item && isFavorite(item) ? "♥" : "♡";

  $("fullFav").classList.toggle(
    "on",
    !!item && isFavorite(item)
  );

  $("shuffleBtn").classList.toggle("on",shuffled);

  $("repeatBtn").classList.toggle(
    "on",
    repeatMode !== "off"
  );

  $("repeatBtn").textContent =
    repeatMode === "one" ? "↻¹" : "↻";
}

$("miniPlayer").onclick = openPlayer;

/* =========================================
   QUEUE
========================================= */

function openQueue() {
  if (!playerScreen) return;

  const old = $("queuePanel");

  if (old) {
    old.remove();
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
  close.onclick = () => panel.remove();

  heading.appendChild(close);
  panel.appendChild(heading);

  currentList.forEach((item,index) => {
    const button = document.createElement("button");
    button.className = "queue-item";

    if (index === currentIndex) {
      button.classList.add("current");
    }

    const number = document.createElement("b");
    number.textContent = index === currentIndex ? "♫" : index + 1;

    const title = document.createElement("span");
    title.textContent = fileName(item);

    button.append(number,title);

    button.onclick = () => {
      playAudio(currentList,index);
      panel.remove();
    };

    panel.appendChild(button);
  });

  if (!currentList.length) {
    panel.append("Queue is empty");
  }

  playerScreen.appendChild(panel);
}

/* =========================================
   VIDEO PLAYER
========================================= */

function playVideo(item) {
  audio.pause();

  video.src = item.url;

  $("videoModal").hidden = false;

  video.play().catch(() => {
    showToast("ভিডিওটি চালু করা যাচ্ছে না");
  });
}

$("closeVideoBtn").onclick = () => {
  video.pause();
  video.removeAttribute("src");
  video.load();

  $("videoModal").hidden = true;
};

$("videoModal").onclick = event => {
  if (event.target === $("videoModal")) {
    $("closeVideoBtn").click();
  }
};

/* =========================================
   SEARCH
========================================= */

$("searchInput").oninput = event => {
  const query = event.target.value
    .toLowerCase()
    .trim();

  if (!query) {
    renderPage("home");
    return;
  }

  currentPage = "search";
  homeMode(false);

  const root = pageRoot();

  root.innerHTML =
    '<h2 class="page-title">Search Results</h2>' +
    '<div class="media-list" id="searchResults"></div>';

  const box = $("searchResults");

  const matches = [
    ...musicFiles
      .filter(item =>
        fileName(item).toLowerCase().includes(query)
      )
      .map(item => ({item,type:"audio"})),

    ...videoFiles
      .filter(item =>
        fileName(item).toLowerCase().includes(query)
      )
      .map(item => ({item,type:"video"}))
  ];

  matches.forEach(result => {
    const button = document.createElement("button");
    button.className = "media-item";

    button.textContent =
      (result.type === "audio" ? "♫ " : "▶ ") +
      fileName(result.item);

    button.onclick = () => {
      if (result.type === "audio") {
        playAudio(
          musicFiles,
          musicFiles.indexOf(result.item)
        );
      } else {
        playVideo(result.item);
      }
    };

    box.appendChild(button);
  });

  if (!matches.length) {
    box.innerHTML =
      '<div class="page-empty">কোনো ফলাফল পাওয়া যায়নি</div>';
  }
};

/* =========================================
   KEYBOARD / HARDWARE BACK
========================================= */

document.addEventListener("keydown",event => {
  if (event.key === "Escape") {
    if ($("queuePanel")) {
      $("queuePanel").remove();
    } else if (playerScreen) {
      closePlayer();
    } else if (!$("videoModal").hidden) {
      $("closeVideoBtn").click();
    }
  }
});

/* =========================================
   INITIALIZE
========================================= */

applyAccent();
updateCounts();
renderPage("home");

console.log("Nexa Player initialized successfully.");


/* =====================================
   NEXA PLAYER - VIDEO CONTROLS
===================================== */
/* =====================================
   NEXA PLAYER - PREMIUM VIDEO CONTROLS
===================================== */

const videoModal = $("videoModal");
const videoStage = $("videoStage");

let videoControlsTimer = null;
let videoSeekDragging = false;
let lastVideoTap = 0;
let lastTapSide = "";
let lastTapX = 0;
let lastTapY = 0;

const videoControlStyle = document.createElement("style");

videoControlStyle.textContent = `
  #videoBackward,
  #videoForward {
    display: none !important;
  }

  #videoStage {
    position: relative;
    touch-action: manipulation;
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
    transition: opacity .3s ease, visibility .3s ease;
  }
`;

document.head.appendChild(videoControlStyle);


/* UPDATE CONTROLS */

function updateVideoControls() {
  if (!video) return;

  $("videoPlayPause").textContent =
    video.paused ? "▶" : "Ⅱ";

  $("videoCurrentTime").textContent =
    formatTime(video.currentTime);

  $("videoDuration").textContent =
    formatTime(video.duration);

  if (!videoSeekDragging) {
    $("videoSeekBar").value =
      video.duration
        ? Math.round(video.currentTime / video.duration * 1000)
        : 0;
  }
}


/* SHOW / HIDE CONTROLS */

function showVideoControls() {
  videoModal.classList.remove("controls-hidden");

  clearTimeout(videoControlsTimer);

  if (!video.paused) {
    videoControlsTimer = setTimeout(() => {
      videoModal.classList.add("controls-hidden");
    }, 3500);
  }
}


/* PLAY / PAUSE */

$("videoPlayPause").onclick = () => {
  if (video.paused) {
    video.play().catch(() => {});
  } else {
    video.pause();
  }

  showVideoControls();
};


/* SEEK BAR */

$("videoSeekBar").addEventListener("input", event => {
  videoSeekDragging = true;

  if (video.duration) {
    $("videoCurrentTime").textContent =
      formatTime(
        video.duration *
        Number(event.target.value) / 1000
      );
  }
});

$("videoSeekBar").addEventListener("change", event => {
  if (video.duration) {
    video.currentTime =
      video.duration *
      Number(event.target.value) / 1000;
  }

  videoSeekDragging = false;
  updateVideoControls();
  showVideoControls();
});


/* VIDEO EVENTS */

video.addEventListener("timeupdate", updateVideoControls);
video.addEventListener("loadedmetadata", updateVideoControls);

video.addEventListener("play", () => {
  updateVideoControls();
  showVideoControls();
});

video.addEventListener("pause", () => {
  videoModal.classList.remove("controls-hidden");
  clearTimeout(videoControlsTimer);
  updateVideoControls();
});

video.addEventListener("ended", () => {
  videoModal.classList.remove("controls-hidden");
  clearTimeout(videoControlsTimer);
  updateVideoControls();
});


/* FULLSCREEN */

$("videoFullscreenBtn").onclick = async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (videoModal.requestFullscreen) {
      await videoModal.requestFullscreen();
    } else if (video.webkitEnterFullscreen) {
      video.webkitEnterFullscreen();
    }
  } catch (error) {
    showToast("Fullscreen চালু করা যায়নি");
  }
};


/* DOUBLE TAP SEEK - 10 SECONDS */

videoStage.addEventListener("touchend", event => {
  if (
    event.target.closest("button") ||
    event.target.closest("input")
  ) return;

  const touch = event.changedTouches[0];

  const x = touch.clientX;
  const y = touch.clientY;

  const rect = videoStage.getBoundingClientRect();
  const middle = rect.left + rect.width / 2;

  const side = x < middle ? "left" : "right";

  const now = Date.now();

  const isDoubleTap =
    now - lastVideoTap < 300 &&
    side === lastTapSide &&
    Math.abs(x - lastTapX) < 65 &&
    Math.abs(y - lastTapY) < 65;

  if (isDoubleTap) {
    clearTimeout(videoControlsTimer);

    if (side === "left") {
      video.currentTime = Math.max(
        0,
        video.currentTime - 10
      );

      showToast("১০ সেকেন্ড পিছনে");
    } else {
      video.currentTime = Math.min(
        video.duration || Infinity,
        video.currentTime + 10
      );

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


/* SINGLE TAP - SHOW CONTROLS */

videoStage.addEventListener("click", event => {
  if (
    event.target.closest("button") ||
    event.target.closest("input")
  ) return;

  showVideoControls();
});


/* VIDEO TITLE */

const originalPlayVideo = playVideo;

playVideo = function(item) {
  originalPlayVideo(item);

  $("videoTitle").textContent = fileName(item);

  videoModal.classList.remove("controls-hidden");

  updateVideoControls();
  showVideoControls();
};

/* NEXA VIDEO IMPORT FIX */

const videoInputFix = document.getElementById("videoInput");

if (videoInputFix) {
  videoInputFix.onchange = null;

  videoInputFix.addEventListener("change", function () {
    const selectedFiles = Array.from(this.files || []);

    console.log("Selected video files:", selectedFiles);

    if (!selectedFiles.length) {
      showToast("কোনো ফাইল নির্বাচন করা হয়নি");
      return;
    }

    const validFiles = selectedFiles.filter(file => {
      const ext = file.name.split(".").pop().toLowerCase();

      return file.type.startsWith("video/") ||
        ["mp4","mkv","webm","mov","avi","3gp","m4v","mpeg","mpg","ts"].includes(ext);
    });

    if (!validFiles.length) {
      showToast("ভিডিও ফাইল শনাক্ত করা যায়নি");
      return;
    }

    importMedia(validFiles, "video");

    this.value = "";
  });
}
