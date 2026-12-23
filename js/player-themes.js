(() => {
  "use strict";

  const STORAGE_KEY = "nexaAudioPlayerTheme";
  const themes = [
    { id: "emerald", name: "Emerald", bn: "এমারেল্ড", colors: ["#0b1711", "#1bd889", "#174d35"] },
    { id: "ocean", name: "Ocean Blue", bn: "ওশান ব্লু", colors: ["#081321", "#54b7ff", "#17466e"] },
    { id: "violet", name: "Royal Violet", bn: "রয়্যাল ভায়োলেট", colors: ["#160f25", "#bd91ff", "#54327e"] },
    { id: "sunset", name: "Sunset", bn: "সানসেট", colors: ["#241018", "#ff9b68", "#813d38"] },
    { id: "rose", name: "Rose", bn: "রোজ", colors: ["#24111d", "#ff83b5", "#71304f"] },
    { id: "midnight", name: "Midnight", bn: "মিডনাইট", colors: ["#10131c", "#b9c7e8", "#39445f"] },
    { id: "mono", name: "Monochrome", bn: "মনোক্রোম", colors: ["#111111", "#f0f0f0", "#555555"] }
  ];

  let selected = localStorage.getItem(STORAGE_KEY) || "emerald";
  if (!themes.some(theme => theme.id === selected)) selected = "emerald";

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

  const observer = new MutationObserver(scan);
  observer.observe(document.body, { childList: true, subtree: true });
  scan();
})();
