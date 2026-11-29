/* Embedded game chrome: no navigation away from the player, no extra trackers. */
(() => {
  if (parent === window) return;
  document.documentElement.classList.add('rabbit-embedded');
  const send = type => parent.postMessage({ type }, location.origin);
  // Child fullscreen requests go through the host, preserving app immersive mode and game state.
  document.addEventListener('click', e => {
    const link = e.target.closest('a');
    if (link) { e.preventDefault(); return; }
    const button = e.target.closest('button');
    if (button && /fullscreen/i.test((button.getAttribute('aria-label') || '') + button.textContent)) {
      e.preventDefault(); e.stopImmediatePropagation(); send('re:arcade-fullscreen');
    }
  }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') send('re:arcade-exit'); });
  addEventListener('message', e => {
    if (e.source !== parent || e.origin !== location.origin || e.data?.type !== 're:arcade-theme') return;
    for (const [key, value] of Object.entries({ '--rabbit-bg': e.data.background, '--rabbit-fg': e.data.foreground, '--rabbit-accent': e.data.accent })) {
      if (typeof value === 'string' && CSS.supports('color', value)) document.documentElement.style.setProperty(key, value);
    }
  });
  send('re:arcade-ready');
})();
