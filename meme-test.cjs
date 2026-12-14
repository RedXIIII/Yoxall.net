const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const code = fs.readFileSync(__dirname + '/assets/meme-dancer.js', 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
function node() {
  return {hidden: true, attrs: {}, dataset: {}, events: {},
    addEventListener(event, fn) {(this.events[event] ||= []).push(fn);},
    emit(event) {for (const fn of this.events[event] || []) fn();},
    getAttribute(key) {return this.attrs[key] || null;},
    setAttribute(key, value) {this.attrs[key] = value;}, focus() {this.focused = true;}};
}
function fixture({mini = false, reduced = false, visualsOff = false, mode = 'allowed', catMode = 'allowed', ankhaMode = 'allowed', random = [0]} = {}) {
  const names = ['release-audio','dancer-video','cat-video','ankha-video','meme-dancer','dancer-panel','dancer-hide','dancer-show','visual-toggle','meme-label'];
  const n = Object.fromEntries(names.map(id => [id, node()])), a = n['release-audio'];
  Object.assign(a, {paused: true, ended: false, error: null, playbackRate: 1});
  a.play = a.pause = () => {throw Error('Meme altered music playback');};
  function video(id, src, playMode) {
    const v = n[id];
    Object.assign(v, {paused: true, calls: 0, pauses: 0, currentTime: 0, pending: [], mode: playMode}); v.dataset.src = src;
    v.pause = function() {this.pauses++; this.paused = true;};
    v.play = function() {
      this.calls++;
      if (this.mode === 'blocked') return Promise.reject(Error('blocked'));
      if (this.mode === 'deferred') return new Promise((resolve, reject) => this.pending.push({resolve, reject}));
      this.paused = false; return Promise.resolve();
    };
    v.finish = function() {this.paused = true; this.emit('ended');};
    return v;
  }
  const g = video('dancer-video', '/assets/planner-fm-dancer.mp4', mode);
  const c = video('cat-video', '/assets/planner-fm-vibe-cat.mp4', catMode);
  const k = video('ankha-video', '/assets/planner-fm-ankha.mp4', ankhaMode);
  const doc = node(); doc.hidden = false; doc.getElementById = id => n[id];
  let off = visualsOff; doc.body = {classList: {contains: () => off}};
  const media = node(); media.matches = reduced;
  const math = Object.create(Math); let roll = 0;
  math.random = () => random[Math.min(roll++, random.length - 1)];
  const box = {document: doc, matchMedia: () => media, Promise, Math: math}; if (!reduced) box.PlannerFMVisuals = {};
  if(mini){n['mini-audio']=a;delete n['release-audio'];n['meme-dancer'].dataset.clips='girl cat';}
  vm.runInNewContext(code, box);
  return {n, a, g, c, k, doc, media,
    off(value) {off = value; n['visual-toggle'].emit('click');},
    async start() {a.paused = false; a.emit('playing'); await tick();}};
}
function active(f, id) {
  const videos = {girl: f.g, cat: f.c, ankha: f.k}, current = videos[id];
  assert.equal(f.n['meme-dancer'].dataset.meme, id);
  assert.equal(f.n['meme-dancer'].hidden, false); assert.equal(f.n['dancer-panel'].hidden, false);
  for (const video of Object.values(videos)) {
    assert.equal(video.hidden, video !== current); assert.equal(video.paused, video !== current);
  }
  assert.equal(current.muted, true); assert.equal(current.volume, 0); assert.equal(current.loop, false); assert.equal(current.playsInline, true);
  assert.equal(current.playbackRate, {girl: 140 / 155, cat: 140 / 123, ankha: 140 / 110}[id]);
  assert.equal(f.a.paused, false); assert.equal(f.a.playbackRate, 1);
}
(async () => {
  // The first girl turn is one play; later turns cover both bounds for all three clips.
  const f = fixture({random: [0, 0, .999999, .999999, .999999, 0, 0]});
  for (const video of [f.g, f.c, f.k]) {assert.equal(video.calls, 0); assert.equal(video.getAttribute('src'), null);}
  assert.equal(f.n['meme-dancer'].hidden, true);
  assert.equal(f.g.defaultPlaybackRate, 140 / 155); assert.equal(f.c.defaultPlaybackRate, 140 / 123); assert.equal(f.k.defaultPlaybackRate, 140 / 110);
  await f.start(); active(f, 'girl'); assert.equal(f.c.getAttribute('src'), null); assert.equal(f.k.getAttribute('src'), null);
  f.g.finish(); await tick(); active(f, 'cat'); // Minimum cat turn: one loop.
  assert.equal(f.n['meme-label'].textContent, 'CAT ON CALL');
  f.g.emit('ended'); active(f, 'cat'); // Ignore late events from an inactive clip.
  f.c.finish(); await tick(); active(f, 'ankha');
  assert.equal(f.n['meme-label'].textContent, 'NILE SHIFT');
  f.k.finish(); await tick(); active(f, 'girl');
  f.k.emit('ended'); active(f, 'girl');
  f.g.finish(); await tick(); active(f, 'girl');
  f.g.finish(); await tick(); active(f, 'girl');
  f.g.finish(); await tick(); active(f, 'cat'); // Maximum girl turn: three loops.
  f.c.finish(); await tick(); active(f, 'cat');
  f.c.finish(); await tick(); active(f, 'ankha'); // Maximum cat turn: two loops.
  f.k.finish(); await tick(); active(f, 'ankha'); // Maximum Ankha turn: two loops.
  f.k.finish(); await tick(); active(f, 'girl');
  f.g.finish(); await tick(); active(f, 'cat'); // Minimum later girl turn: one loop.

  // Dismissal and transport changes preserve the active turn and never control music.
  const life = fixture(); await life.start(); life.g.finish(); await tick(); active(life, 'cat');
  life.c.currentTime = 12;
  life.n['dancer-hide'].emit('click'); assert.equal(life.c.paused, true); assert.equal(life.g.paused, true);
  assert.equal(life.n['dancer-panel'].hidden, true); assert.equal(life.n['dancer-show'].hidden, false); assert.equal(life.a.paused, false);
  life.a.emit('playing'); assert.equal(life.n['dancer-panel'].hidden, true);
  life.n['dancer-show'].emit('click'); await tick(); active(life, 'cat'); assert.equal(life.c.currentTime, 12);
  life.a.emit('waiting'); assert.equal(life.c.paused, true); assert.equal(life.n['meme-dancer'].hidden, true);
  life.c.playbackRate = 1; life.a.emit('playing'); await tick(); active(life, 'cat');
  life.off(true); assert.equal(life.c.paused, true); assert.equal(life.n['meme-dancer'].hidden, true);
  life.off(false); await tick(); active(life, 'cat');
  life.doc.hidden = true; life.doc.emit('visibilitychange'); assert.equal(life.c.paused, true);
  life.doc.hidden = false; life.doc.emit('visibilitychange'); await tick(); active(life, 'cat');
  life.a.paused = true; life.a.emit('emptied'); assert.equal(life.c.paused, true);
  life.a.paused = false; life.a.emit('playing'); await tick(); active(life, 'cat'); assert.equal(life.c.currentTime, 12);
  life.a.paused = true; life.a.emit('pause'); assert.equal(life.c.paused, true); assert.equal(life.n['meme-dancer'].hidden, true);
  life.a.paused = false; life.a.emit('playing'); life.c.finish(); await tick(); active(life, 'ankha');
  life.k.currentTime = 6; life.a.paused = true; life.a.emit('pause'); assert.equal(life.k.paused, true);
  life.a.paused = false; life.a.emit('playing'); await tick(); active(life, 'ankha'); assert.equal(life.k.currentTime, 6);
  life.k.finish(); await tick(); active(life, 'girl');
  const low = fixture({reduced: true}); await low.start(); assert.equal(low.g.calls, 0); assert.equal(low.c.calls, 0); assert.equal(low.k.calls, 0);

  // A blocked or failed meme must not interrupt music or another clip.
  const blocked = fixture({ankhaMode: 'blocked'}); await blocked.start(); blocked.g.finish(); blocked.c.finish(); await tick();
  assert.equal(blocked.n['dancer-show'].hidden, false); assert.equal(blocked.n['dancer-panel'].hidden, true); assert.equal(blocked.a.paused, false);
  blocked.k.mode = 'allowed'; blocked.n['dancer-show'].emit('click'); await tick(); active(blocked, 'ankha');
  const broken = fixture(); await broken.start(); broken.g.emit('error'); await tick(); active(broken, 'cat');
  broken.c.finish(); await tick(); active(broken, 'ankha');
  broken.k.emit('error'); await tick(); active(broken, 'cat');
  broken.c.finish(); await tick(); active(broken, 'cat');
  broken.c.emit('error'); assert.equal(broken.n['meme-dancer'].hidden, true); assert.equal(broken.a.paused, false);

  // Late play promises cannot leave the inactive clip running or resurrect a hidden panel.
  const race = fixture({mode: 'deferred'}); await race.start(); race.g.finish(); await tick(); active(race, 'cat');
  race.g.paused = false; race.g.pending[0].resolve(); await tick(); active(race, 'cat');
  const hidden = fixture({mode: 'deferred'}); await hidden.start(); hidden.a.paused = true; hidden.a.emit('pause');
  hidden.g.pending[0].reject(Error('interrupted')); await tick(); assert.equal(hidden.n['meme-dancer'].hidden, true); assert.equal(hidden.g.paused, true);
  vm.runInNewContext(code, {document: {getElementById: () => null}});
  const mapRadio=fixture({mini:true});await mapRadio.start();active(mapRadio,'girl');mapRadio.g.finish();await tick();active(mapRadio,'cat');mapRadio.c.finish();await tick();active(mapRadio,'girl');assert.equal(mapRadio.k.calls,0);assert.equal(mapRadio.k.getAttribute('src'),null);mapRadio.a.paused=true;mapRadio.a.emit('pause');assert.equal(mapRadio.g.paused,true);
  console.log('PASS: first girl loop; random 1–3 girl / 1–2 cat turns plus random 1–2 Ankha plays; only the active silent clip loads/plays; fixed video rates leave music unchanged; hide/show, pause, buffering, hidden tabs, reduced motion and track changes preserve turns; failures and stale promises are isolated.');
})().catch(error => {console.error(error); process.exitCode = 1;});
