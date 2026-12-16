(() => {
 'use strict';
 const $=id=>document.getElementById(id),audio=$('mini-audio');let tracks=[],active=0,loaded=false,playAttempt=0;
 const fmt=t=>`${Math.floor((Number.isFinite(t)?t:0)/60)}:${String(Math.floor((Number.isFinite(t)?t:0)%60)).padStart(2,'0')}`;
 function tell(message){$('mini-status').textContent=message;$('mini-status').hidden=!message;}
 function render(){const t=tracks[active];$('mini-track').value=String(active);if(!$('radio-panel').hidden)$('mini-art').src=t.artwork||t.thumbnail;$('mini-art').alt=t.title+' cover';$('mini-now-title').textContent=t.title;$('radio-expand').title=t.title+' · radio controls';$('radio-full').href='/radio/?track='+encodeURIComponent(t.id);$('mini-seek').value=0;$('mini-time').textContent='0:00';$('mini-duration').textContent=fmt(t.duration);$('mini-seek').disabled=true;audio.setAttribute('aria-label',t.title);}
 function choose(i,play=false){active=(i+tracks.length)%tracks.length;audio.pause();audio.src=tracks[active].src;loaded=true;render();if(play)start();}
 async function start(){window.YoxallMiniWaveform?.activate();tell('');if(!loaded)choose(active);const attempt=++playAttempt;try{await audio.play();}catch(e){if(e.name==='AbortError'||attempt!==playAttempt)return;tell('Press play to listen. If it still fails, open the Radio section.');}}
 function sync(){const play=!audio.paused;$('mini-play').setAttribute('aria-label',play?'Pause radio':'Play radio');$('mini-play').setAttribute('aria-pressed',String(play));$('mini-play-symbol').toggleAttribute('hidden',play);$('mini-pause-symbol').toggleAttribute('hidden',!play);$('radio-bar').classList.toggle('is-playing',play);$('mini-play').title=play?'Pause radio':'Play radio';}
 $('mini-play').onclick=()=>audio.paused?start():audio.pause();$('mini-prev').onclick=()=>choose(active-1,!audio.paused);$('mini-next').onclick=()=>choose(active+1,true);$('mini-track').onchange=e=>choose(Number(e.target.value),!audio.paused);
 for(const name of ['play','playing','pause','ended'])audio.addEventListener(name,sync);audio.addEventListener('ended',()=>choose(active+1,true));audio.addEventListener('error',()=>tell('This track could not load. Try the Radio section.'));
 audio.addEventListener('loadedmetadata',()=>{if(Number.isFinite(audio.duration)){$('mini-duration').textContent=fmt(audio.duration);$('mini-seek').disabled=false;}});
 audio.addEventListener('timeupdate',()=>{const duration=audio.duration;$('mini-time').textContent=fmt(audio.currentTime);$('mini-seek').disabled=!Number.isFinite(duration);$('mini-seek').value=Number.isFinite(duration)?String(Math.round(audio.currentTime/duration*1000)):'0';});$('mini-seek').oninput=e=>{if(Number.isFinite(audio.duration))audio.currentTime=Number(e.target.value)/1000*audio.duration;};
 // Old shared track links continue to open the full radio page.
 function radioPanel(open){if(open)document.body.classList.remove('site-nav-open');$('radio-panel').hidden=!open;$('radio-expand').setAttribute('aria-expanded',String(open));if(open){const t=tracks[active];if(t)$('mini-art').src=t.artwork||t.thumbnail;$('radio-close').focus();}}
 $('radio-expand').onclick=()=>radioPanel($('radio-panel').hidden);$('radio-close').onclick=()=>{radioPanel(false);$('radio-expand').focus();};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('radio-panel').hidden){radioPanel(false);$('radio-expand').focus();}});document.addEventListener('click',e=>{if(!$('radio-bar').contains(e.target))radioPanel(false);});
 const nav=$('site-nav-toggle');if(nav){nav.onclick=()=>{const open=document.body.classList.toggle('site-nav-open');nav.setAttribute('aria-expanded',String(open));nav.setAttribute('aria-label',open?'Close site links':'Open site links');};document.addEventListener('click',e=>{if(!e.target.closest('#site-links,#site-nav-toggle')){document.body.classList.remove('site-nav-open');nav.setAttribute('aria-expanded','false');nav.setAttribute('aria-label','Open site links');}});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('site-nav-open')){nav.focus();document.body.classList.remove('site-nav-open');nav.setAttribute('aria-expanded','false');nav.setAttribute('aria-label','Open site links');}});}
 // A network error can still fire the frame's load event. Wait for Westwatch's own acknowledgement.
 const recovery=$('map-recovery');
 let mapTimer=0;
 function waitForMap(){
  clearTimeout(mapTimer);
  recovery.hidden=true;
  mapTimer=setTimeout(()=>{recovery.hidden=false;},20000);
 }
 const fs=$('site-fullscreen'),mapFrame=document.querySelector('.map-frame'),mapOrigin=mapFrame?new URL(mapFrame.src).origin:null;
 function fullscreenState(){const active=!!document.fullscreenElement||document.body.classList.contains('focus-mode');document.body.classList.toggle('site-is-fullscreen',active);fs.setAttribute('aria-pressed',String(active));fs.setAttribute('aria-label',active?'Exit full screen':'Enter full screen');fs.title=active?'Exit full screen':'Full screen';if(mapFrame&&mapOrigin)mapFrame.contentWindow?.postMessage({type:'yoxall:fullscreen-state',active},mapOrigin);}
 async function toggleFullscreen(){if(document.fullscreenElement){await document.exitFullscreen();}else if(document.body.classList.contains('focus-mode'))document.body.classList.remove('focus-mode');else{try{if(!document.documentElement.requestFullscreen)throw Error();await document.documentElement.requestFullscreen();}catch{document.body.classList.add('focus-mode');}}fullscreenState();}
 if(mapFrame&&recovery){
  waitForMap();
  $('map-retry').onclick=()=>{waitForMap();mapFrame.src=mapFrame.src;mapFrame.focus();};
 }
 fs.onclick=toggleFullscreen;document.addEventListener('fullscreenchange',fullscreenState);mapFrame?.addEventListener('load',fullscreenState);
 // Let the trusted map request whole-page full screen, keeping this same audio player in view.
 window.addEventListener('message',e=>{if(!mapFrame||e.source!==mapFrame.contentWindow||e.origin!==mapOrigin)return;if(e.data?.type==='westwatch:map-dock'){const {right,bottom}=e.data;if(Number.isFinite(right)&&Number.isFinite(bottom)&&right>=0&&right<innerWidth&&bottom>=0&&bottom<innerHeight/2){document.documentElement.style.setProperty('--map-dock-right',right+'px');document.documentElement.style.setProperty('--map-dock-bottom',bottom+'px');}}else if(e.data?.type==='westwatch:host-ready'){clearTimeout(mapTimer);if(recovery)recovery.hidden=true;fullscreenState();}else if(e.data?.type==='westwatch:fullscreen-request')toggleFullscreen();});fullscreenState();
 if(window.setupRadioVolume)window.setupRadioVolume(audio,$('mini-volume'),$('mini-volume-value'));
 else audio.volume=.30;
 const visuals=$('visual-toggle');if(visuals){const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;document.body.classList.toggle('visuals-off',reduced);visuals.setAttribute('aria-pressed',String(!reduced));visuals.textContent=reduced?'Memes off':'Memes on';visuals.onclick=()=>{const on=document.body.classList.contains('visuals-off');document.body.classList.toggle('visuals-off',!on);globalThis.PlannerFMVisuals=on;visuals.setAttribute('aria-pressed',String(on));visuals.textContent=on?'Memes on':'Memes off';};}
 const requested=new URLSearchParams(location.search).get('track');if(requested){location.replace('/radio/?track='+encodeURIComponent(requested));return;}
 fetch('/assets/radio-catalogue.json?v=diary-west-3am').then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{tracks=data;if(!Array.isArray(tracks)||!tracks.length)throw Error();$('mini-track').replaceChildren(...tracks.map((t,i)=>{const o=document.createElement('option');o.value=i;o.textContent=String(i+1).padStart(2,'0')+' / '+t.title;return o;}));render();for(const id of ['mini-play','mini-prev','mini-next','mini-track'])$(id).disabled=false;}).catch(()=>tell('Radio catalogue unavailable. Open the Radio section to listen.'));
})();
