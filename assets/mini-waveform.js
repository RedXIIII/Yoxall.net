/* Real time-domain audio; adaptive display gain never changes audible volume. */
(() => {
 'use strict';
 const audio=document.getElementById('mini-audio'),canvas=document.getElementById('mini-waveform');if(!audio||!canvas)return;
 let paint;try{paint=canvas.getContext('2d');}catch{}if(!paint)return;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');let context,source,analyser,wave,starting=false,unavailable=false,frame=0,last=0,width=96,height=28,displayGain=3;
 const canDraw=()=>!!analyser&&!motion.matches&&!document.hidden&&!audio.paused&&!audio.ended&&!audio.muted&&audio.volume>0;
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;}
 function baseline(){paint.clearRect(0,0,width,height);paint.strokeStyle='#6ab88940';paint.lineWidth=1;paint.beginPath();paint.moveTo(0,height/2);paint.lineTo(width,height/2);paint.stroke();canvas.dataset.signal='idle';}
 function resize(){const r=canvas.getBoundingClientRect();width=Math.max(1,r.width||96);height=Math.max(1,r.height||28);const ratio=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);paint.setTransform(ratio,0,0,ratio,0,0);baseline();}
 function draw(now){frame=0;if(!canDraw()){baseline();return;}if(now-last>=42){last=now;try{analyser.getByteTimeDomainData(wave);}catch{unavailable=true;stop();baseline();return;}let centre=0;for(const sample of wave)centre+=sample;centre/=wave.length;let peak=0;for(const sample of wave)peak=Math.max(peak,Math.abs(sample-centre)/128);const target=peak>0?Math.max(3,Math.min(24,.72/peak)):3;displayGain+=(target-displayGain)*(target<displayGain?.55:.18);baseline();paint.strokeStyle='#b9ffdc';paint.lineWidth=1.7;paint.beginPath();for(let i=0;i<wave.length;i+=4){const x=i/(wave.length-1)*width,y=height/2+Math.tanh((wave[i]-centre)/128*displayGain)*height*.44;if(i===0)paint.moveTo(x,y);else paint.lineTo(x,y);}paint.stroke();canvas.dataset.signal='live';}frame=requestAnimationFrame(draw);}
 function refresh(){stop();if(canDraw()&&!unavailable)frame=requestAnimationFrame(draw);else baseline();}
 function connect(){if(source||unavailable){refresh();return;}try{
  // Keep audible output direct; failure of the optional analyser cannot break playback.
  source=context.createMediaElementSource(audio);source.connect(context.destination);
  try{analyser=context.createAnalyser();analyser.fftSize=1024;wave=new Uint8Array(analyser.fftSize);source.connect(analyser);}catch{analyser=null;unavailable=true;}
 }catch{unavailable=true;}refresh();}
 function activate(){if(unavailable||motion.matches||starting)return;const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio){unavailable=true;return;}try{context||=new Audio();if(context.state==='running'){connect();return;}starting=true;Promise.resolve(context.resume()).then(()=>{starting=false;if(context.state==='running')connect();}).catch(()=>{starting=false;baseline();});}catch{starting=false;unavailable=true;baseline();}}
 for(const event of ['playing','pause','ended','emptied','error','volumechange'])audio.addEventListener(event,refresh);document.addEventListener('visibilitychange',refresh);motion.addEventListener?.('change',refresh);window.addEventListener('resize',resize);if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe(canvas);resize();
 window.YoxallMiniWaveform={activate};
})();
