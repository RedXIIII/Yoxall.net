const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(__dirname+'/assets/mini-waveform.js','utf8'),tick=()=>new Promise(r=>setImmediate(r));
function emitter(){return {events:{},addEventListener(name,fn){(this.events[name]||=[]).push(fn);},emit(name){for(const fn of this.events[name]||[])fn();}};}
function fixture({supported=true,reduced=false,resumeFails=false,analyserFails=false,readFails=false,amplitude=64}={}){
 const audio=Object.assign(emitter(),{paused:true,ended:false,muted:false,volume:.65});audio.play=audio.pause=()=>{throw Error('Waveform changed music playback');};
 const points=[],paint={clearRect(){},beginPath(){},moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},stroke(){},setTransform(){}};
 const canvas={dataset:{},getContext:()=>paint,getBoundingClientRect:()=>({width:96,height:28})},document=Object.assign(emitter(),{hidden:false,getElementById:id=>id==='mini-audio'?audio:id==='mini-waveform'?canvas:null}),motion=Object.assign(emitter(),{matches:reduced});
 const frames=new Map(),contexts=[];let serial=0,sources=0,reads=0;
 class AudioContext{
  constructor(){this.state='suspended';this.destination={type:'destination'};this.connections=[];contexts.push(this);}
  async resume(){if(resumeFails)throw Error('Not activated');this.state='running';}
  createMediaElementSource(element){assert.equal(element,audio);sources++;return {connect:target=>this.connections.push(target)};}
  createAnalyser(){if(analyserFails)throw Error('Unavailable');return {fftSize:0,getByteTimeDomainData(array){reads++;if(readFails)throw Error('Unavailable');for(let i=0;i<array.length;i++)array[i]=128+(i%16<8?amplitude:-amplitude);}};}
 }
 const window=Object.assign(emitter(),{devicePixelRatio:3,...(supported?{AudioContext}:{})});
 vm.runInNewContext(code,{window,document,matchMedia:()=>motion,Uint8Array,Promise,requestAnimationFrame:fn=>{const id=++serial;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)});
 return {audio,canvas,document,motion,window,frames,contexts,points,api:window.YoxallMiniWaveform,get sources(){return sources;},get reads(){return reads;},step(time){const [id,fn]=[...frames][0];frames.delete(id);fn(time);}};
}
(async()=>{
 const h=fixture();assert.equal(h.contexts.length,0);assert.equal(h.canvas.width,192);h.api.activate();await tick();assert.equal(h.sources,1);assert.equal(h.contexts[0].connections.filter(x=>x===h.contexts[0].destination).length,1);
 h.audio.paused=false;h.audio.emit('playing');h.points.length=0;h.step(100);assert.equal(h.reads,1);assert.equal(h.canvas.dataset.signal,'live');assert(h.points.some(([,y])=>y!==14));h.step(110);assert.equal(h.reads,1,'small canvas redraws at most about 24 fps');h.step(150);assert.equal(h.reads,2);
 h.audio.paused=true;h.audio.emit('pause');assert.equal(h.frames.size,0);assert.equal(h.canvas.dataset.signal,'idle');h.api.activate();await tick();assert.equal(h.sources,1,'one source across track changes');
 h.audio.paused=false;h.audio.emit('playing');h.document.hidden=true;h.document.emit('visibilitychange');assert.equal(h.frames.size,0);h.document.hidden=false;h.document.emit('visibilitychange');assert(h.frames.size);h.audio.muted=true;h.audio.emit('volumechange');assert.equal(h.frames.size,0);
 for(const options of [{supported:false},{reduced:true},{resumeFails:true}]){const f=fixture(options);f.api.activate();await tick();assert.equal(f.sources,0);assert.equal(f.audio.paused,true);}
 const f=fixture({analyserFails:true});f.api.activate();await tick();assert.equal(f.contexts[0].connections[0],f.contexts[0].destination,'analyser failure keeps direct audible output');assert.equal(f.frames.size,0);
 const failed=fixture({readFails:true});failed.api.activate();await tick();failed.audio.paused=false;failed.audio.emit('playing');failed.step(100);assert.equal(failed.frames.size,0);assert.equal(failed.audio.paused,false);
 const quiet=fixture({amplitude:2});quiet.api.activate();await tick();quiet.audio.paused=false;quiet.audio.emit('playing');for(let i=0;i<12;i++)quiet.step(100+i*50);assert(Math.max(...quiet.points.map(([,y])=>Math.abs(y-14)))>3.5,'quiet samples get a visible waveform');assert.equal(quiet.audio.volume,.65,'display sensitivity never changes the volume');
 const silent=fixture({amplitude:0});silent.api.activate();await tick();silent.audio.paused=false;silent.audio.emit('playing');silent.points.length=0;silent.step(100);assert(silent.points.every(([,y])=>y===14),'digital silence remains a flat line');
 console.log('PASS: real waveform samples, capped drawing, one source/direct output, safe activation, pause/mute/hidden/reduced-motion handling and isolated analyser failure.');
})().catch(error=>{console.error(error);process.exitCode=1;});
