"use strict";

/* =====================================================
   NEXA PLAYER - PREMIUM UPGRADE
   Fast Playback | Premium Settings | Video UI
   Audio Notification Sync | Floating Video Sync
===================================================== */

(() => {
  const $ = id => document.getElementById(id);

  const Native =
    window.Capacitor?.registerPlugin?.("MediaScanner") || null;

  const STORAGE_KEY = "nexaPremiumSettings";

  const defaults = {
    animations: true,
    preload: true,
    preloadLimit: 12
  };

  let premiumSettings = {
    ...defaults,
    ...readSettings()
  };

  let warmupStarted = false;
  let warmupComplete = false;
  let videoTimer = null;

  function readSettings() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch (_) {
      return {};
    }
  }

  function saveSettings() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(premiumSettings)
    );
  }

  /* =====================================================
     PREMIUM DESIGN SYSTEM
  ===================================================== */

  const premiumCSS = document.createElement("style");

  premiumCSS.id = "nexaPremiumStyles";

  premiumCSS.textContent = `
    :root {
      --premium-green: #19d47b;
      --premium-bg: #101a14;
      --premium-card: #17271d;
      --premium-border: #ffffff12;
      --premium-motion: cubic-bezier(.22,1,.36,1);
    }

    button {
      -webkit-tap-highlight-color: transparent;
    }

    .nexa-premium-heading {
      margin: 24px 0 12px;
      color: var(--green, #19d47b);
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 1.7px;
      text-transform: uppercase;
    }

    .settings-list {
      display: grid;
      gap: 10px;
      animation: premiumPageEnter .4s var(--premium-motion);
    }

    .settings-list .setting-row {
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 62px;
      padding: 15px;
      border: 1px solid var(--premium-border);
      border-radius: 17px;
      background: linear-gradient(
        135deg,
        #1b3023,
        #132219
      );
      transition:
        transform .25s var(--premium-motion),
        border-color .25s ease,
        background .25s ease;
    }

    .settings-list .setting-row:active {
      transform: scale(.98);
      border-color: #19d47b55;
    }

    .settings-list .setting-row strong {
      display: block;
      font-size: 13px;
      font-weight: 700;
    }

    .settings-list .setting-row small {
      display: block;
      margin-top: 5px;
      color: #91a99a;
      font-size: 11px;
      line-height: 1.5;
    }

    .accent-options {
      display: flex;
      gap: 9px;
    }

    .accent-dot {
      width: 27px;
      height: 27px;
      border: 2px solid #ffffff55;
      border-radius: 50%;
      transition: transform .25s var(--premium-motion);
    }

    .accent-dot:active {
      transform: scale(.8);
    }

    .nexa-premium-switch {
      width: 43px;
      height: 24px;
      position: relative;
      flex-shrink: 0;
    }

    .nexa-premium-switch input {
      display: none;
    }

    .nexa-premium-switch span {
      position: absolute;
      inset: 0;
      border-radius: 30px;
      background: #526157;
      transition: .25s ease;
    }

    .nexa-premium-switch span::after {
      content: "";
      position: absolute;
      top: 3px;
      left: 3px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: white;
      transition: .25s var(--premium-motion);
    }

    .nexa-premium-switch input:checked + span {
      background: #19d47b;
    }

    .nexa-premium-switch input:checked + span::after {
      transform: translateX(19px);
    }

    .nexa-developer-card {
      position: relative;
      overflow: hidden;
      margin: 25px 0 30px;
      padding: 17px;
      border: 1px solid #19d47b30;
      border-radius: 19px;
      background:
        radial-gradient(circle at top right, #19d47b20, transparent 55%),
        linear-gradient(135deg, #192d20, #101b14);
      animation: premiumCardEnter .5s var(--premium-motion);
    }

    .nexa-developer-card .developer-label {
      display: block;
      margin-bottom: 7px;
      color: #8eaa98;
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 1.5px;
      text-transform: uppercase;
    }

    .nexa-developer-card strong {
      color: #e9fff1;
      font-size: 14px;
      font-weight: 800;
    }

    .nexa-developer-card small {
      display: block;
      margin-top: 5px;
      color: #91a99a;
      font-size: 10px;
    }

    /* VIDEO OVERLAY */

    #videoStage {
      isolation: isolate;
      background: #000;
    }

    #videoPlayer {
      background: #000;
    }

    .video-top-bar,
    .video-controls {
      z-index: 30;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
    }

    .video-top-bar {
      background: linear-gradient(
        180deg,
        #000c,
        transparent
      );
    }

    .video-controls {
      padding: 17px 15px;
      border-top: 1px solid #ffffff18;
      background: linear-gradient(
        0deg,
        #000e,
        #0009,
        transparent
      );
    }

    .video-control-buttons {
      display: flex;
      align-items: center;
      justify-content: space-around;
      gap: 9px;
      margin: 12px 0;
    }

    .video-control-buttons button {
      min-width: 45px;
      min-height: 42px;
      padding: 8px 12px;
      border: 1px solid #ffffff20;
      border-radius: 13px;
      background: #ffffff12;
      color: white;
      font-size: 13px;
      font-weight: 700;
      transition:
        transform .2s var(--premium-motion),
        background .2s ease;
    }

    .video-control-buttons button:active {
      transform: scale(.88);
      background: #19d47b44;
    }

    #videoSeekBar {
      width: 100%;
      accent-color: var(--premium-green);
      cursor: pointer;
    }

    .video-time-row {
      display: flex;
      justify-content: space-between;
      color: #ffffffc9;
      font-size: 11px;
      font-variant-numeric: tabular-nums;
    }

    .video-modal.controls-hidden .video-top-bar,
    .video-modal.controls-hidden .video-controls {
      opacity: 0;
      pointer-events: none;
    }

    .video-top-bar,
    .video-controls {
      transition: opacity .25s ease;
    }

    .nexa-premium-playing {
      animation: premiumGlow 2.5s ease-in-out infinite;
    }

    @keyframes premiumPageEnter {
      from {
        opacity: 0;
        transform: translateY(15px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes premiumCardEnter {
      from {
        opacity: 0;
        transform: translateY(15px) scale(.97);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes premiumGlow {
      50% {
        box-shadow: 0 0 18px #19d47b25;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .settings-list,
      .nexa-developer-card,
      .nexa-premium-playing {
        animation: none !important;
      }

      * {
        transition-duration: .01ms !important;
      }
    }
  `;

  document.head.appendChild(premiumCSS);

  /* =====================================================
     PREMIUM SETTINGS PAGE
  ===================================================== */

  function createHeading(text) {
    const heading = document.createElement("div");
    heading.className = "nexa-premium-heading";
    heading.textContent = text;
    return heading;
  }

  function addPremiumSettings() {
    const list = document.querySelector(".settings-list");

    if (!list || list.dataset.premiumReady === "true") {
      return;
    }

    list.dataset.premiumReady = "true";

    const rows = [...list.querySelectorAll(".setting-row")];

    // Existing settings remain active.
    // Add a premium heading before the existing player settings.
    if (rows[0]) {
      list.insertBefore(
        createHeading("PLAYER SETTINGS"),
        rows[0]
      );
    }

    // Theme heading before the existing accent selector.
    const accentRow = list.querySelector(".accent-options");

    if (accentRow) {
      const themeRow = accentRow.closest(".setting-row");

      list.insertBefore(
        createHeading("APPEARANCE & THEME"),
        themeRow
      );
    }

    // Premium animation setting.
    const animationRow = document.createElement("div");
    animationRow.className = "setting-row";

    animationRow.innerHTML = `
      <div>
        <strong>Smooth Animations</strong>
        <small>সুন্দর ও মসৃণ UI Animation</small>
      </div>
      <label class="nexa-premium-switch">
        <input type="checkbox" id="nexaAnimationSetting">
        <span></span>
      </label>
    `;

    list.appendChild(animationRow);

    const animationInput = $("nexaAnimationSetting");

    animationInput.checked = premiumSettings.animations;

    animationInput.addEventListener("change", () => {
      premiumSettings.animations = animationInput.checked;
      saveSettings();
      applyAnimationPreference();
    });

    // Playback preparation setting.
    const preloadRow = document.createElement("div");
    preloadRow.className = "setting-row";

    preloadRow.innerHTML = `
      <div>
        <strong>Fast Playback Preparation</strong>
        <small>পরবর্তী গান আগে থেকে প্রস্তুত রাখবে</small>
      </div>
      <label class="nexa-premium-switch">
        <input type="checkbox" id="nexaPreloadSetting">
        <span></span>
      </label>
    `;

    list.appendChild(preloadRow);

    const preloadInput = $("nexaPreloadSetting");

    preloadInput.checked = premiumSettings.preload;

    preloadInput.addEventListener("change", () => {
      premiumSettings.preload = preloadInput.checked;
      saveSettings();

      if (premiumSettings.preload) {
        warmupMedia();
      }
    });

    list.appendChild(createHeading("ABOUT NEXA PLAYER"));

    const aboutRow = document.createElement("div");
    aboutRow.className = "setting-row";

    aboutRow.innerHTML = `
      <div>
        <strong>Nexa Player</strong>
        <small>Audio • Video • Your Media</small>
      </div>
      <span style="color:#19d47b;font-size:12px;font-weight:800">
        PREMIUM
      </span>
    `;

    list.appendChild(aboutRow);

    // Developer card must remain at the bottom.
    const developer = document.createElement("div");

    developer.className = "nexa-developer-card";

    developer.innerHTML = `
      <span class="developer-label">Developed by</span>
      <strong>Zalal Khan Rony</strong>
      <small>Nexa Player • Crafted with care</small>
    `;

    list.appendChild(developer);

    applyAnimationPreference();
  }

  function applyAnimationPreference() {
    document.documentElement.classList.toggle(
      "nexa-reduced-motion",
      !premiumSettings.animations
    );

    let style = $("nexaMotionPreference");

    if (!style) {
      style = document.createElement("style");
      style.id = "nexaMotionPreference";
      document.head.appendChild(style);
    }

    style.textContent = premiumSettings.animations
      ? ""
      : `
        .nexa-premium-heading,
        .nexa-developer-card,
        .settings-list {
          animation: none !important;
        }
      `;
  }

  /* =====================================================
     SETTINGS PAGE OBSERVER
  ===================================================== */

  const settingsObserver = new MutationObserver(() => {
    if (document.querySelector(".settings-list")) {
      addPremiumSettings();
    }
  });

  settingsObserver.observe(document.body, {
    childList: true,
    subtree: true
  });

  /* =====================================================
     FAST MEDIA WARM-UP
  ===================================================== */

  async function warmupMedia() {
    if (
      warmupStarted ||
      warmupComplete ||
      !premiumSettings.preload ||
      !Native
    ) {
      return;
    }

    warmupStarted = true;

    try {
      const result = await Native.scanAudio();
      const items = result?.items || [];

      if (!items.length) {
        warmupComplete = true;
        return;
      }

      const limit = Math.min(
        items.length,
        premiumSettings.preloadLimit
      );

      const queue = items.slice(0, limit);
      let index = 0;

      async function worker() {
        while (index < queue.length) {
          const item = queue[index++];

          if (!item?.uri) continue;

          try {
            await Native.getMediaFile({
              uri: item.uri
            });
          } catch (error) {
            console.warn(
              "Nexa media warm-up skipped:",
              item.name,
              error
            );
          }
        }
      }

      // Three workers avoid overwhelming the device.
      await Promise.all([
        worker(),
        worker(),
        worker()
      ]);

      warmupComplete = true;

      console.log(
        "Nexa Premium: media warm-up completed."
      );

    } catch (error) {
      console.warn("Nexa media warm-up unavailable:", error);
      warmupStarted = false;
    }
  }

  /* =====================================================
     AUDIO PLAYBACK & NOTIFICATION SYNC
  ===================================================== */

  const audio = $("audioPlayer");

  let lastNativeUpdate = 0;

  function syncAudioNotification() {
    if (!audio || !Native?.updateMediaPlaybackState) {
      return;
    }

    const now = Date.now();

    // Avoid unnecessary native notification updates.
    if (now - lastNativeUpdate < 1800) return;

    lastNativeUpdate = now;

    Native.updateMediaPlaybackState({
      playing: !audio.paused,
      position: Math.floor((audio.currentTime || 0) * 1000),
      duration: Math.floor((audio.duration || 0) * 1000)
    }).catch(error => {
      console.warn("Audio notification sync failed:", error);
    });
  }

  if (audio) {
    [
      "play",
      "pause",
      "seeked",
      "loadedmetadata",
      "ended"
    ].forEach(eventName => {
      audio.addEventListener(
        eventName,
        syncAudioNotification
      );
    });

    audio.addEventListener(
      "timeupdate",
      syncAudioNotification
    );

    audio.addEventListener("play", () => {
      $("miniPlayer")?.classList.add("nexa-premium-playing");
    });

    audio.addEventListener("pause", () => {
      $("miniPlayer")?.classList.remove("nexa-premium-playing");
    });
  }

  /* =====================================================
     PREMIUM VIDEO CONTROL ENHANCEMENTS
  ===================================================== */

  const video = $("videoPlayer");
  const videoModal = $("videoModal");
  const videoStage = $("videoStage");

  function showPremiumVideoControls() {
    if (!videoModal || videoModal.hidden) return;

    videoModal.classList.remove("controls-hidden");

    clearTimeout(videoTimer);

    if (!video.paused) {
      videoTimer = setTimeout(() => {
        videoModal.classList.add("controls-hidden");
      }, 3500);
    }
  }

  if (video && videoModal && videoStage) {

    videoStage.addEventListener("click", event => {
      if (
        event.target.closest("button") ||
        event.target.closest("input")
      ) {
        return;
      }

      if (
        videoModal.classList.contains("controls-hidden")
      ) {
        showPremiumVideoControls();
      } else {
        videoModal.classList.add("controls-hidden");
        clearTimeout(videoTimer);
      }
    });

    [
      "play",
      "pause",
      "seeked",
      "loadedmetadata",
      "timeupdate"
    ].forEach(eventName => {
      video.addEventListener(
        eventName,
        () => {
          if (!videoModal.hidden) {
            showPremiumVideoControls();
          }
        },
        { passive: true }
      );
    });

    video.addEventListener("play", () => {
      Native?.updatePictureInPictureActions?.({
        playing: true
      }).catch(() => {});
    });

    video.addEventListener("pause", () => {
      Native?.updatePictureInPictureActions?.({
        playing: false
      }).catch(() => {});
    });

    // Keep the existing app's controls and button handlers.
    [
      "videoPlayPause",
      "videoSpeedBtn",
      "videoOrientationBtn",
      "videoRatioBtn",
      "videoFullscreenBtn",
      "videoPipBtn"
    ].forEach(id => {
      $(id)?.addEventListener("click", showPremiumVideoControls);
    });

    const seekBar = $("videoSeekBar");

    if (seekBar) {
      seekBar.addEventListener(
        "input",
        showPremiumVideoControls
      );
    }

    // Keep time display updated while video plays.
    video.addEventListener("timeupdate", () => {
      const current = $("videoCurrentTime");
      const duration = $("videoDuration");

      if (current) {
        current.textContent = formatTime(video.currentTime);
      }

      if (duration && Number.isFinite(video.duration)) {
        duration.textContent = formatTime(video.duration);
      }
    });
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return "0:00";
    }

    return (
      Math.floor(seconds / 60) +
      ":" +
      String(Math.floor(seconds % 60)).padStart(2, "0")
    );
  }

  /* =====================================================
     NATIVE FLOATING VIDEO ACTIONS
  ===================================================== */

  if (Native?.addListener) {
    Native.addListener("mediaAction", event => {
      if (!video || !videoModal || videoModal.hidden) {
        return;
      }

      switch (event?.action) {
        case "video_pip_play_pause":
          if (video.paused) {
            video.play().catch(() => {});
          } else {
            video.pause();
          }
          break;

        case "video_pip_rewind":
          video.currentTime = Math.max(
            0,
            video.currentTime - 10
          );
          break;

        case "video_pip_forward":
          video.currentTime = Math.min(
            video.duration || Infinity,
            video.currentTime + 10
          );
          break;
      }
    });
  }

  /* =====================================================
     STARTUP
  ===================================================== */

  function startPremiumUpgrade() {
    applyAnimationPreference();

    // Wait for the app's initial media scan to begin.
    setTimeout(() => {
      warmupMedia();
    }, 1200);

    if (document.querySelector(".settings-list")) {
      addPremiumSettings();
    }

    console.log("Nexa Player Premium Upgrade loaded.");
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      startPremiumUpgrade,
      { once: true }
    );
  } else {
    startPremiumUpgrade();
  }

})();
