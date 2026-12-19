"use strict";

// ===================================
// NEXA PLAYER - MAIN APPLICATION
// ===================================

const $ = (id) => document.getElementById(id);

const audio = $("audioPlayer");
const video = $("videoPlayer");

let musicFiles = [];
let videoFiles = [];
let currentIndex = -1;
let currentList = [];
let currentType = "audio";

// ===================================
// FILE IMPORT
// ===================================

$("addMusicBtn").addEventListener("click", () => {
  $("audioInput").click();
});

$("addVideoBtn").addEventListener("click", () => {
  $("videoInput").click();
});

$("importBtn").addEventListener("click", () => {
  $("audioInput").click();
});

$("audioInput").addEventListener("change", (event) => {
  const files = Array.from(event.target.files || []);

  files.forEach(file => {
    if (file.type.startsWith("audio/")) {
      musicFiles.push({
        file,
        url: URL.createObjectURL(file)
      });
    }
  });

  updateLibrary();
  showList(musicFiles, "audio");

  event.target.value = "";
});

$("videoInput").addEventListener("change", (event) => {
  const files = Array.from(event.target.files || []);

  files.forEach(file => {
    if (file.type.startsWith("video/")) {
      videoFiles.push({
        file,
        url: URL.createObjectURL(file)
      });
    }
  });

  updateLibrary();
  showList(videoFiles, "video");

  event.target.value = "";
});

// ===================================
// LIBRARY UPDATE
// ===================================

function updateLibrary() {
  $("musicCount").textContent =
    `${musicFiles.length} songs`;

  $("videoCount").textContent =
    `${videoFiles.length} videos`;

  const empty = $("emptyState");

  if (musicFiles.length || videoFiles.length) {
    empty.style.display = "none";
  } else {
    empty.style.display = "flex";
  }
}

// ===================================
// DISPLAY MEDIA
// ===================================

function showList(list, type) {
  const container = $("mediaList");

  container.innerHTML = "";

  list.forEach((item, index) => {
    const name = item.file.name.replace(/\.[^/.]+$/, "");

    const element = document.createElement("div");
    element.className = "media-item";

    const cover = document.createElement("div");
    cover.className = "media-cover";
    cover.textContent = type === "audio" ? "♫" : "▶";

    const details = document.createElement("div");
    details.className = "media-details";

    const title = document.createElement("h4");
    title.textContent = name;

    const subtitle = document.createElement("p");
    subtitle.textContent = formatSize(item.file.size);

    details.append(title, subtitle);

    const playButton = document.createElement("button");
    playButton.className = "media-play";
    playButton.textContent = "▶";
    playButton.setAttribute("aria-label", "Play");

    playButton.addEventListener("click", () => {
      if (type === "audio") {
        playAudio(list, index);
      } else {
        playVideo(item);
      }
    });

    element.append(cover, details, playButton);
    container.appendChild(element);
  });
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ===================================
// AUDIO PLAYER
// ===================================

function playAudio(list, index) {
  if (!list.length) return;

  currentType = "audio";
  currentList = list;
  currentIndex = index;

  const item = list[index];

  audio.src = item.url;
  audio.play().catch(() => {
    console.log("Audio playback could not start.");
  });

  $("nowPlayingTitle").textContent =
    item.file.name.replace(/\.[^/.]+$/, "");

  $("nowPlayingArtist").textContent = "Nexa Player";

  $("miniCover").textContent = "♫";

  $("playPauseBtn").textContent = "Ⅱ";
}

$("playPauseBtn").addEventListener("click", () => {
  if (!audio.src) return;

  if (audio.paused) {
    audio.play();
  } else {
    audio.pause();
  }
});

audio.addEventListener("play", () => {
  $("playPauseBtn").textContent = "Ⅱ";
});

audio.addEventListener("pause", () => {
  $("playPauseBtn").textContent = "▶";
});

audio.addEventListener("ended", () => {
  playNext();
});

$("nextBtn").addEventListener("click", playNext);

$("previousBtn").addEventListener("click", () => {
  if (!currentList.length) return;

  const index = currentIndex > 0
    ? currentIndex - 1
    : currentList.length - 1;

  playAudio(currentList, index);
});

function playNext() {
  if (!currentList.length) return;

  const index = (currentIndex + 1) % currentList.length;

  playAudio(currentList, index);
}

// ===================================
// VIDEO PLAYER
// ===================================

function playVideo(item) {
  currentType = "video";

  audio.pause();

  video.src = item.url;

  $("videoModal").hidden = false;

  video.play().catch(() => {
    console.log("Video playback could not start.");
  });
}

$("closeVideoBtn").addEventListener("click", closeVideo);

function closeVideo() {
  video.pause();
  video.removeAttribute("src");
  video.load();

  $("videoModal").hidden = true;
}

$("videoModal").addEventListener("click", (event) => {
  if (event.target === $("videoModal")) {
    closeVideo();
  }
});

// ===================================
// LIBRARY BUTTONS
// ===================================

$("libraryMusicBtn").addEventListener("click", () => {
  showList(musicFiles, "audio");
});

$("libraryVideoBtn").addEventListener("click", () => {
  showList(videoFiles, "video");
});

$("browseBtn").addEventListener("click", () => {
  showList(musicFiles, "audio");
});

// ===================================
// NAVIGATION
// ===================================

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {

    document.querySelectorAll(".nav-item")
      .forEach(item => item.classList.remove("active"));

    button.classList.add("active");

    const page = button.dataset.page;

    if (page === "music") {
      showList(musicFiles, "audio");
    }

    if (page === "video") {
      showList(videoFiles, "video");
    }

    if (page === "home") {
      showList(musicFiles, "audio");
    }

    if (page === "folders") {
      $("audioInput").click();
    }

    if (page === "settings") {
      alert("Nexa Player Settings will be available soon.");
    }
  });
});

// ===================================
// SEARCH
// ===================================

$("searchInput").addEventListener("input", event => {
  const query = event.target.value.toLowerCase().trim();

  const allFiles = [
    ...musicFiles.map(item => ({ item, type: "audio" })),
    ...videoFiles.map(item => ({ item, type: "video" }))
  ];

  const filtered = allFiles.filter(({ item }) =>
    item.file.name.toLowerCase().includes(query)
  );

  const container = $("mediaList");
  container.innerHTML = "";

  filtered.forEach(({ item, type }) => {
    const element = document.createElement("div");
    element.className = "media-item";

    const cover = document.createElement("div");
    cover.className = "media-cover";
    cover.textContent = type === "audio" ? "♫" : "▶";

    const details = document.createElement("div");
    details.className = "media-details";

    const title = document.createElement("h4");
    title.textContent = item.file.name;

    const subtitle = document.createElement("p");
    subtitle.textContent = type === "audio" ? "Audio" : "Video";

    details.append(title, subtitle);

    const button = document.createElement("button");
    button.className = "media-play";
    button.textContent = "▶";

    button.addEventListener("click", () => {
      if (type === "audio") {
        playAudio(musicFiles, musicFiles.indexOf(item));
      } else {
        playVideo(item);
      }
    });

    element.append(cover, details, button);
    container.append(element);
  });
});

// ===================================
// SETTINGS PLACEHOLDER
// ===================================

$("settingsBtn").addEventListener("click", () => {
  alert("Nexa Player Settings will be available soon.");
});

console.log("Nexa Player initialized successfully.");
