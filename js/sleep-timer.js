(() => {
  "use strict";

  const STORAGE_KEY = "nexaSleepTimerDeadline";
  const audio = document.getElementById("audioPlayer");
  const video = document.getElementById("videoPlayer");
  let deadline = Number(localStorage.getItem(STORAGE_KEY) || 0);
  let modal = null;

  const style = document.createElement("style");
  style.textContent = [
    ".sleep-timer-open{min-height:46px;padding:0 17px;border:1px solid #19d47b55;border-radius:14px;background:#19d47b16;color:var(--text,#f5f8f6);font-weight:700}",
    ".sleep-timer-overlay{position:fixed;inset:0;z-index:10050;display:none;align-items:center;justify-content:center;padding:18px;background:#000b;backdrop-filter:blur(8px)}",
    ".sleep-timer-overlay.open{display:flex}",
    ".sleep-timer-panel{width:min(100%,390px);padding:22px;border:1px solid #ffffff20;border-radius:24px;background:#101a15;color:#f5f8f6;box-shadow:0 24px 80px #000a}",
    ".sleep-timer-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:7px}",
    ".sleep-timer-head h2{font-size:21px}",
    ".sleep-timer-close{width:36px;height:36px;border-radius:11px;background:#ffffff12;color:white;font-size:20px}",
    ".sleep-timer-subtitle{margin-bottom:19px;color:#9aa79f;font-size:13px;line-height:1.5}",
    ".sleep-timer-presets{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}",
    ".sleep-timer-preset{min-height:48px;border:1px solid #ffffff18;border-radius:13px;background:#1a2a21;color:#f5f8f6;font-size:15px;font-weight:700}",
    ".sleep-timer-custom-label{display:block;margin:19px 0 8px;color:#b8c4bc;font-size:13px}",
    ".sleep-timer-custom-row{display:flex;gap:9px}",
    ".sleep-timer-custom-row input{width:0;min-width:0;flex:1;height:47px;padding:0 13px;border:1px solid #ffffff20;border-radius:12px;outline:none;background:#0a120d;color:white;font-size:16px}",
    ".sleep-timer-start{padding:0 16px;border-radius:12px;background:#19d47b;color:#061b10;font-weight:800}",
    ".sleep-timer-status{display:none;margin-top:18px;padding:14px;border:1px solid #19d47b35;border-radius:14px;background:#19d47b12;text-align:center}",
    ".sleep-timer-status.active{display:block}",
    ".sleep-timer-status small{display:block;margin-bottom:5px;color:#a9b7ae}",
    ".sleep-timer-countdown{color:#19d47b;font-size:27px;font-weight:900;font-variant-numeric:tabular-nums}",
    ".sleep-timer-cancel{display:none;width:100%;min-height:44px;margin-top:12px;border:1px solid #ff779255;border-radius:12px;background:#ff779215;color:#ff9aab;font-weight:700}",
    ".sleep-timer-cancel.active{display:block}"
  ].join("\n");
  document.head.appendChild(style);

  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement("div");
    modal.className = "sleep-timer-overlay";
    modal.innerHTML =
      '<section class="sleep-timer-panel" role="dialog" aria-modal="true" aria-labelledby="sleepTimerTitle">' +
        '<div class="sleep-timer-head"><h2 id="sleepTimerTitle">◷ Sleep Timer</h2><button class="sleep-timer-close" type="button" aria-label="Close">×</button></div>' +
        '<p class="sleep-timer-subtitle">নির্দিষ্ট সময় পর গান ও ভিডিও স্বয়ংক্রিয়ভাবে বন্ধ হবে।</p>' +
        '<div class="sleep-timer-presets">' +
          '<button class="sleep-timer-preset" data-minutes="5">5 মিনিট</button>' +
          '<button class="sleep-timer-preset" data-minutes="10">10 মিনিট</button>' +
          '<button class="sleep-timer-preset" data-minutes="15">15 মিনিট</button>' +
          '<button class="sleep-timer-preset" data-minutes="30">30 মিনিট</button>' +
          '<button class="sleep-timer-preset" data-minutes="45">45 মিনিট</button>' +
          '<button class="sleep-timer-preset" data-minutes="60">60 মিনিট</button>' +
        '</div>' +
        '<label class="sleep-timer-custom-label" for="sleepTimerCustom">অথবা নিজের সময় নির্ধারণ করুন (মিনিট)</label>' +
        '<div class="sleep-timer-custom-row"><input id="sleepTimerCustom" type="number" inputmode="numeric" min="1" max="600" placeholder="যেমন ২৫"><button class="sleep-timer-start" type="button">Start</button></div>' +
        '<div class="sleep-timer-status" aria-live="polite"><small>টাইমার শেষ হতে বাকি</small><div class="sleep-timer-countdown">00:00</div></div>' +
        '<button class="sleep-timer-cancel" type="button">টাইমার বাতিল করুন</button>' +
      '</section>';
    document.body.appendChild(modal);

    modal.querySelector(".sleep-timer-close").addEventListener("click", closeModal);
    modal.querySelectorAll("[data-minutes]").forEach(button => {
      button.addEventListener("click", () => startTimer(Number(button.dataset.minutes)));
    });
    modal.querySelector(".sleep-timer-start").addEventListener("click", () => {
      const field = modal.querySelector("#sleepTimerCustom");
      const minutes = Number(field.value);
      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 600) {
        field.focus();
        field.setCustomValidity("১ থেকে ৬০০ মিনিটের মধ্যে সময় দিন");
        field.reportValidity();
        field.setCustomValidity("");
        return;
      }
      startTimer(minutes);
    });
    modal.querySelector(".sleep-timer-cancel").addEventListener("click", cancelTimer);
    modal.addEventListener("click", event => {
      if (event.target === modal) closeModal();
    });
    return modal;
  }

  function formatRemaining(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return hours > 0
      ? String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") + ":" + String(secs).padStart(2, "0")
      : String(minutes).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
  }

  function updateDisplay() {
    const remaining = deadline - Date.now();
    const active = deadline > 0 && remaining > 0;
    if (modal) {
      modal.querySelector(".sleep-timer-status").classList.toggle("active", active);
      modal.querySelector(".sleep-timer-cancel").classList.toggle("active", active);
      modal.querySelector(".sleep-timer-countdown").textContent = formatRemaining(remaining);
    }
    document.querySelectorAll(".sleep-timer-open").forEach(button => {
      button.textContent = active ? "◷ Sleep Timer · " + formatRemaining(remaining) : "◷ Sleep Timer";
    });
  }

  function startTimer(minutes) {
    deadline = Date.now() + minutes * 60000;
    localStorage.setItem(STORAGE_KEY, String(deadline));
    updateDisplay();
    if (typeof window.showToast === "function") window.showToast(minutes + " মিনিটের Sleep Timer চালু হয়েছে");
  }

  function clearTimer() {
    deadline = 0;
    localStorage.removeItem(STORAGE_KEY);
    updateDisplay();
  }

  function cancelTimer() {
    clearTimer();
    if (typeof window.showToast === "function") window.showToast("Sleep Timer বাতিল করা হয়েছে");
  }

  function expireTimer() {
    if (!deadline || Date.now() < deadline) return;
    clearTimer();
    if (audio) audio.pause();
    if (video) video.pause();
    if (typeof window.showToast === "function") window.showToast("Sleep Timer শেষ — প্লেব্যাক বন্ধ করা হয়েছে");
  }

  function checkTimer() {
    if (deadline && Date.now() >= deadline) expireTimer();
    else updateDisplay();
  }

  function openModal() {
    ensureModal().classList.add("open");
    updateDisplay();
  }

  function closeModal() {
    if (modal) modal.classList.remove("open");
  }

  window.NexaSleepTimer = {
    open: openModal,
    close: closeModal,
    cancel: cancelTimer,
    start: startTimer,
    getDeadline: () => deadline
  };

  function addSettingsButton() {
    const actions = document.querySelector(".settings-list + .page-actions");
    if (!actions || actions.querySelector(".sleep-timer-open")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sleep-timer-open";
    button.addEventListener("click", openModal);
    actions.prepend(button);
    updateDisplay();
  }

  const observer = new MutationObserver(addSettingsButton);
  observer.observe(document.body, { childList: true, subtree: true });
  addSettingsButton();

  if (audio) audio.addEventListener("timeupdate", checkTimer);
  if (video) video.addEventListener("timeupdate", checkTimer);
  document.addEventListener("visibilitychange", checkTimer);
  window.addEventListener("focus", checkTimer);
  window.addEventListener("pageshow", checkTimer);
  window.setInterval(checkTimer, 1000);
  checkTimer();
})();