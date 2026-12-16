(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const toggle = byId('music-toggle');
  const bar = document.querySelector('.listening-bar');
  if (byId('custom-player').hidden) return;

  // Reuse the deck's playback and status handling, including shared track URLs.
  const quick = byId('quick-toggle');
  quick.addEventListener('click', () => toggle.click());
  byId('quick-lyrics').addEventListener('click', () => { byId('lyrics').open = true; });
  toggle.setAttribute('aria-labelledby', 'play-label playing-title');

  let previousLinks = [];
  let previousTitle = '';
  function syncPlayer() {
    const title = byId('playing-title').textContent;
    const action = toggle.getAttribute('aria-pressed') === 'true' ? 'Pause' : 'Play';
    quick.textContent = action;
    quick.setAttribute('aria-label', action + ' ' + title);
    byId('quick-title').textContent = title;

    // All sleeves start as thumbnails. Only the selected one needs the deck's full artwork.
    if (previousTitle !== title) {
      const current = document.querySelector('.record-select[aria-current="true"] img');
      if (current) {
        current.removeAttribute('fetchpriority');
        current.src = byId('deck-art').getAttribute('src');
        // A sleeve swipe can cue a track silently. Enable seeking before playback too.
        byId('release-audio').preload = 'metadata';
      }
      byId('share-single').textContent = current ? 'COPY TRACK LINK' : 'COPY ALBUM LINK';
      previousLinks.forEach(link => link.setAttribute('aria-label', 'Play ' + previousTitle));
      previousLinks = document.querySelectorAll('[data-track-index][aria-current="true"]');
      previousTitle = title;
    }
    previousLinks.forEach(link => link.setAttribute('aria-label', action + ' ' + title));
  }

  // The player updates these on play, pause, a silent sleeve flip and automatic advance.
  new MutationObserver(syncPlayer).observe(toggle, {
    attributes: true, attributeFilter: ['aria-pressed', 'aria-label']
  });
  syncPlayer();
  bar.hidden = false;
})();
