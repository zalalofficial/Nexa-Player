"use strict";
/* Nexa Player — full player options sheet */
(() => {
  const esc = value => String(value || "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const style = document.createElement("style");
  style.textContent = `
    #playerScreen .player-more-backdrop{position:fixed;inset:0;z-index:10039;background:rgba(0,0,0,.52);backdrop-filter:blur(3px)}
    #playerScreen .player-more-menu {
      display:block!important; box-sizing:border-box!important; width:calc(100% - 28px)!important;
      max-width:560px!important; min-width:0!important; margin:0 auto!important;
      position:absolute!important; z-index:10040!important;
      top:auto!important; right:14px!important; left:14px!important;
      bottom:calc(env(safe-area-inset-bottom) + 12px)!important;
      max-height:min(78dvh,720px)!important; overflow:auto!important;
      padding:12px 14px calc(16px + env(safe-area-inset-bottom))!important;
      border:1px solid var(--player-panel-border,rgba(255,255,255,.14))!important;
      border-radius:30px!important;
      background:var(--player-menu-bg,#fdfdfd)!important;
      color:var(--player-menu-text,#101412)!important;
      box-shadow:0 18px 60px #0008!important;
      backdrop-filter:blur(22px)!important;
      -webkit-backdrop-filter:blur(22px)!important;
    }
    #playerScreen .player-more-menu[hidden]{display:none!important}
    #playerScreen .player-more-menu-handle{width:38px;height:4px;margin:0 auto 10px;border-radius:8px;background:rgba(127,127,127,.45)}
    #playerScreen .player-more-menu-head{display:flex;align-items:center;justify-content:space-between;padding:3px 7px 11px;font-size:12px;font-weight:800;letter-spacing:.08em;opacity:.65}
    #playerScreen .player-more-menu-head button{width:32px;height:32px;border:0;border-radius:50%;background:rgba(127,127,127,.12);color:inherit;font-size:20px}
    #playerScreen .player-more-option{display:flex!important;flex-direction:row!important;justify-content:flex-start!important;align-items:center!important;gap:14px!important;width:100%!important;min-height:54px!important;padding:8px 10px!important;border:0!important;border-radius:13px!important;background:transparent!important;color:inherit!important;text-align:left!important;box-shadow:none!important;font-size:15px!important;font-weight:500!important;line-height:1.25!important}
    #playerScreen .player-more-option:active{background:rgba(127,127,127,.14)!important}
    #playerScreen .player-more-option-icon{width:34px;height:34px;flex:0 0 34px;display:grid;place-items:center;border:1px solid rgba(127,127,127,.22);border-radius:50%;font-size:18px}
    #playerScreen .player-more-option-label{display:block!important;flex:1 1 auto!important;min-width:0!important;text-align:left!important;white-space:normal!important}
    #playerScreen .player-more-option-icon{order:0!important}
    #playerScreen .player-more-option-label{order:1!important}
    #playerScreen .player-more-option small{display:block;margin-top:3px;font-size:10px;opacity:.58}
    #playerScreen .player-more-divider{height:1px;margin:7px 5px;background:rgba(127,127,127,.2)}
    #playerScreen #playerMoreBtn{font-size:28px!important}
    #playerScreen .player-more-menu .nexa-eq-trigger,
    #playerScreen .player-more-menu .nexa-immersive-trigger,
    #playerScreen .player-more-menu .nexa-crossfade-trigger,
    #playerScreen .player-more-menu .nexa-audio-trigger,
    #playerScreen .player-more-menu #nexaRingtoneBtn,
    #playerScreen .player-more-menu .nexa-lyrics-trigger{
      display:flex!important;align-items:center!important;justify-content:flex-start!important;
      width:100%!important;height:auto!important;min-height:54px!important;gap:14px!important;
      padding:8px 10px!important;border:0!important;border-radius:13px!important;
      background:transparent!important;color:inherit!important;box-shadow:none!important;
      font-size:0!important;flex-direction:row!important;
    }
    #playerScreen .player-more-menu .nexa-eq-trigger::before,
    #playerScreen .player-more-menu .nexa-immersive-trigger::before,
    #playerScreen .player-more-menu .nexa-crossfade-trigger::before,
    #playerScreen .player-more-menu .nexa-audio-trigger::before,
    #playerScreen .player-more-menu #nexaRingtoneBtn::before{content:"";width:34px;height:34px;flex:0 0 34px;border:1px solid rgba(127,127,127,.22);border-radius:50%;background:currentColor;opacity:.8}
    #playerScreen .player-more-menu button small{font-size:14px!important;font-weight:500!important;letter-spacing:0!important}
    #playerScreen .player-more-menu .nexa-audio-trigger span{display:none!important}
    #playerScreen .player-toolbar-actions .player-theme-trigger{display:grid!important;place-items:center!important;width:40px!important;height:40px!important;flex:0 0 40px!important;padding:0!important;border:0!important;border-radius:50%!important;background:transparent!important;color:var(--player-copy,#fff)!important;box-shadow:none!important}
    #playerScreen .player-toolbar-actions .player-theme-trigger::before{content:none!important;display:none!important;background:none!important}
    #playerScreen .player-toolbar-actions .player-theme-trigger span{display:block!important;font-size:25px!important;line-height:1!important}
    #playerScreen .player-toolbar-actions .player-theme-trigger small{display:none!important}
    #playerScreen .player-extra .nexa-eq-trigger[hidden]{display:none!important}
    #playerScreen .player-toolbar-actions{display:flex!important;align-items:center!important;justify-content:flex-end!important}
    #playerScreen .player-toolbar-actions #playerMoreBtn{order:2!important}
    #playerScreen .player-toolbar-actions .player-theme-trigger{order:1!important}
    @media(prefers-color-scheme:dark){#playerScreen .player-more-menu{--player-menu-bg:#fdfdfd;--player-menu-text:#101412}}
    `;
  document.head.appendChild(style);

  const icons = {
    sleep:"◷", speed:"⏩", ringtone:"♧", album:"◎", artist:"♙",
    edit:"✎", cover:"▧", share:"↗", audio:"♧", remove:"⊖", widget:"▦",
    immersive:"✦", crossfade:"⇄", equalizer:"≋", theme:"◐"
  };
  function currentScreen(){return document.querySelector("#playerScreen")}
  function currentItem(){return window.NexaPlaybackBridge?.getCurrentItem?.()||null}
  function notify(message){if(typeof window.showToast==="function")window.showToast(message);else alert(message)}
  function addOption(menu,id,label,icon,action,sub){
    const b=document.createElement("button");b.type="button";b.className="player-more-option";b.dataset.option=id;
    b.innerHTML='<span class="player-more-option-icon">'+icons[icon]+'</span><span class="player-more-option-label">'+esc(label)+(sub?'<small>'+esc(sub)+'</small>':"")+'</span>';
    b.addEventListener("click",()=>{const owner=menu.closest("#playerScreen");close(owner);try{action()}catch(e){console.warn("Player menu action failed:",e);notify("এই অপশনটি চালু করা যায়নি")}});
    menu.appendChild(b);return b;
  }
  function showInfo(which){
    const item=currentItem();if(!item){notify("কোনো গান চলছে না");return}
    const d=item.details||{};const value=which==="album"?(d.album||"অ্যালবামের তথ্য পাওয়া যায়নি"):(d.artist||"শিল্পীর তথ্য পাওয়া যায়নি");
    notify((which==="album"?"Album: ":"Artist: ")+value);
  }
  function showCover(){
    const screen=currentScreen(),img=screen?.querySelector(".player-art img");
    if(!img?.src){notify("এই গানের অ্যালবাম কভার পাওয়া যায়নি");return}
    const layer=document.createElement("div");layer.className="player-cover-preview";
    layer.style.cssText="position:fixed;inset:0;z-index:10060;display:grid;place-items:center;padding:24px;background:#000e";
    const big=document.createElement("img");big.src=img.currentSrc||img.src;big.alt="Current album cover";big.style.cssText="width:min(88vw,440px);aspect-ratio:1;object-fit:contain;border-radius:18px";
    layer.appendChild(big);layer.addEventListener("click",()=>layer.remove());document.body.appendChild(layer);
  }
  async function shareCurrent(){
    const item=currentItem();if(!item){notify("কোনো গান চলছে না");return}
    const file=item.file;const title=item.details?.title||file?.name||"Nexa Player audio";
    try{
      if(file&&navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({title,text:title,files:[file]});return}
      if(navigator.share){await navigator.share({title,text:title});return}
      await navigator.clipboard?.writeText(title);notify("গানের নাম কপি করা হয়েছে");
    }catch(e){if(e?.name!=="AbortError")notify("শেয়ার করা যায়নি")}
  }
  function editInfo(){
    const item=currentItem();if(!item){notify("কোনো গান চলছে না");return}
    const d=item.details||{};
    const title=prompt("গানের নাম",d.title||item.file?.name||"");if(title===null)return;
    const artist=prompt("শিল্পীর নাম",d.artist||"");if(artist===null)return;
    const album=prompt("অ্যালবামের নাম",d.album||"");if(album===null)return;
    const result=window.NexaPlaybackBridge?.updateCurrentMetadata?.({title,artist,album});
    if(result)notify("গানের তথ্য এই ডিভাইসে আপডেট হয়েছে");else notify("গানের তথ্য আপডেট করা যায়নি");
  }
  function openSleep(){if(window.NexaSleepTimer?.open)window.NexaSleepTimer.open();else notify("Sleep Timer এখনো প্রস্তুত নয়")}
  function changeSpeed(){
    const audio=document.getElementById("audioPlayer");if(!audio)return;
    const rates=[0.75,1,1.25,1.5,1.75,2],i=rates.indexOf(Number(audio.playbackRate)||1),next=rates[(i+1)%rates.length];
    audio.playbackRate=next;notify("Playback speed: "+next+"×");
  }
  function removeFromQueue(){
    const result=window.NexaPlaybackBridge?.removeCurrentFromQueue?.();
    if(!result)notify("Queue থেকে গানটি সরানো যায়নি");
    else notify(result.remaining?"বর্তমান গান Queue থেকে সরানো হয়েছে":"Queue খালি হয়েছে");
  }
  function buildMenu(screen,menu){
    menu.innerHTML="";
    const handle=document.createElement("div");handle.className="player-more-menu-handle";menu.appendChild(handle);
    const head=document.createElement("div");head.className="player-more-menu-head";head.innerHTML='<span>PLAYER OPTIONS</span><button type="button" aria-label="Close">×</button>';
    head.querySelector("button").onclick=()=>close(screen);menu.appendChild(head);
    addOption(menu,"sleep","Sleep timer","sleep",openSleep);
    addOption(menu,"speed","Playback speed","speed",changeSpeed);
    addOption(menu,"ringtone","Ringtone editor","ringtone",()=>{const b=screen.querySelector("#nexaRingtoneBtn");if(b)b.click();else notify("Ringtone Editor এখনো প্রস্তুত নয়")});
    addOption(menu,"album","Album","album",()=>showInfo("album"));
    addOption(menu,"artist","Artist","artist",()=>showInfo("artist"));
    addOption(menu,"edit","Edit song info","edit",editInfo);
    addOption(menu,"cover","Current album cover","cover",showCover);
    addOption(menu,"share","Share","share",shareCurrent);
    addOption(menu,"audio","Earphones","audio",()=>window.NexaAudioDevices?.open?.()||notify("Audio device control লোড হচ্ছে"));
    addOption(menu,"remove","Remove from queue","remove",removeFromQueue);
    addOption(menu,"widget","Home screen widget","widget",()=>notify("ফোনের Home Screen-এ খালি জায়গায় long-press করে Widgets → Nexa Player নির্বাচন করুন"));
    const divider=document.createElement("div");divider.className="player-more-divider";menu.appendChild(divider);
    const dynamic=[
      [".nexa-eq-trigger","Equalizer","equalizer","Tune bass, mids and treble"],
      [".nexa-immersive-trigger","Immersive","immersive","Artwork-reactive visual ambience"],
      [".nexa-crossfade-trigger","Crossfade & Gapless","crossfade","Fade between tracks automatically"]
    ];
    for(const [selector,label,icon,sub] of dynamic){
      const button=screen.querySelector(selector);
      if(!button||menu.contains(button)||button.dataset.menuMoved==="1")continue;
      button.dataset.menuMoved="1";
      const row=document.createElement("button");row.type="button";row.className="player-more-option";
      row.innerHTML='<span class="player-more-option-icon">'+icons[icon]+'</span><span class="player-more-option-label">'+esc(label)+'<small>'+esc(sub)+'</small></span>';
      row.addEventListener("click",()=>{close(screen);button.click()});
      menu.appendChild(row);
    }
  }
  function close(screen){const menu=screen?.querySelector("#playerMoreMenu"),backdrop=screen?.querySelector(".player-more-backdrop"),trigger=screen?.querySelector("#playerMoreBtn");if(menu)menu.hidden=true;if(backdrop)backdrop.hidden=true;if(trigger)trigger.setAttribute("aria-expanded","false")}
  function setup(screen){
    if(!screen||screen.dataset.moreControlsReady==="2")return;
    const top=screen.querySelector(".player-top");if(!top||!screen.querySelector(".player-extra")||!screen.querySelector("#queueBtn"))return;
    screen.dataset.moreControlsReady="2";
    const actions=top.querySelector(".player-toolbar-actions")||top;
    const themeButton=screen.querySelector(".player-theme-trigger");
    if(themeButton&&themeButton.parentElement!==actions)actions.appendChild(themeButton);
    const eqButton=screen.querySelector(".nexa-eq-trigger");
    if(eqButton){eqButton.hidden=true;eqButton.setAttribute("aria-hidden","true");}
    const trigger=document.createElement("button");trigger.type="button";trigger.id="playerMoreBtn";trigger.setAttribute("aria-label","More player options");trigger.setAttribute("aria-expanded","false");trigger.title="More options";trigger.textContent="⋮";actions.appendChild(trigger);
    const backdrop=document.createElement("div");backdrop.className="player-more-backdrop";backdrop.hidden=true;backdrop.addEventListener("click",()=>close(screen));screen.appendChild(backdrop);
    const menu=document.createElement("div");menu.className="player-more-menu";menu.id="playerMoreMenu";menu.hidden=true;screen.appendChild(menu);
    const refresh=()=>{
      const toolbar=screen.querySelector(".player-toolbar-actions")||top;
      const theme=screen.querySelector(".player-theme-trigger");
      if(theme&&theme.parentElement!==toolbar)toolbar.insertBefore(theme,trigger);
      const equalizer=screen.querySelector(".nexa-eq-trigger");
      if(equalizer){equalizer.hidden=true;equalizer.setAttribute("aria-hidden","true");}
      buildMenu(screen,menu);
    };
    refresh();
    trigger.addEventListener("click",e=>{e.stopPropagation();const opening=menu.hidden;if(opening)refresh();menu.hidden=!opening;backdrop.hidden=!opening;trigger.setAttribute("aria-expanded",String(opening))});
    menu.addEventListener("click",e=>{if(e.target.closest("button")&&!e.target.closest(".player-more-menu-head")){if(!e.target.closest(".player-more-option"))close(screen)}});
    document.addEventListener("click",e=>{if(!menu.hidden&&!menu.contains(e.target)&&e.target!==trigger)close(screen)});
    document.addEventListener("keydown",e=>{if(e.key==="Escape")close(screen)});
    new MutationObserver(refresh).observe(screen.querySelector(".player-extra"),{childList:true});
  }
  const observer=new MutationObserver(()=>{const screen=currentScreen();if(screen)setup(screen)});
  if(document.body)observer.observe(document.body,{childList:true,subtree:true});
  setup(currentScreen());
})();