const channels = {
  master: 'Gesamt', launch: 'Start', flight: 'Flug',
  burst: 'Öffnung', crackle: 'Knistern', echo: 'Nachhall',
};

export function preferences(sound, settings) {
  const button = document.querySelector('#settings');
  const panel = document.createElement('div');
  panel.className = 'glass';
  panel.id = 'preferences';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Einstellungen');
  panel.innerHTML = `
    <header>Einstellungen<button aria-label="Schließen">
      <svg viewBox="0 0 24 24"><path d="M6 6l12 12M6 18 18 6"/></svg>
    </button></header>
    <div class="mixer" role="group" aria-label="Lautstärke"></div>
    <button id="reduced" aria-pressed="false">
      <span>Dynamik reduzieren<small>Laute Spitzen abmildern</small></span><i></i>
    </button>
    <div class="wind" role="group" aria-label="Windrichtung">
      <strong>Wind</strong>
      <button data-wind="-1" aria-label="Nach links" title="Nach links">←</button>
      <button data-wind="0">Windstill</button>
      <button data-wind="1" aria-label="Nach rechts" title="Nach rechts">→</button>
    </div>
    <div id="qualitySlot" role="group" aria-label="Grafikprofil">
      <strong>Grafikprofil</strong>
      <button data-quality="high">Hoch</button>
      <button data-quality="balanced">Ausgewogen</button>
    </div>`;
  document.querySelector('#hud').append(panel);
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', panel.id);
  button.setAttribute('aria-expanded', 'false');

  for (const [key, name] of Object.entries(channels)) {
    const row = document.createElement('label');
    row.innerHTML = `${name}<input type="range" min="0" max="100" step="1" value="100"
      aria-label="${name}" aria-valuetext="100 Prozent" data-level="${key}"><span aria-hidden="true">100 %</span>`;
    panel.querySelector('.mixer').append(row);
    const input = row.querySelector('input');
    input.oninput = () => {
      sound.setLevel(key, input.valueAsNumber / 100);
      row.querySelector('span').textContent = input.value + ' %';
      input.setAttribute('aria-valuetext', input.value + ' Prozent');
    };
  }
  const reduced = panel.querySelector('#reduced');
  reduced.onclick = () => {
    const next = reduced.getAttribute('aria-pressed') !== 'true';
    sound.setReduced(next);
    reduced.setAttribute('aria-pressed', String(next));
  };
  settings.quality ??= 'high';
  function choice(key, parse) {
    const choices = panel.querySelectorAll(`[data-${key}]`);
    function sync() {
      choices.forEach(el => el.setAttribute('aria-pressed', String(parse(el.dataset[key]) === settings[key])));
    }
    choices.forEach(el => {
      el.onclick = () => {
        settings[key] = parse(el.dataset[key]);
        sync();
      };
    });
    sync();
    return sync;
  }
  const syncWind = choice('wind', Number);
  const syncQuality = choice('quality', String);

  function close(restore = true) {
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restore) button.focus({ preventScroll: true });
  }
  button.onclick = () => {
    if (!panel.hidden) return close();
    if (document.querySelector('#help')?.getAttribute('aria-expanded') === 'true') {
      document.querySelector('#help').click();
    }
    syncWind();
    syncQuality();
    panel.hidden = false;
    panel.scrollTop = 0;
    button.setAttribute('aria-expanded', 'true');
    panel.querySelector('input').focus({ preventScroll: true });
  };
  panel.querySelector('header button').onclick = () => close();
  document.addEventListener('pointerdown', e => {
    if (panel.hidden || panel.contains(e.target) || button.contains(e.target)) return;
    close(false);
    if (e.target.id === 'view') e.stopPropagation();
  }, true);
  document.addEventListener('keydown', e => {
    if (panel.hidden) return;
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.code === 'KeyH' || e.code === 'KeyT' || e.key === '?') close(false);
    if (e.code === 'KeyV') requestAnimationFrame(syncWind);
    if (panel.contains(e.target) && e.key === ' ') e.stopPropagation();
  });
}
