(() => {
 'use strict';
 const $=id=>document.getElementById(id),audio=$('mini-audio');let tracks=[],active=0,loaded=false,playAttempt=0;
 const fmt=t=>`${Math.floor((Number.isFinite(t)?t:0)/60)}:${String(Math.floor((Number.isFinite(t)?t:0)%60)).padStart(2,'0')}`;
 function tell(message){$('mini-status').textContent=message;$('mini-status').hidden=!message;}
 function render(){const t=tracks[active];$('mini-track').value=String(active);$('mini-art').src=t.thumbnail||t.artwork;$('mini-art').alt=t.title+' cover';$('radio-full').href='/radio/?track='+encodeURIComponent(t.id);$('mini-seek').value=0;$('mini-time').textContent='0:00';audio.setAttribute('aria-label',t.title);}
 function choose(i,play=false){active=(i+tracks.length)%tracks.length;audio.pause();audio.src=tracks[active].src;loaded=true;render();if(play)start();}
 async function start(){tell('');if(!loaded)choose(active);const attempt=++playAttempt;try{await audio.play();}catch(e){if(e.name==='AbortError'||attempt!==playAttempt)return;tell('Press play to listen. If it still fails, open the Radio section.');}}
 function sync(){const play=!audio.paused;$('mini-play').setAttribute('aria-label',play?'Pause radio':'Play radio');$('mini-play').setAttribute('aria-pressed',String(play));$('mini-play-symbol').hidden=play;$('mini-pause-symbol').hidden=!play;$('radio-bar').classList.toggle('is-playing',play);}
 $('mini-play').onclick=()=>audio.paused?start():audio.pause();$('mini-prev').onclick=()=>choose(active-1,!audio.paused);$('mini-next').onclick=()=>choose(active+1,true);$('mini-track').onchange=e=>choose(Number(e.target.value),!audio.paused);
 for(const name of ['play','pause','ended'])audio.addEventListener(name,sync);audio.addEventListener('ended',()=>choose(active+1,true));audio.addEventListener('error',()=>tell('This track could not load. Try the Radio section.'));
 audio.addEventListener('timeupdate',()=>{const duration=audio.duration;$('mini-time').textContent=fmt(audio.currentTime);$('mini-seek').disabled=!Number.isFinite(duration);$('mini-seek').value=Number.isFinite(duration)?String(Math.round(audio.currentTime/duration*1000)):'0';});$('mini-seek').oninput=e=>{if(Number.isFinite(audio.duration))audio.currentTime=Number(e.target.value)/1000*audio.duration;};
 // Old shared track links continue to open the full radio page.
 function radioPanel(open){$('radio-panel').hidden=!open;$('radio-expand').setAttribute('aria-expanded',String(open));if(open)$('radio-close').focus();}
 $('radio-expand').onclick=()=>radioPanel($('radio-panel').hidden);$('radio-close').onclick=()=>{radioPanel(false);$('radio-expand').focus();};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('radio-panel').hidden)radioPanel(false);});document.addEventListener('click',e=>{if(!$('radio-bar').contains(e.target))radioPanel(false);});
 const fs=$('site-fullscreen'),mapFrame=document.querySelector('.map-frame'),mapOrigin=mapFrame?new URL(mapFrame.src).origin:null;
 function fullscreenState(){const active=!!document.fullscreenElement||document.body.classList.contains('focus-mode');document.body.classList.toggle('site-is-fullscreen',active);fs.setAttribute('aria-pressed',String(active));fs.setAttribute('aria-label',active?'Exit full screen':'Enter full screen');fs.title=active?'Exit full screen':'Full screen';if(mapFrame&&mapOrigin)mapFrame.contentWindow?.postMessage({type:'yoxall:fullscreen-state',active},mapOrigin);}
 async function toggleFullscreen(){if(document.fullscreenElement){await document.exitFullscreen();}else if(document.body.classList.contains('focus-mode'))document.body.classList.remove('focus-mode');else{try{if(!document.documentElement.requestFullscreen)throw Error();await document.documentElement.requestFullscreen();}catch{document.body.classList.add('focus-mode');}}fullscreenState();}
 fs.onclick=toggleFullscreen;document.addEventListener('fullscreenchange',fullscreenState);mapFrame?.addEventListener('load',fullscreenState);
 // Let the trusted map request whole-page full screen, keeping this same audio player in view.
 window.addEventListener('message',e=>{if(!mapFrame||e.source!==mapFrame.contentWindow||e.origin!==mapOrigin)return;if(e.data?.type==='westwatch:host-ready')fullscreenState();else if(e.data?.type==='westwatch:fullscreen-request')toggleFullscreen();});fullscreenState();
 const volume=$('mini-volume'),volumeKey='westwatch.radio.volume.v1';
 function syncVolume(){const level=audio.muted?0:Math.round(audio.volume*100);volume.value=String(level);volume.setAttribute('aria-valuetext',level+' percent');$('mini-volume-value').value=level+'%';}
 let storedVolume=null;try{storedVolume=localStorage.getItem(volumeKey);}catch{}
 const savedVolume=storedVolume===null ? .65 : Number(storedVolume);audio.volume=Number.isFinite(savedVolume)&&savedVolume>=0&&savedVolume<=1?savedVolume:.65;
 volume.addEventListener('input',()=>{audio.muted=false;audio.volume=Number(volume.value)/100;try{localStorage.setItem(volumeKey,String(audio.volume));}catch{}syncVolume();});audio.addEventListener('volumechange',syncVolume);syncVolume();
 const requested=new URLSearchParams(location.search).get('track');if(requested){location.replace('/radio/?track='+encodeURIComponent(requested));return;}
 fetch('/assets/radio-catalogue.json?v=3am-first').then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{tracks=data;if(!Array.isArray(tracks)||!tracks.length)throw Error();$('mini-track').replaceChildren(...tracks.map((t,i)=>{const o=document.createElement('option');o.value=i;o.textContent=String(i+1).padStart(2,'0')+' / '+t.title;return o;}));render();for(const id of ['mini-play','mini-prev','mini-next','mini-track'])$(id).disabled=false;}).catch(()=>tell('Radio catalogue unavailable. Open the Radio section to listen.'));
})();
