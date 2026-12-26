(() => {
  "use strict";

  const STORAGE_KEY = "nexaAudioPlayerTheme";
  const themes = [
    { id:"default", name:"Default Disc", bn:"ডিফল্ট", colors:["#322f43","#a9b4ff","#1d1b28"] },
    { id:"turntable", name:"Turntable", bn:"টার্নটেবিল", colors:["#5a3620","#e8b96a","#15100d"] },
    { id:"aurora", name:"Aurora", bn:"অরোরা", colors:["#0b1e33","#5ef2c2","#8b6cff"] },
    { id:"synthwave", name:"Synthwave", bn:"সিন্থওয়েভ", colors:["#2a0b4a","#ff4fa3","#ffb35c"] },
    { id:"glass", name:"Frosted Glass", bn:"গ্লাস", colors:["#3b4a63","#dfe9ff","#8aa0c8"] },
    { id:"paper", name:"Paper Light", bn:"পেপার", colors:["#eeece6","#e4572e","#1c1c1c"] },
    { id:"neon", name:"Neon Ring", bn:"নিয়ন", colors:["#000000","#22e4ff","#ff2bd1"] },
    { id:"ocean", name:"Ocean Wave", bn:"সমুদ্র", colors:["#04364a","#64e0e8","#0a6c8a"] },
    { id:"cassette2", name:"Retro Cassette", bn:"রেট্রো ক্যাসেট", colors:["#d9c7a3","#e0552f","#2b2b33"] },
    { id:"sakura", name:"Sakura", bn:"সাকুরা", colors:["#ffe4ec","#d6457a","#ffb3c9"] },
    { id:"gold", name:"Royal Gold", bn:"রয়্যাল গোল্ড", colors:["#0f0d08","#e9c46a","#6b5320"] },
    { id:"masjid", name:"Emerald Masjid", bn:"মসজিদ", colors:["#063c33","#e8c877","#0b5c4b"] },
    { id:"makkah", name:"Makkah", bn:"মক্কা", colors:["#15120f","#e9c46a","#4a3b22"] },
    { id:"madinah", name:"Madinah", bn:"মদিনা", colors:["#0d3a52","#35b37a","#f3d58a"] }
  ];


  let selected = localStorage.getItem(STORAGE_KEY) || "default";
  if (!themes.some(theme => theme.id === selected)) selected = "default";

  function applyTheme(screen) {
    if (!screen) return;
    screen.dataset.playerTheme = selected;
    screen.querySelectorAll("[data-player-theme-option]").forEach(button => {
      const active = button.dataset.playerThemeOption === selected;
      button.classList.toggle("selected", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  function createPicker(screen) {
    if (!screen || screen.querySelector(".player-theme-trigger")) return;

    const extra = screen.querySelector(".player-extra");
    if (!extra) return;

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "player-theme-trigger";
    trigger.setAttribute("aria-label", "Choose player theme");
    trigger.title = "Player theme";
    trigger.innerHTML = '<span aria-hidden="true">◐</span><small>Theme</small>';
    extra.appendChild(trigger);

    const overlay = document.createElement("div");
    overlay.className = "player-theme-overlay";
    overlay.innerHTML =
      '<section class="player-theme-panel" role="dialog" aria-modal="true" aria-label="অডিও প্লেয়ার থিম নির্বাচন">' +
        '<div class="player-theme-heading"><div><strong>Player Themes</strong><small>আপনার পছন্দের লুক বেছে নিন</small></div><button type="button" class="player-theme-close" aria-label="Close">×</button></div>' +
        '<div class="player-theme-grid"></div>' +
      '</section>';

    const grid = overlay.querySelector(".player-theme-grid");
    themes.forEach(theme => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "player-theme-option";
      button.dataset.playerThemeOption = theme.id;
      button.innerHTML =
        '<span class="player-theme-swatch">' +
          '<i style="background:' + theme.colors[0] + '"></i>' +
          '<i style="background:' + theme.colors[1] + '"></i>' +
          '<i style="background:' + theme.colors[2] + '"></i>' +
        '</span>' +
        '<span class="player-theme-name">' + theme.name + '</span>' +
        '<span class="player-theme-bn">' + theme.bn + '</span>' +
        '<span class="player-theme-check" aria-hidden="true">✓</span>';
      button.addEventListener("click", () => {
        selected = theme.id;
        try { localStorage.setItem(STORAGE_KEY, selected); } catch (_) {}
        applyTheme(screen);
        overlay.classList.remove("open");
        if (typeof window.showToast === "function") {
          window.showToast(theme.bn + " থিম চালু হয়েছে");
        }
      });
      grid.appendChild(button);
    });

    trigger.addEventListener("click", () => overlay.classList.add("open"));
    overlay.querySelector(".player-theme-close").addEventListener("click", () => overlay.classList.remove("open"));
    overlay.addEventListener("click", event => {
      if (event.target === overlay) overlay.classList.remove("open");
    });
    screen.appendChild(overlay);
    applyTheme(screen);
  }

  function scan() {
    const screen = document.getElementById("playerScreen");
    if (screen) {
      createPicker(screen);
      applyTheme(screen);
    }
  }

  const observer = new MutationObserver(records => {
    // Only initialize when the player screen itself is inserted.
    // Ignore its internal UI updates to keep animation/playback smooth.
    const addedPlayer = records.some(record =>
      Array.from(record.addedNodes).some(node =>
        node.nodeType === 1 &&
        (node.id === "playerScreen" || node.querySelector?.("#playerScreen"))
      )
    );
    if (addedPlayer) scan();
  });
  observer.observe(document.body, { childList: true });
  scan();
})();
