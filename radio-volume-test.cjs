const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const code = fs.readFileSync(__dirname + '/assets/radio-volume.js', 'utf8');
function player(saved, disabled=false) {
  const storage = {getItem(){if(disabled)throw Error();return saved;},setItem(k,v){if(disabled)throw Error();saved=v;}};
  const window={}, audio=new EventTarget(),slider=new EventTarget(),output={};
  slider.setAttribute=(name,value)=>slider[name]=value;
  vm.runInNewContext(code,{window,localStorage:storage});
  window.setupRadioVolume(audio,slider,output);
  return {audio,slider,output,storage};
}
for(const invalid of [null,undefined,'','invalid','1.1','-0.25']){
  const {audio,slider,output}=player(invalid);
  assert.equal(audio.volume,.30);assert.equal(slider.value,'30');assert.equal(output.value,'30%');
}
for(const n of [0,.08,.65,1])assert.equal(player(String(n)).audio.volume,n);
for(const disabled of [false,true]){
  const {audio,slider,output,storage}=player(null,disabled);
  audio.muted=true;audio.dispatchEvent(new Event('volumechange'));assert.equal(output.value,'0%');
  slider.value='42';slider.dispatchEvent(new Event('input'));
  assert.equal(audio.muted,false);assert.equal(audio.volume,.42);
  if(!disabled)assert.equal(player(storage.getItem()).audio.volume,.42);
}
console.log('Volume defaults, previous choices, mute, disabled storage and shared slider passed.');
