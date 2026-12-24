"use strict";
(() => {
 const native=()=>window.NexaNativeMediaScanner||window.Capacitor?.Plugins?.MediaScanner;
 let panel=null,refreshTimer=0;
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const iconFor=t=>/bluetooth|headset|LE audio/i.test(t)?"🎧":/USB/i.test(t)?"🔌":/speaker/i.test(t)?"🔊":/HDMI/i.test(t)?"📺":"🎵";
 async function readInfo(){
  const p=native();if(!p?.getAudioOutputInfo)return{activeName:"Preview mode",outputs:[],volume:0,maxVolume:0,preview:true};
  return await p.getAudioOutputInfo();
 }
 async function render(){
  if(!panel)return;
  const list=panel.querySelector(".nexa-audio-device-list"),status=panel.querySelector(".nexa-audio-active"),slider=panel.querySelector("#nexaSystemVolume"),value=panel.querySelector("#nexaSystemVolumeValue");
  try{
   const info=await readInfo();
   if(status)status.textContent=info.activeName||"Unknown output";
   if(list){
    const devices=info.outputs||[];
    list.innerHTML=devices.length?devices.map(d=>'<div class="nexa-audio-device"><span class="nexa-audio-device-icon">'+iconFor(d.type)+'</span><span><b>'+esc(d.name)+'</b><small>'+esc(d.type)+'</small></span>'+(d.active?'<em>Connected</em>':'')+'</div>').join(""):'<div class="nexa-audio-empty">এই মুহূর্তে কোনো অডিও আউটপুট পাওয়া যায়নি।</div>';
   }
   if(slider&&document.activeElement!==slider){slider.max=info.maxVolume||15;slider.value=info.volume||0}
   if(value)value.textContent=(info.volume??0)+" / "+(info.maxVolume??0);
  }catch(e){if(list)list.innerHTML='<div class="nexa-audio-empty">Audio device তথ্য পাওয়া যায়নি। Android অ্যাপে পরীক্ষা করো।</div>';console.warn("Audio output info:",e)}
 }
 async function open(){
  if(!panel){
   panel=document.createElement("section");panel.className="nexa-audio-panel";panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");
   panel.innerHTML='<div class="nexa-audio-backdrop" data-audio-close></div><div class="nexa-audio-sheet"><div class="nexa-audio-head"><div><small>DEVICE CONNECTION</small><h3>Bluetooth & Audio</h3></div><button type="button" data-audio-close aria-label="Close">×</button></div><div class="nexa-audio-current"><small>ACTIVE OUTPUT</small><b class="nexa-audio-active">Checking…</b></div><div class="nexa-audio-section-title">Available audio outputs</div><div class="nexa-audio-device-list"><div class="nexa-audio-empty">Loading devices…</div></div><button type="button" class="nexa-audio-route" id="nexaOpenOutput">⇄ &nbsp; Change audio output</button><button type="button" class="nexa-audio-bluetooth" id="nexaOpenBluetooth">⌁ &nbsp; Pair / manage Bluetooth devices</button><div class="nexa-audio-volume"><div><b>Media volume</b><strong id="nexaSystemVolumeValue">—</strong></div><input id="nexaSystemVolume" type="range" min="0" max="15" value="0"></div><p class="nexa-audio-note">ডিভাইস নির্বাচন ও Bluetooth pairing Android-এর নিজস্ব সেটিংস দ্বারা নিয়ন্ত্রিত। ফোনের Volume Key দিয়েও মিডিয়া ভলিউম পরিবর্তন করা যাবে।</p></div>';
   panel.querySelectorAll("[data-audio-close]").forEach(x=>x.addEventListener("click",close));
   panel.querySelector("#nexaOpenOutput").addEventListener("click",async()=>{try{const p=native();if(p?.showAudioOutputSwitcher)await p.showAudioOutputSwitcher();else alert("Android অ্যাপে এই সুবিধা পাওয়া যাবে।")}catch(e){console.warn(e)}});
   panel.querySelector("#nexaOpenBluetooth").addEventListener("click",async()=>{try{const p=native();if(p?.openBluetoothSettings)await p.openBluetoothSettings();else alert("Bluetooth pairing শুধু Android অ্যাপে পাওয়া যাবে।")}catch(e){console.warn(e)}});
   panel.querySelector("#nexaSystemVolume").addEventListener("input",async e=>{const p=native();if(!p?.setMusicStreamVolume)return;try{const r=await p.setMusicStreamVolume({value:Number(e.target.value)});panel.querySelector("#nexaSystemVolumeValue").textContent=r.volume+" / "+r.maxVolume}catch(err){console.warn("Volume change failed:",err)}});
   document.body.appendChild(panel);
  }
  panel.classList.add("open");await render();clearInterval(refreshTimer);refreshTimer=setInterval(()=>{if(panel?.classList.contains("open"))render()},2500);
 }
 function close(){panel?.classList.remove("open");clearInterval(refreshTimer)}
 function attach(){const screen=document.querySelector("#playerScreen"),extra=screen?.querySelector(".player-extra");if(!screen||!extra||screen.querySelector(".nexa-audio-trigger"))return;const b=document.createElement("button");b.type="button";b.className="nexa-audio-trigger";b.title="Bluetooth & Audio Device Control";b.setAttribute("aria-label","Bluetooth and Audio Device Control");b.innerHTML="<span>🎧</span><small>Audio</small>";b.addEventListener("click",open);extra.appendChild(b)}
 new MutationObserver(attach).observe(document.body, { childList: true });attach();
 window.NexaAudioDevices={open,refresh:render};
})();