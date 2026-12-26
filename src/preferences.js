import { bindings } from './bindings.js';

const channels = {
  master: 'Gesamt', launch: 'Start', flight: 'Flug',
  burst: 'Öffnung', crackle: 'Knistern', echo: 'Nachhall',
};

export function preferences(sound, settings, ui, rig, flight) {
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
    <button class="toggle" id="flash">Blitze reduzieren</button>
    <button class="toggle" id="shake">Kamerawackeln</button>
    <button class="toggle" id="autoFollow">Automatische Verfolgung</button>
    <button id="preview">Vorschau ohne Schaden</button>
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
    </div>
    <button id="resetPreferences">Einstellungen zurücksetzen</button>
    <p id="preferenceNote" role="status" hidden></p>`;
  document.querySelector('#hud').append(panel);
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', panel.id);
  button.setAttribute('aria-expanded', 'false');

  const storage='firework.preferences.v1';
  const note=panel.querySelector('#preferenceNote');
  const toggles=['flash','shake','autoFollow'];
  let saved={};
  function warning(){
    note.hidden=false;
    note.textContent='Hinweis · Einstellungen gelten nur in diesem Fenster. Browserspeicher nicht verfügbar.';
  }
  try {saved=JSON.parse(localStorage.getItem(storage))??{};} catch {warning();}
  function persist(){
    if(settings.mode==='free') settings.freeWind=settings.wind;
    const data={wind:settings.freeWind,quality:settings.quality,levels:sound.levels,muted:sound.muted,
      reduced:sound.reduced,bindings:settings.bindings.values};
    for(const key of toggles) data[key]=settings[key];
    try { localStorage.setItem(storage,JSON.stringify(data)); } catch {warning();}
  }
  settings.persist=persist;
  settings.bindings=bindings(panel,saved.bindings,persist);
  const levels={};
  for (const [key, name] of Object.entries(channels)) {
    const row = document.createElement('label');
    row.innerHTML = `${name}<input type="range" min="0" max="100" step="1"
      aria-label="${name}" data-level="${key}"><span aria-hidden="true"></span>`;
    panel.querySelector('.mixer').append(row);
    const input = row.querySelector('input');
    levels[key]=value=>{
      sound.setLevel(key,value);
      input.value=Math.round(value*100);
      row.querySelector('span').textContent = input.value + ' %';
      input.setAttribute('aria-valuetext', input.value + ' Prozent');
    };
    input.oninput=()=>{levels[key](input.valueAsNumber/100);persist();};
  }
  function toggle(key,value){
    if(key==='reduced') sound.setReduced(value);
    else settings[key]=value;
    if(key==='autoFollow' && !value && rig.automatic){
      rig.setMode('overview');
      ui.refresh();
    }
    panel.querySelector('#'+key).setAttribute('aria-pressed',String(value));
  }
  for(const key of [...toggles,'reduced']){
    const el=panel.querySelector('#'+key);
    el.onclick=()=>{toggle(key,el.getAttribute('aria-pressed')!=='true');persist();};
  }
  function choice(key, parse) {
    const choices = panel.querySelectorAll(`[data-${key}]`);
    function sync() {
      choices.forEach(el => el.setAttribute('aria-pressed', String(parse(el.dataset[key]) === settings[key])));
    }
    choices.forEach(el => {
      el.onclick = () => {
        settings[key] = parse(el.dataset[key]);
        sync();
        persist();
      };
    });
    sync();
    return sync;
  }
  const syncWind = choice('wind', Number);
  const syncQuality = choice('quality', String);

  function load(data){
    settings.freeWind=[-1,0,1].includes(data.wind)?data.wind:1;
    if(settings.mode==='free') settings.wind=settings.freeWind;
    settings.quality=data.quality==='balanced'?'balanced':'high';
    sound.setMuted(data.muted===true);
    for(const key of [...toggles,'reduced']) toggle(key,data[key]===true);
    for(const key of Object.keys(levels)){
      const v=data.levels?.[key];
      levels[key](Number.isFinite(v) && v>=0 && v<=1 ? v : 1);
    }
    syncWind();
    syncQuality();
    ui.refresh();
  }
  load(saved);
  panel.querySelector('#resetPreferences').onclick=()=>{
    settings.bindings.reset();
    load({});
    if(flight.active.length || flight.pending.length) sound.unlock();
    persist();
    ui.notice('Einstellungen zurückgesetzt');
  };
  const preview=panel.querySelector('#preview');
  preview.onclick=()=>{
    if(settings.paused || settings.mode!=='free' || flight.pending.length+flight.active.length>=40) return;
    close();
    sound.unlock();
    flight.launch({...ui.state,intro:true});
  };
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
    preview.disabled=settings.mode!=='free' || settings.paused;
    panel.hidden = false;
    panel.scrollTop = 0;
    button.setAttribute('aria-expanded', 'true');
    panel.querySelector('#flash').focus({ preventScroll: true });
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
    if (e.code === 'KeyH' || settings.bindings.action(e)==='#choose' || e.key === '?') close(false);
    if (e.code === 'KeyV') requestAnimationFrame(syncWind);
    if (panel.contains(e.target) && e.key === ' ') e.stopPropagation();
  });
}
