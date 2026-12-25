(() => {
  "use strict";
  const Yt = window.Capacitor?.registerPlugin?.("YtDownload");
  const mb = bytes => bytes > 0 ? "≈ " + (bytes / 1048576).toFixed(1) + " MB" : "সাইজ অজানা";
  const setStatus = text => {
    const el = document.getElementById("nexaMediaDownloadStatus");
    if (el) el.textContent = text;
  };

  Yt?.addListener?.("ytDownloadState", state => {
    if (state?.message) setStatus(state.message);
    if (Number.isFinite(state?.progress)) {
      const dialogStatus = document.querySelector("#nexaDownloadDialog .nexa-download-dialog-status");
      if (dialogStatus) dialogStatus.textContent = "ডাউনলোড হচ্ছে… " + Math.max(0, Math.min(100, Math.round(state.progress))) + "%";
    }
  });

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
        <p class="nexa-download-dialog-status" role="status">রেজুলেশন খোঁজা হচ্ছে… (প্রথমবার একটু সময় লাগতে পারে)</p>
        <div class="nexa-yt-list"></div>
        <p class="nexa-download-legal">শুধু নিজের বা ডাউনলোডের অনুমতি থাকা ভিডিও নামান।</p>
      </section>`;
    document.body.appendChild(overlay);
    overlay.querySelector(".nexa-download-close").onclick = () => overlay.remove();
    overlay.onclick = event => { if (event.target === overlay) overlay.remove(); };

    const status = overlay.querySelector(".nexa-download-dialog-status");
    const list = overlay.querySelector(".nexa-yt-list");
    let stage = status.textContent;
    let seconds = 0;
    const clock = setInterval(() => { status.textContent = stage + " (" + (++seconds) + "s)"; }, 1000);
    let listener;
    try {
      if (!Yt) throw new Error("Android অ্যাপ প্রয়োজন");
      listener = await Yt.addListener("ytStage", data => { stage = data.message; });
      const info = await Yt.getFormats({ url });
      clearInterval(clock);
      overlay.querySelector(".nexa-yt-title").textContent = info.title || "YouTube ভিডিও";
      status.textContent = "একটি অপশন বাছুন";
      const add = (label, size, height) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "nexa-download-start nexa-yt-option";
        button.textContent = label + "  •  " + mb(size);
        button.onclick = async () => {
          overlay.remove();
          setStatus("ডাউনলোড শুরু হচ্ছে… নোটিফিকেশন বারে অগ্রগতি দেখা যাবে।");
          try {
            await Yt.download({ url, height });
          } catch (error) {
            setStatus(error?.message || "ডাউনলোড শুরু করা যায়নি");
          }
        };
        list.appendChild(button);
      };
      info.formats.forEach(f => add(f.height + "p ভিডিও", f.size, f.height));
      add("শুধু অডিও", info.audioSize, 0);
    } catch (error) {
      clearInterval(clock);
      status.textContent = error?.message || "তথ্য পাওয়া যায়নি";
    } finally {
      clearInterval(clock);
      listener?.remove();
    }
  };
})();
