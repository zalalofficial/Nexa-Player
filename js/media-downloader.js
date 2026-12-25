(() => {
  "use strict";

  const NativeMediaScanner =
    window.Capacitor?.registerPlugin?.("MediaScanner") || null;

  const byId = id => document.getElementById(id);
  const supportedExtensions = /\.(mp3|m4a|aac|wav|ogg|opus|flac|amr|wma|mp4|webm|mkv|mov|m4v|mpeg|mpg|3gp|avi)$/i;

  function isYoutube(url) {
    try {
      const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
      return host === "youtube.com" || host.endsWith(".youtube.com") ||
        host === "youtu.be" || host === "youtube-nocookie.com" ||
        host.endsWith(".youtube-nocookie.com");
    } catch (_) {
      return false;
    }
  }

  function isDirectMedia(url) {
    try {
      const parsed = new URL(url);
      return (parsed.protocol === "https:" || parsed.protocol === "http:") &&
        !!parsed.hostname;
    } catch (_) {
      return false;
    }
  }

  function setStatus(message, error) {
    const status = byId("nexaMediaDownloadStatus");
    if (!status) return;
    status.textContent = message || "";
    status.classList.toggle("is-error", !!error);
  }

  function closeDialog() {
    const dialog = byId("nexaDownloadDialog");
    if (dialog) dialog.remove();
  }

  async function beginDownload(url, button, dialogStatus) {
    if (isYoutube(url)) {
      dialogStatus.textContent = "YouTube লিংক থেকে এখানে ডাউনলোড করা যাবে না। YouTube-এর নিজস্ব Download সুবিধা ব্যবহার করুন।";
      return;
    }
    if (!isDirectMedia(url)) {
      dialogStatus.textContent = "এটি বৈধ HTTP/HTTPS লিংক নয়। সরাসরি মিডিয়া ফাইলের URL দিন।";
      return;
    }
    if (!NativeMediaScanner?.downloadDirectMedia) {
      dialogStatus.textContent = "ডাউনলোডের জন্য Nexa Player-এর Android অ্যাপ প্রয়োজন।";
      return;
    }

    button.disabled = true;
    button.textContent = "Starting…";
    dialogStatus.textContent = "Android Download Manager-এ ডাউনলোড পাঠানো হচ্ছে…";
    try {
      const result = await NativeMediaScanner.downloadDirectMedia({ url });
      const name = result?.fileName || "media file";
      dialogStatus.textContent = "ডাউনলোড শুরু হয়েছে: " + name + "। নোটিফিকেশন বার থেকে অগ্রগতি দেখুন। ফাইল থাকবে Downloads/Nexa Player ফোল্ডারে।";
      setStatus("ডাউনলোড শুরু হয়েছে — নোটিফিকেশন বার দেখুন।");
      button.textContent = "Started";
      button.disabled = true;
    } catch (error) {
      const message = error?.message || "ডাউনলোড শুরু করা যায়নি।";
      dialogStatus.textContent = message;
      setStatus(message, true);
      button.disabled = false;
      button.textContent = "Download";
    }
  }

  function openDialog(rawUrl) {
    closeDialog();
    const url = String(rawUrl || "").trim();
    if (isYoutube(url) && window.NexaYtDownload) {
      window.NexaYtDownload(url);
      return;
    }
    const overlay = document.createElement("div");
    overlay.className = "nexa-download-overlay";
    overlay.id = "nexaDownloadDialog";
    overlay.innerHTML = `
      <section class="nexa-download-dialog" role="dialog" aria-modal="true" aria-labelledby="nexaDownloadDialogTitle">
        <div class="nexa-download-dialog-head">
          <div class="nexa-download-dialog-icon">⇩</div>
          <button type="button" class="nexa-download-close" aria-label="Close">×</button>
        </div>
        <span class="nexa-download-dialog-kicker">NEXA PLAYER DOWNLOAD</span>
        <h2 id="nexaDownloadDialogTitle">Choose media file</h2>
        <p class="nexa-download-dialog-sub">সোর্সে থাকা মূল ফাইলটি ডাউনলোড হবে।</p>
        <div class="nexa-download-source">
          <span class="nexa-download-file-icon">♫ / ▶</span>
          <div><strong>Original media file</strong><small>উৎসে আলাদা রেজুলেশন না থাকলে অন্য সাইজ দেখানো সম্ভব নয়।</small></div>
          <span class="nexa-download-check">✓</span>
        </div>
        <p class="nexa-download-dialog-url"></p>
        <p class="nexa-download-dialog-status" role="status" aria-live="polite"></p>
        <button type="button" class="nexa-download-start">Download original file</button>
        <p class="nexa-download-legal">শুধু সরাসরি ও ডাউনলোডের অনুমতি থাকা মিডিয়া ফাইল। DRM বা সুরক্ষিত স্ট্রিম সমর্থিত নয়।</p>
      </section>`;
    document.body.appendChild(overlay);

    const urlLabel = overlay.querySelector(".nexa-download-dialog-url");
    const status = overlay.querySelector(".nexa-download-dialog-status");
    const button = overlay.querySelector(".nexa-download-start");
    urlLabel.textContent = url;
    if (isYoutube(url)) {
      status.textContent = "এটি YouTube লিংক। YouTube-এর সীমাবদ্ধতা পাশ কাটিয়ে ডাউনলোড করা হবে না; YouTube অ্যাপের নিজস্ব Download অপশন ব্যবহার করুন।";
      button.disabled = true;
      button.textContent = "Not available for YouTube";
    } else if (!isDirectMedia(url)) {
      status.textContent = "লিংকটি যাচাই করা যাচ্ছে না। সরাসরি ফাইল URL দিন; ওয়েবপেজ/স্ট্রিম নিজে থেকে Extract করা হয় না।";
      button.disabled = true;
      button.textContent = "Direct file required";
    } else {
      status.textContent = "লিংকটি Android Download Manager-এ পাঠানো হবে। সার্ভার যে ফাইল সরবরাহ করবে সেটিই নামবে।";
      button.addEventListener("click", () => beginDownload(url, button, status));
    }

    overlay.querySelector(".nexa-download-close").addEventListener("click", closeDialog);
    overlay.addEventListener("click", event => {
      if (event.target === overlay) closeDialog();
    });
    overlay.querySelector(".nexa-download-dialog-url").title = url;
  }

  let sharedUrlRead = null;
  async function receiveSharedUrl() {
    if (!NativeMediaScanner?.getSharedUrl || sharedUrlRead) return sharedUrlRead;
    sharedUrlRead = (async () => {
    try {
      const result = await NativeMediaScanner.getSharedUrl();
      const url = result?.url;
      if (!url) return;
      const input = byId("nexaMediaUrl");
      if (input) input.value = url;
      setStatus("অন্য অ্যাপ থেকে লিংক পাওয়া গেছে।");
      openDialog(url);
    } catch (error) {
      console.warn("Could not receive shared URL:", error);
    } finally {
      sharedUrlRead = null;
    }
    })();
    return sharedUrlRead;
  }

  function init() {
    const input = byId("nexaMediaUrl");
    const continueButton = byId("nexaMediaDownloadBtn");
    if (continueButton && input) {
      continueButton.addEventListener("click", () => {
        const url = input.value.trim();
        if (!url) {
          setStatus("প্রথমে একটি মিডিয়া লিংক দিন।", true);
          input.focus();
          return;
        }
        openDialog(url);
      });
      input.addEventListener("keydown", event => {
        if (event.key === "Enter") continueButton.click();
      });
    }

    window.addEventListener("nexaSharedUrlReceived", receiveSharedUrl);
    receiveSharedUrl();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
