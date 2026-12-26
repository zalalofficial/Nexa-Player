(() => {
  "use strict";
  const plugin = () => window.NexaRingtoneBridge?.getNativePlugin?.();
  const audio = () => window.NexaRingtoneBridge?.getAudioElement?.();
  let decoded = null;
  let currentBlobUrl = "";
  let savedUri = "";
  let selectedName = "Nexa Ringtone";
  let previewAudio = null;
  let previewBuildToken = 0;

  const fmt = value => {
    const n = Math.max(0, Math.floor(Number(value) || 0));
    return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  };
  const escapeHtml = value => String(value || "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));

  function makeWav(buffer, start, end) {
    const sampleRate = 22050;
    const length = Math.max(1, Math.floor((end - start) * sampleRate));
    const offline = new OfflineAudioContext(1, length, sampleRate);
    const source = offline.createBufferSource();
    const mono = offline.createBuffer(1, length, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
    const output = mono.getChannelData(0);
    const offset = Math.floor(start * buffer.sampleRate);
    for (let i = 0; i < length; i++) {
      const sourceIndex = Math.min(buffer.length - 1, offset + Math.floor(i * buffer.sampleRate / sampleRate));
      output[i] = (left[sourceIndex] + right[sourceIndex]) * 0.5;
    }
    source.buffer = mono;
    source.connect(offline.destination);
    source.start(0);
    return offline.startRendering().then(rendered => {
      const samples = rendered.getChannelData(0);
      const bytes = new ArrayBuffer(44 + samples.length * 2);
      const view = new DataView(bytes);
      const write = (offset, value) => {
        for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
      };
      write(0,"RIFF"); view.setUint32(4,36 + samples.length * 2,true);
      write(8,"WAVE"); write(12,"fmt "); view.setUint32(16,16,true);
      view.setUint16(20,1,true); view.setUint16(22,1,true);
      view.setUint32(24,sampleRate,true); view.setUint32(28,sampleRate * 2,true);
      view.setUint16(32,2,true); view.setUint16(34,16,true);
      write(36,"data"); view.setUint32(40,samples.length * 2,true);
      let pos = 44;
      for (let i = 0; i < samples.length; i++, pos += 2) {
        const sample = Math.max(-1, Math.min(1, samples[i]));
        view.setInt16(pos, sample < 0 ? sample * 32768 : sample * 32767, true);
      }
      return new Blob([bytes], {type:"audio/wav"});
    });
  }

  function blobToBase64(blob) {
    return blob.arrayBuffer().then(buffer => {
      const bytes = new Uint8Array(buffer);
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    });
  }

  function openPanel() {
    let panel = document.getElementById("nexaRingtonePanel");
    if (panel) { panel.hidden = false; return; }
    panel = document.createElement("div");
    panel.id = "nexaRingtonePanel";
    panel.className = "nexa-ringtone-overlay";
    panel.innerHTML = `
      <section class="nexa-ringtone-card" role="dialog" aria-modal="true" aria-labelledby="nexaRingtoneHeading">
        <header><div><small>NEXA PLAYER STUDIO</small><h2 id="nexaRingtoneHeading">♫ Ringtone Maker</h2></div><button type="button" data-close aria-label="Close">✕</button></header>
        <p class="nexa-ringtone-track">বর্তমান গান থেকে রিংটোন তৈরি করুন</p>
        <div class="nexa-ringtone-range"><label>শুরুর সময় <b data-start-label>0:00</b></label><input data-start type="range" min="0" max="100" value="0"></div>
        <div class="nexa-ringtone-range"><label>শেষের সময় <b data-end-label>0:30</b></label><input data-end type="range" min="1" max="100" value="30"></div>
        <div class="nexa-ringtone-duration">নির্বাচিত অংশ: <strong data-duration>0:30</strong> <span data-total></span></div>
        <div class="nexa-ringtone-presets">
          <button data-seconds="15">15 sec</button><button data-seconds="30">30 sec</button><button data-seconds="45">45 sec</button><button data-seconds="60">60 sec</button>
        </div>
        <div class="nexa-ringtone-actions"><button data-preview>▶ Preview</button><button data-stop>■ বন্ধ করুন</button><button data-save class="primary">রিংটোন তৈরি ও Save</button></div>
        <button data-set class="nexa-ringtone-set" disabled>ফোনের Default Ringtone হিসেবে Set</button>
        <p class="nexa-ringtone-note" data-status>শুরু ও শেষের সময় ঠিক করে Preview করুন।</p>
      </section>`;
    document.body.appendChild(panel);
    panel.querySelector("[data-close]").addEventListener("click", () => { stopPreview(); panel.hidden = true; });
    panel.addEventListener("click", e => { if (e.target === panel) { stopPreview(); panel.hidden = true; } });
    panel.querySelectorAll("[data-seconds]").forEach(button => button.addEventListener("click", () => {
      if (!decoded) return;
      const start = Number(panel.querySelector("[data-start]").value);
      const seconds = Number(button.dataset.seconds);
      const end = Math.min(decoded.duration, start + seconds);
      panel.querySelector("[data-end]").value = end;
      updateLabels();
    }));
    panel.querySelector("[data-start]").addEventListener("input", updateLabels);
    panel.querySelector("[data-end]").addEventListener("input", updateLabels);
    panel.querySelector("[data-preview]").addEventListener("click", preview);
    panel.querySelector("[data-stop]").addEventListener("click", stopPreview);
    panel.querySelector("[data-save]").addEventListener("click", save);
    panel.querySelector("[data-set]").addEventListener("click", setDefault);
  }

  function updateLabels() {
    const panel = document.getElementById("nexaRingtonePanel");
    if (!panel || !decoded) return;
    const startInput = panel.querySelector("[data-start]");
    const endInput = panel.querySelector("[data-end]");
    let start = Math.max(0, Number(startInput.value));
    let end = Math.min(decoded.duration, Number(endInput.value));
    if (end <= start) end = Math.min(decoded.duration, start + 1);
    startInput.max = Math.max(1, decoded.duration);
    endInput.max = Math.max(1, decoded.duration);
    endInput.min = Math.min(decoded.duration, start + 1);
    endInput.value = end;
    panel.querySelector("[data-start-label]").textContent = fmt(start);
    panel.querySelector("[data-end-label]").textContent = fmt(end);
    panel.querySelector("[data-duration]").textContent = fmt(end - start);
    panel.querySelector("[data-total]").textContent = " / " + fmt(decoded.duration);
  }

  function status(message) {
    const node = document.querySelector("#nexaRingtonePanel [data-status]");
    if (node) node.textContent = message;
  }

  async function loadTrack() {
    const item = window.NexaRingtoneBridge?.getCurrentItem?.();
    const native = plugin();
    if (!item || !item.nativeUri || !native?.getMediaFile) {
      status("ইনস্টল করা Android অ্যাপে স্থানীয় গান চালু করে আবার চেষ্টা করুন।");
      return;
    }
    selectedName = (item.file?.name || "Nexa Ringtone").replace(/\.[^.]+$/, "");
    status("গান প্রস্তুত হচ্ছে…");
    const file = await native.getMediaFile({uri:item.nativeUri});
    const localUrl = window.Capacitor?.convertFileSrc?.(file.path) || file.path;
    const response = await fetch(localUrl);
    if (!response.ok) throw new Error("গানটি পড়া যায়নি");
    const bytes = await response.arrayBuffer();
    const context = new (window.AudioContext || window.webkitAudioContext)();
    try { decoded = await context.decodeAudioData(bytes.slice(0)); }
    finally { await context.close(); }
    const panel = document.getElementById("nexaRingtonePanel");
    panel.querySelector(".nexa-ringtone-track").textContent = selectedName + " • " + fmt(decoded.duration);
    panel.querySelector("[data-start]").value = 0;
    panel.querySelector("[data-end]").value = Math.min(30, decoded.duration);
    updateLabels();
    status("গানের অংশ নির্বাচন করে Preview করুন।");
  }

  function stopPreview() {
    previewBuildToken++;
    if (previewAudio) {
      previewAudio.pause();
      previewAudio.currentTime = 0;
      previewAudio.removeAttribute("src");
      previewAudio.load();
      previewAudio = null;
    }
    const button = document.querySelector("#nexaRingtonePanel [data-preview]");
    if (button) button.textContent = "▶ Preview";
    status("Preview বন্ধ হয়েছে।");
  }

  async function preview() {
    if (!decoded) return;
    if (previewAudio && !previewAudio.paused) { stopPreview(); return; }
    const token = ++previewBuildToken;
    try {
      const panel = document.getElementById("nexaRingtonePanel");
      const start = Number(panel.querySelector("[data-start]").value);
      const end = Number(panel.querySelector("[data-end]").value);
      stopPreview();
      const buildToken = ++previewBuildToken;
      const blob = await makeWav(decoded, start, end);
      if (buildToken !== previewBuildToken || !panel || panel.hidden) return;
      if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
      currentBlobUrl = URL.createObjectURL(blob);
      previewAudio = new Audio(currentBlobUrl);
      previewAudio.addEventListener("ended", () => {
        if (previewAudio) { previewAudio = null; }
        const button = document.querySelector("#nexaRingtonePanel [data-preview]");
        if (button) button.textContent = "▶ Preview";
        status("Preview শেষ হয়েছে।");
      }, {once:true});
      const button = panel.querySelector("[data-preview]");
      button.textContent = "■ Stop Preview";
      document.getElementById("audioPlayer")?.pause();
      await previewAudio.play();
      status("নির্বাচিত অংশ Preview হচ্ছে… Stop চাপলে বন্ধ হবে।");
    } catch (error) {
      stopPreview();
      status("Preview করা যায়নি: " + error.message);
    }
  }

  async function save() {
    const native = plugin();
    if (!decoded || !native?.saveRingtone) {
      status("এই সুবিধার জন্য Nexa Player-এর Android APK প্রয়োজন।");
      return;
    }
    const panel = document.getElementById("nexaRingtonePanel");
    const start = Number(panel.querySelector("[data-start]").value);
    const end = Number(panel.querySelector("[data-end]").value);
    const duration = end - start;
    if (duration < 1 || duration > 60) {
      status("রিংটোনের দৈর্ঘ্য ১ থেকে ৬০ সেকেন্ডের মধ্যে রাখুন।");
      return;
    }
    const button = panel.querySelector("[data-save]");
    button.disabled = true;
    status("রিংটোন তৈরি ও সংরক্ষণ হচ্ছে…");
    try {
      const blob = await makeWav(decoded, start, end);
      const base64 = await blobToBase64(blob);
      const result = await native.saveRingtone({base64,name:selectedName + " Ringtone.wav"});
      savedUri = result.uri;
      panel.querySelector("[data-set]").disabled = false;
      status("রিংটোন Save হয়েছে: Ringtones/Nexa Player");
    } catch (error) { status("Save করা যায়নি: " + (error.message || error)); }
    finally { button.disabled = false; }
  }

  async function setDefault() {
    if (!savedUri) return;
    try {
      const result = await plugin().setDefaultRingtone({uri:savedUri});
      if (result?.permissionRequired) {
        status("Android Settings-এ Nexa Player-এর Modify system settings অনুমতি চালু করে ফিরে এসে আবার Set চাপুন।");
      } else {
        status("সফল! এটি এখন ফোনের Default Ringtone।");
      }
    } catch (error) { status("Default Ringtone সেট করা যায়নি: " + (error.message || error)); }
  }

  document.addEventListener("visibilitychange", () => { if (document.hidden) stopPreview(); });

  function installButton() {
    // The More Controls module moves this button out of .player-extra.
    // Check the whole document to avoid recreating it on every mutation.
    if (document.getElementById("nexaRingtoneBtn")) return;
    const extra = document.querySelector("#playerScreen .player-extra");
    if (!extra) return;
    const button = document.createElement("button");
    button.id = "nexaRingtoneBtn";
    button.type = "button";
    button.title = "Ringtone Maker";
    button.setAttribute("aria-label","Ringtone Maker");
    button.innerHTML = "♬<small>Ringtone</small>";
    button.addEventListener("click", async () => {
      openPanel();
      try { await loadTrack(); }
      catch (error) { status("গান লোড করা যায়নি: " + (error.message || error)); }
    });
    extra.appendChild(button);
  }

  const observer = new MutationObserver(installButton);
  function boot() {
    observer.observe(document.body, { childList: true });
    installButton();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",boot,{once:true});
  else boot();
})();
