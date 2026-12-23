"use strict";
/* NEXA PLAYER — IMMERSIVE MUSIC EXPERIENCE */
(() => {
  const audio=document.getElementById("audioPlayer");
  if(!audio)return;
  const KEY="nexaImmersiveExperience";
  let enabled=true,screen=null,stage=null,artObserver=null,raf=0,lastPulse=0;
  try{enabled=localStorage.getItem(KEY)!=="off"}catch(_){}
  const fallback={r:25,g:212,b:123};
  let accent={...fallback};
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function rgb(c){return "rgb("+c.r+","+c.g+","+c.b+")"}
  function setAccent(c){
    accent=c;
    if(!stage)return;
    stage.style.setProperty("--immersive-accent",rgb(c));
    stage.style.setProperty("--immersive-accent-soft","rgba("+c.r+","+c.g+","+c.b+",.25)");
  }
  function sampleArtwork(img){
    if(!img||!img.complete||!img.naturalWidth)return;
    try{
      const canvas=document.createElement("canvas");canvas.width=24;canvas.height=24;
      const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0,24,24);
      const data=ctx.getImageData(0,0,24,24).data;let r=0,g=0,b=0,count=0;
      for(let i=0;i<data.length;i+=16){
        const rr=data[i],gg=data[i+1],bb=data[i+2],max=Math.max(rr,gg,bb),min=Math.min(rr,gg,bb);
        if(data[i+3]<100||max<35||max-min<18)continue;
        r+=rr;g+=gg;b+=bb;count++;
      }
      if(count){const boost=v=>clamp(Math.round(v/count*1.18),65,245);setAccent({r:boost(r),g:boost(g),b:boost(b)})}
    }catch(_){setAccent(fallback)}
  }
  function updateArtwork(){
    if(!stage||!screen)return;
    const img=screen.querySelector(".player-art img");
    const backdrop=stage.querySelector(".nexa-immersive-art");
    if(img&&backdrop){
      const src=img.currentSrc||img.src;
      if(src&&backdrop.src!==src){backdrop.src=src;backdrop.onload=()=>sampleArtwork(backdrop);if(backdrop.complete)sampleArtwork(backdrop)}
    }else if(backdrop){backdrop.removeAttribute("src");setAccent(fallback)}
  }
  function apply(){
    if(!screen||!stage)return;
    screen.classList.toggle("immersive-active",enabled);
    const button=screen.querySelector(".nexa-immersive-trigger");
    if(button){button.classList.toggle("on",enabled);button.setAttribute("aria-pressed",String(enabled));button.innerHTML=enabled?"✦<small>Immersive</small>":"✧<small>Immersive</small>"}
    if(enabled)updateArtwork();
  }
  function init(){
    const found=document.getElementById("playerScreen");
    if(!found||found===screen)return;
    screen=found;
    stage=document.createElement("div");stage.className="nexa-immersive-layer";stage.setAttribute("aria-hidden","true");
    stage.innerHTML='<img class="nexa-immersive-art" alt=""><div class="nexa-immersive-shade"></div><div class="nexa-immersive-orb"></div><div class="nexa-immersive-bars">'+Array.from({length:24},()=>"<i></i>").join("")+"</div>";
    screen.prepend(stage);
    const extra=screen.querySelector(".player-extra");
    if(extra&&!extra.querySelector(".nexa-immersive-trigger")){
      const btn=document.createElement("button");btn.type="button";btn.className="nexa-immersive-trigger";btn.title="Immersive Music Experience";btn.setAttribute("aria-label","Toggle Immersive Music Experience");
      btn.addEventListener("click",()=>{enabled=!enabled;try{localStorage.setItem(KEY,enabled?"on":"off")}catch(_){}apply()});
      extra.appendChild(btn);
    }
    artObserver=new MutationObserver(updateArtwork);
    const art=screen.querySelector(".player-art");if(art)artObserver.observe(art,{childList:true,subtree:true,attributes:true,attributeFilter:["src"]});
    apply();
  }
  function pulse(){
    if(!enabled||!screen||!screen.classList.contains("is-playing"))return;
    const now=performance.now();
    const beat=audio.duration?Math.sin((audio.currentTime%0.72)/0.72*Math.PI*2):Math.sin(now/180);
    const level=.45+Math.max(0,beat)*.55;
    stage?.style.setProperty("--immersive-energy",String(level.toFixed(2)));
    if(now-lastPulse>420){stage?.classList.remove("beat-hit");void stage?.offsetWidth;stage?.classList.add("beat-hit");lastPulse=now}
  }
  audio.addEventListener("timeupdate",pulse);
  audio.addEventListener("play",()=>{if(enabled)pulse()});
  audio.addEventListener("pause",()=>{stage?.style.setProperty("--immersive-energy",".22");stage?.classList.remove("beat-hit")});
  new MutationObserver(records=>{
    if(records.some(record=>Array.from(record.addedNodes).some(n=>n.nodeType===1&&(n.id==="playerScreen"||n.querySelector?.("#playerScreen")))))init();
  }).observe(document.body,{childList:true,subtree:true});
  init();
})();