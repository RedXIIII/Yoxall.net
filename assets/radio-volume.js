// Shared by the map and full deck. Only save a level when the listener moves the slider.
(() => {
  const key = 'westwatch.radio.volume.v1';
  window.setupRadioVolume = (audio, slider, output) => {
    let level = 0.30;
    try {
      const saved = localStorage.getItem(key);
      if (saved?.trim() && Number(saved) >= 0 && Number(saved) <= 1) level = Number(saved);
    } catch {}
    const sync = () => {
      const percent = audio.muted ? 0 : Math.round(audio.volume * 100);
      slider.value = String(percent);
      slider.setAttribute('aria-valuetext', percent + ' percent');
      output.value = percent + '%';
    };
    audio.volume = level;
    slider.addEventListener('input', () => {
      audio.volume = Number(slider.value) / 100;
      audio.muted = false;
      try { localStorage.setItem(key, String(audio.volume)); } catch {}
      sync();
    });
    audio.addEventListener('volumechange', sync);
    sync();
  };
})();
