"use strict";
(() => {
  const audio=document.getElementById("audioPlayer"); if(!audio)return;
  const KEY="nexaAdvancedEqualizer", F=[31,62,125,250,500,1000,2000,4000,8000,16000];
  const P={Flat:[0,0,0,0,0,0,0,0,0,0],Pop:[-1,2,4,4,1,-1,0,2,2,1],Rock:[5,4,3,1,-1,1,3,4,5,4],Classical:[4,3,2,1,-1,-1,0,2,3,4],Jazz:[3,2,1,2,-1,-1,0,2,3,4],Vocal:[-3,-2,-1,2,4,4,3,1,0,-1],"Bass Boost":[7,6,5,3,1,0,0,0,1,1],Acoustic:[3,2,1,2,1,1,2,3,3,2]};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function read(){try{const x=JSON.parse(localStorage.getItem(KEY)||"null");return x?{enabled:x.enabled!==false,preset:P[x.preset]?x.preset:"Custom",preamp:clamp(Number(x.preamp)||0,-6,6),bands:F.map((_,i)=>clamp(Number(x.bands?.[i])||0,-12,12))}:{enabled:true,preset:"Flat",preamp:0,bands:P.Flat.slice()}}catch(_){return{enabled:true,preset:"Flat",preamp:0,bands:P.Flat.slice()}}}
  let s=read(),ctx=null,source=null,gain=null,filters=[],ready=false,panel=null;
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch(_){}};
  function apply(){if(!ready)return;const t=ctx.currentTime;gain.gain.setTargetAtTime(s.enabled?Math.pow(10,s.preamp/20):1,t,.025);filters.forEach((n,i)=>n.gain.setTargetAtTime(s.enabled?s.bands[i]:0,t,.025))}
  function initGraph(){
    if(ready)return true;const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;
    try{ctx=new C();source=ctx.createMediaElementSource(audio);gain=ctx.createGain();filters=F.map((hz,i)=>{const n=ctx.createBiquadFilter();n.type="peaking";n.frequency.value=hz;n.Q.value=1.15;n.gain.value=s.bands[i];return n});source.connect(gain);const secondary=document.getElementById('nexaCrossfadeDeck');if(secondary){try{secondarySource=ctx.createMediaElementSource(secondary);secondarySource.connect(gain)}catch(e){console.warn('Secondary EQ source unavailable:',e)}}let prev=gain;filters.forEach(n=>{prev.connect(n);prev=n});prev.connect(ctx.destination);ready=true;apply();return true}
    catch(e){console.warn("Nexa EQ init failed",e);try{if(source&&ctx)source.connect(ctx.destination)}catch(_){}return false}
  }
  const freq=n=>n>=1000?(n/1000)+"k":String(n);
  function update(){
    if(!panel)return;
    panel.querySelector("#nexaEqEnabled").checked=s.enabled;
    panel.querySelector("#nexaEqPreamp").value=s.preamp;
    panel.querySelector("#nexaEqPreampValue").textContent=s.preamp+" dB";
    panel.querySelectorAll("[data-eq-band]").forEach(el=>{const i=+el.dataset.eqBand,v=s.bands[i];el.value=v;panel.querySelector('[data-eq-value="'+i+'"]').textContent=(v>0?"+":"")+v+" dB"});
    panel.querySelector("#nexaEqPreset").value=P[s.preset]?s.preset:"Custom";
    panel.querySelector(".nexa-eq-power").classList.toggle("is-off",!s.enabled);
  }
  function close(){panel?.classList.remove("is-open")}
  function build(){
    if(panel)return panel;
    panel=document.createElement("section");panel.className="nexa-eq-panel";panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-label","Advanced audio equalizer");
    const bands=F.map((hz,i)=>'<label class="nexa-eq-band"><span class="nexa-eq-band-value" data-eq-value="'+i+'">0 dB</span><input type="range" min="-12" max="12" step="1" value="'+s.bands[i]+'" data-eq-band="'+i+'" aria-label="'+hz+' hertz"><span class="nexa-eq-frequency">'+freq(hz)+'</span></label>').join("");
    panel.innerHTML='<div class="nexa-eq-backdrop" data-eq-close></div><div class="nexa-eq-sheet"><div class="nexa-eq-heading"><div><small>PERSONAL SOUND</small><h3>Advanced Equalizer</h3></div><button type="button" class="nexa-eq-close" data-eq-close aria-label="Close equalizer">×</button></div><div class="nexa-eq-toolbar"><label class="nexa-eq-power"><input type="checkbox" id="nexaEqEnabled" checked><span></span><b>EQ ON</b></label><select id="nexaEqPreset" aria-label="Equalizer preset">'+Object.keys(P).map(n=>'<option value="'+n+'">'+n+'</option>').join("")+'<option value="Custom">Custom</option></select></div><div class="nexa-eq-bands">'+bands+'</div><div class="nexa-eq-preamp"><div><strong>Preamp</strong><span id="nexaEqPreampValue">0 dB</span></div><input type="range" id="nexaEqPreamp" min="-6" max="6" step="1" value="'+s.preamp+'" aria-label="Preamp"></div><div class="nexa-eq-footer"><span>10-BAND • -12 TO +12 dB</span><button type="button" id="nexaEqReset">Reset to Flat</button></div><p class="nexa-eq-note" id="nexaEqNote">শুধু অডিও প্লেব্যাকে কাজ করবে।</p></div>';
    panel.querySelectorAll("[data-eq-close]").forEach(x=>x.addEventListener("click",close));
    panel.querySelector("#nexaEqEnabled").addEventListener("change",e=>{s.enabled=e.target.checked;apply();save();update()});
    panel.querySelector("#nexaEqPreset").addEventListener("change",e=>{if(P[e.target.value]){s.preset=e.target.value;s.bands=P[s.preset].slice();s.preamp=0;update();apply();save()}});
    panel.querySelectorAll("[data-eq-band]").forEach(el=>el.addEventListener("input",()=>{const i=+el.dataset.eqBand;s.bands[i]=+el.value;s.preset="Custom";update();apply();save()}));
    panel.querySelector("#nexaEqPreamp").addEventListener("input",e=>{s.preamp=+e.target.value;update();apply();save()});
    panel.querySelector("#nexaEqReset").addEventListener("click",()=>{s.preset="Flat";s.bands=P.Flat.slice();s.preamp=0;s.enabled=true;update();apply();save()});
    panel.addEventListener("keydown",e=>{if(e.key==="Escape")close()});return panel;
  }
  async function open(){
    const screen=document.getElementById("playerScreen");if(!screen)return;
    const el=build();if(!el.isConnected)screen.appendChild(el);el.classList.add("is-open");update();
    if(!initGraph()){el.querySelector("#nexaEqNote").textContent="এই ডিভাইসের Web Audio সমর্থিত নয়; সাধারণ অডিও প্লেব্যাক চলবে।";return}
    el.querySelector("#nexaEqNote").textContent="ইকুয়ালাইজার সক্রিয় — পরিবর্তনগুলো সঙ্গে সঙ্গে শোনা যাবে।";
    try{if(ctx.state==="suspended")await ctx.resume()}catch(e){console.warn("EQ resume failed",e)}apply();
  }
  function attach(){const screen=document.querySelector("#playerScreen"),extra=screen?.querySelector(".player-extra");if(!screen||!extra||screen.querySelector(".nexa-eq-trigger"))return;const b=document.createElement("button");b.type="button";b.className="nexa-eq-trigger";b.title="Advanced Equalizer";b.setAttribute("aria-label","Advanced Equalizer");b.innerHTML="<span>♫</span><small>EQ</small>";b.addEventListener("click",open);extra.appendChild(b)}
  audio.addEventListener("play",()=>{if(ctx&&ctx.state==="suspended")ctx.resume().catch(e=>console.warn("EQ resume failed",e))});
  new MutationObserver(attach).observe(document.body,{childList:true});attach();
})();