(() => {
  "use strict";
  const Yt = window.Capacitor?.registerPlugin?.("YtDownload");
  const mb = bytes => bytes > 0 ? "≈ " + (bytes / 1048576).toFixed(1) + " MB" : "সাইজ অজানা";
  const setStatus = text => {
    const el = document.getElementById("nexaMediaDownloadStatus");
    if (el) el.textContent = text;
  };
  const formatCache = new Map();
  const CACHE_TTL = 5 * 60 * 1000;

  const getFormatsCached = async url => {
    const cached = formatCache.get(url);
    if (cached?.data && Date.now() - cached.time < CACHE_TTL) return cached.data;
    if (cached?.pending) return cached.pending;
    const pending = Yt.getFormats({ url }).then(info => {
      formatCache.set(url, { data: info, time: Date.now() });
      return info;
    }).catch(error => {
      formatCache.delete(url);
      throw error;
    });
    formatCache.set(url, { pending });
    return pending;
  };

  const HISTORY_KEY = "nexaYtDownloadHistory";
  let history = [];
  try { history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch (_) {}
  if (!Array.isArray(history)) history = [];
  history.forEach(item => {
    if (item.status === "downloading" || item.status === "queued") {
      item.status = "paused";
      item.message = "ডাউনলোড থামানো আছে";
    }
  });

  const saveHistory = () => {
    history = history.slice(-25);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch (_) {}
  };
  const renderHistory = () => {
    const root = document.getElementById("nexaYtDownloadHistory");
    if (!root) return;
    root.replaceChildren();
    if (!history.length) {
      const empty = document.createElement("p");
      empty.className = "nexa-yt-history-empty";
      empty.textContent = "এখনো কোনো YouTube ডাউনলোড নেই।";
      root.appendChild(empty);
      return;
    }
    history.slice().reverse().forEach(item => {
      const row = document.createElement("div");
      row.className = "nexa-yt-history-item";
      const info = document.createElement("div");
      info.className = "nexa-yt-history-info";
      const name = document.createElement("strong");
      name.textContent = item.fileName || item.title || ("Download #" + item.id);
      const state = document.createElement("small");
      const percent = Math.max(0, Math.min(100, Math.round(Number(item.progress) || 0)));
      state.textContent = item.status === "downloading"
        ? "ডাউনলোড হচ্ছে… " + percent + "%"
        : (item.message || (item.status === "completed" ? "সম্পন্ন" : item.status === "failed" ? "ব্যর্থ" : item.status === "queued" ? "কিউতে আছে" : "ডাউনলোড হচ্ছে…"));
      info.append(name, state);
      const active = item.status === "downloading" || item.status === "queued";
      if (active || item.status === "paused") {
        if (item.status === "paused") state.textContent = "থামানো আছে • " + percent + "%";
        const track = document.createElement("div");
        track.className = "nexa-yt-progress-track";
        const fill = document.createElement("span");
        fill.className = "nexa-yt-progress-fill";
        fill.style.width = percent + "%";
        track.appendChild(fill);
        info.appendChild(track);
      }
      row.appendChild(info);
      if (active || item.status === "paused") {
        const actions = document.createElement("div");
        actions.className = "nexa-yt-actions";
        const button = (label, run) => {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = label;
          b.onclick = async () => {
            b.disabled = true;
            try { await run(); }
            catch (error) { setStatus(error?.message || "কাজটি করা যায়নি"); b.disabled = false; }
          };
          actions.appendChild(b);
        };
        if (active) button("❚❚ Pause", () => Yt.pauseDownload({ downloadId: item.id }));
        else if (item.request) button("▶ Continue", async () => {
          item.status = "queued";
          item.message = "কিউতে আছে";
          renderHistory();
          try { await Yt.download({ ...item.request, resumeId: item.id }); }
          catch (error) { item.status = "paused"; renderHistory(); throw error; }
        });
        button("✕ Cancel", async () => {
          await Yt.cancelDownload({ downloadId: item.id });
          history = history.filter(entry => entry.id !== item.id);
          saveHistory();
          renderHistory();
        });
        row.appendChild(actions);
      }
      if (item.status === "completed" && item.uri) {
        const open = document.createElement("button");
        open.type = "button";
        open.className = "nexa-yt-open";
        open.textContent = "Open";
        open.onclick = async () => {
          try {
            const ext = (item.fileName || "").split(".").pop().toLowerCase();
            const mime = ext === "mp3" ? "audio/mpeg" : ext === "m4a" ? "audio/mp4" : ext === "mp4" ? "video/mp4" : ext === "webm" ? (item.fileName?.includes(".") ? "video/webm" : "*/*") : "*/*";
            await Yt.openDownloaded({ uri: item.uri, mime });
          } catch (error) { setStatus(error?.message || "ফাইল খোলা যায়নি"); }
        };
        row.appendChild(open);
      }
      root.appendChild(row);
    });
  };

  // Floating progress bar, visible on every page while a download runs.
  const showBar = state => {
    let bar = document.getElementById("nexaDlBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "nexaDlBar";
      bar.innerHTML = "<small></small><i><b></b></i>";
      document.body.appendChild(bar);
    }
    const percent = Math.max(0, Math.min(100, Math.round(Number(state.progress) || 0)));
    const active = state.status === "downloading" || state.status === "queued";
    bar.firstChild.textContent = active
      ? (percent > 0 ? "ডাউনলোড হচ্ছে… " + percent + "%" : "ডাউনলোড প্রস্তুত হচ্ছে…")
      : state.message || "";
    bar.classList.toggle("waiting", active && percent === 0);
    bar.querySelector("b").style.width = (active ? percent : state.status === "completed" ? 100 : 0) + "%";
    clearTimeout(bar.timer);
    if (!active) bar.timer = setTimeout(() => bar.remove(), 4000);
  };

  Yt?.addListener?.("ytDownloadState", state => {
    if (state?.message) setStatus(state.message);
    if (Number.isFinite(state?.progress)) {
      const dialogStatus = document.querySelector("#nexaDownloadDialog .nexa-download-dialog-status");
      if (dialogStatus) dialogStatus.textContent = "ডাউনলোড হচ্ছে… " + Math.max(0, Math.min(100, Math.round(state.progress))) + "%";
    }
    if (state?.downloadId != null) {
      let item = history.find(entry => entry.id === state.downloadId);
      if (!item && state.status === "cancelled") {
        document.getElementById("nexaDlBar")?.remove();
        return;
      }
      if (!item) {
        item = { id: state.downloadId, status: "queued", title: "YouTube ডাউনলোড" };
        history.push(item);
      }
      if (state.status) item.status = state.status;
      if (state.message) item.message = state.message;
      if (item.status === "cancelled") history = history.filter(entry => entry !== item);
      if (Number.isFinite(state.progress) && !(state.status === "downloading" && state.progress === 0)) item.progress = state.progress;
      if (state.fileName) item.fileName = state.fileName;
      if (state.uri) item.uri = state.uri;
      saveHistory();
      renderHistory();
      showBar(state);
    }
  });
  renderHistory();

  window.NexaYtDownload = async url => {
    document.getElementById("nexaDownloadDialog")?.remove();
    const overlay = document.createElement("div");
    overlay.className = "nexa-download-overlay";
    overlay.id = "nexaDownloadDialog";
    overlay.innerHTML = `
      <section class="nexa-download-dialog" role="dialog" aria-modal="true">
        <div class="nexa-download-dialog-head">
          <div class="nexa-download-dialog-icon">⇩</div>
          <button type="button" class="nexa-download-close" aria-label="Close">×</button>
        </div>
        <h2 class="nexa-yt-title">YouTube ভিডিও</h2>
        <p class="nexa-download-dialog-status" role="status">ডাউনলোড অপশন প্রস্তুত হচ্ছে…</p>
        <div class="nexa-yt-list"></div>
        <p class="nexa-download-legal">শুধু নিজের বা ডাউনলোডের অনুমতি থাকা ভিডিও নামান।</p>
      </section>`;
    document.body.appendChild(overlay);

    const status = overlay.querySelector(".nexa-download-dialog-status");
    const list = overlay.querySelector(".nexa-yt-list");
    let listener;
    let closed = false;
    let seconds = 0;
    let stage = "ভিডিওর রেজুলেশন খোঁজা হচ্ছে…";
    const clock = setInterval(() => {
      if (!closed && document.body.contains(overlay)) {
        status.textContent = stage + " (" + (++seconds) + "s)";
      }
    }, 1000);
    const close = () => {
      closed = true;
      clearInterval(clock);
      listener?.remove();
      overlay.remove();
    };
    overlay.querySelector(".nexa-download-close").onclick = close;
    overlay.onclick = event => { if (event.target === overlay) close(); };

    const add = (label, size, height, prominent = false, audioFormat = "m4a", audioQuality = 192) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "nexa-download-start nexa-yt-option" + (prominent ? " nexa-yt-audio-option" : "");
      button.textContent = label + "  •  " + mb(size);
      button.onclick = async () => {
        close();
        setStatus("ডাউনলোড শুরু হচ্ছে… নোটিফিকেশন বারে অগ্রগতি দেখা যাবে।");
        try {
          if (typeof Yt.requestNotificationPermission === "function") {
            try { await Yt.requestNotificationPermission(); } catch (_) { /* In-app progress remains available if notifications are denied. */ }
          }
          const request = { url, height, audioFormat, audioQuality };
          const { downloadId } = await Yt.download(request);
          let item = history.find(entry => entry.id === downloadId);
          if (!item) history.push(item = { id: downloadId, status: "queued", title: "YouTube ডাউনলোড" });
          item.request = request;
          saveHistory();
          renderHistory();
          document.getElementById("nexaYtDownloadHistory")?.scrollIntoView({ behavior: "smooth", block: "center" });
        } catch (error) {
          setStatus(error?.message || "ডাউনলোড শুরু করা যায়নি");
        }
      };
      list.appendChild(button);
      return button;
    };

    try {
      if (!Yt) throw new Error("Android অ্যাপ প্রয়োজন");
      listener = await Yt.addListener("ytStage", data => {
        if (data?.message) stage = data.message;
      });

      // Audio action is available immediately; users need not wait for video metadata.
      const audioHeading = document.createElement("div");
      audioHeading.className = "nexa-yt-section-label";
      audioHeading.textContent = "অডিও";
      list.appendChild(audioHeading);
      const audioButton = add("M4A · Original Quality", 0, 0, true, "m4a", 192);
      add("MP3 · 128 kbps", 0, 0, false, "mp3", 128);
      add("MP3 · 192 kbps", 0, 0, false, "mp3", 192);
      add("MP3 · 320 kbps", 0, 0, false, "mp3", 320);

      const videoHeading = document.createElement("div");
      videoHeading.className = "nexa-yt-section-label";
      videoHeading.textContent = "ভিডিও রেজুলেশন";
      list.appendChild(videoHeading);
      const loading = document.createElement("p");
      loading.className = "nexa-download-dialog-status";
      loading.textContent = "ভিডিওর সাইজ ও রেজুলেশন আনা হচ্ছে…";
      list.appendChild(loading);

      const info = await getFormatsCached(url);
      if (closed || !document.body.contains(overlay)) return;
      overlay.querySelector(".nexa-yt-title").textContent = info.title || "YouTube ভিডিও";
      audioButton.textContent = "M4A · Original Quality  •  " + mb(info.audioSize);
      loading.remove();

      if (Array.isArray(info.formats) && info.formats.length) {
        info.formats.forEach(f => add(f.height + "p ভিডিও", f.size, f.height));
        status.textContent = "অডিও অথবা পছন্দের ভিডিও রেজুলেশন বেছে নিন";
      } else {
        const empty = document.createElement("p");
        empty.className = "nexa-download-dialog-status";
        empty.textContent = "ভিডিও রেজুলেশন পাওয়া যায়নি। অডিও ডাউনলোডের অপশন ব্যবহার করতে পারেন।";
        list.appendChild(empty);
        status.textContent = "অডিও ডাউনলোড প্রস্তুত";
      }
    } catch (error) {
      if (!closed) {
        status.textContent = error?.message || "ভিডিওর তথ্য পাওয়া যায়নি";
        // Audio remains selectable even if the metadata lookup fails.
        audioButtonFallback();
      }
    } finally {
      listener?.remove();
    }

    function audioButtonFallback() {
      if (list.querySelector(".nexa-yt-audio-option")) return;
      const heading = document.createElement("div");
      heading.className = "nexa-yt-section-label";
      heading.textContent = "অডিও";
      list.prepend(heading);
      add("M4A · Original Quality", 0, 0, true, "m4a", 192);
      add("MP3 · 128 kbps", 0, 0, false, "mp3", 128);
      add("MP3 · 192 kbps", 0, 0, false, "mp3", 192);
      add("MP3 · 320 kbps", 0, 0, false, "mp3", 320);
    }
  };
})();
