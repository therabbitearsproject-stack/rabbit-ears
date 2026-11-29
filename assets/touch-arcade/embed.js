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
    const data = e.data;
    const colors = { '--rabbit-bg':data.background,'--rabbit-panel':data.panel,'--rabbit-fg':data.foreground,'--rabbit-muted':data.muted,'--rabbit-accent':data.accent,'--rabbit-line':data.line,'--rabbit-button-fg':data.buttonColor,'--rabbit-button-bg':data.buttonBackground,'--rabbit-button-border':data.buttonBorder };
    for (const [key, value] of Object.entries(colors)) {
      if (typeof value === 'string' && CSS.supports('color', value)) document.documentElement.style.setProperty(key, value);
    }
    for (const [property,key,value] of [['font-family','--rabbit-font',data.font],['background-image','--rabbit-button-image',data.buttonImage],['border-radius','--rabbit-radius',data.buttonRadius],['box-shadow','--rabbit-shadow',data.buttonShadow]]) {
      if (typeof value === 'string' && CSS.supports(property,value)) document.documentElement.style.setProperty(key,value);
    }
    if (/^(retro|theatre|stadium|modern|cozy|metal|ivory|pixel|gutter)$/.test(data.skin)) document.documentElement.dataset.rabbitSkin = data.skin;
    window.RabbitArcadeTheme = data;
    dispatchEvent(new CustomEvent('re:arcade-theme',{detail:data}));
  });
  send('re:arcade-ready');
})();
