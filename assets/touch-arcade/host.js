/* Touch Arcade host: the website and native apps share this player and catalog. */
(() => {
  'use strict';
  const BASE = '/assets/touch-arcade/';
  let catalog = [], loading, frame, savedScroll = 0, full = false, exitButton;
  const screen = () => document.getElementById('gScreen');
  const isTouchDevice = () => matchMedia('(pointer: coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
  async function load() {
    if (!loading) loading = fetch(BASE + 'manifest.json').then(r => {
      if (!r.ok) throw new Error('Touch Arcade catalog unavailable');
      return r.json();
    }).then(data => {
      catalog = data.games.map(g => ({ ...g, url: BASE + g.url, thumbnail: BASE + g.thumbnail }));
      return catalog;
    }).catch(error => { loading = null; throw error; });
    return loading;
  }
  function theme() {
    if (!frame?.isConnected) return;
    const s = getComputedStyle(document.body), b = getComputedStyle(document.getElementById('gRandom'));
    const value = (key, fallback) => s.getPropertyValue(key).trim() || fallback;
    frame.contentWindow?.postMessage({ type: 're:arcade-theme', skin: document.body.dataset.skin || 'pixel', background: value('--bg','#17232d'), panel: value('--panel','#233140'), foreground: value('--ink','#f5eacb'), muted: value('--dim','#bbc9d8'), accent: value('--amber','#31c7bb'), line: value('--line','#53647c'), font: b.fontFamily, buttonColor: b.color, buttonBackground: b.backgroundColor, buttonImage: b.backgroundImage, buttonBorder: b.borderColor, buttonRadius: b.borderRadius, buttonShadow: b.boxShadow, language: document.documentElement.lang || 'en' }, location.origin);
  }
  function createPlayer(game) {
    frame = document.createElement('iframe');
    frame.className = 'touch-arcade-frame';
    frame.title = game.title + ' — touch controls';
    frame.src = game.url + '?re-ui=2';
    frame.allow = 'fullscreen; autoplay; gamepad';
    frame.allowFullscreen = true;
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock');
    frame.addEventListener('load', theme);
    return frame;
  }
  function nativeElement() { return document.fullscreenElement || document.webkitFullscreenElement; }
  function paintFull() {
    document.body.classList.toggle('arcade-fullscreen', full);
    if (!exitButton) {
      exitButton = document.createElement('button');
      exitButton.id = 'arcade-exit'; exitButton.type = 'button'; exitButton.className = 'btn';
      exitButton.textContent = '✕'; exitButton.title = 'Exit fullscreen'; exitButton.setAttribute('aria-label', 'Exit fullscreen');
      exitButton.onclick = exitFullscreen;
      screen().append(exitButton);
    }
    exitButton.hidden = !full;
    document.getElementById('gFull')?.setAttribute('aria-pressed', String(full));
  }
  function exitFullscreen() {
    // Native wrappers own their immersive mode and expose their existing exit button.
    if (document.body.classList.contains('app-game-fullscreen')) document.getElementById('app-game-exit')?.click();
    if (!full) return;
    full = false; paintFull();
    if (nativeElement() === screen()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
    requestAnimationFrame(() => window.scrollTo(0, savedScroll));
  }
  function toggleFullscreen() {
    if (full) { exitFullscreen(); return; }
    if (document.getElementById('gFull')?.disabled) return;
    savedScroll = scrollY; full = true; paintFull();
    const s = screen();
    try {
      // Native fullscreen where available; the same live iframe fills the viewport on iPhone Safari.
      (s.requestFullscreen || s.webkitRequestFullscreen)?.call(s)?.catch?.(() => {});
    } catch { /* Keep the in-page fullscreen fallback. */ }
  }
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== frame?.contentWindow || !frame.isConnected) return;
    if (e.data?.type === 're:arcade-ready') theme();
    if (e.data?.type === 're:arcade-fullscreen') document.getElementById('gFull')?.click();
    if (e.data?.type === 're:arcade-exit') exitFullscreen();
    if (e.data?.type === 're:arcade-home') document.getElementById('gStop')?.click();
  });
  document.addEventListener('fullscreenchange', () => { if (full && !nativeElement()) exitFullscreen(); });
  document.addEventListener('webkitfullscreenchange', () => { if (full && !nativeElement()) exitFullscreen(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') exitFullscreen(); });
  addEventListener('DOMContentLoaded', () => {
    new MutationObserver(theme).observe(document.body, { attributes: true, attributeFilter: ['data-skin', 'class'] });
    new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  });
  window.TouchArcade = { load, games: () => catalog, game: id => catalog.find(g => g.id === id), createPlayer, isTouchDevice, toggleFullscreen, exitFullscreen };
})();
