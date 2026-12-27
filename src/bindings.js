const defaults = {
  fire: 'Space', salvo: 'KeyB', choose: 'KeyT', less: 'NumpadSubtract', more: 'NumpadAdd',
  finale: 'KeyG', camera: 'KeyC', damage: 'KeyX', pause: 'KeyP', reset: 'KeyR',
  editor: 'KeyL', challenges: 'KeyZ', replay: 'KeyJ', mute: 'KeyM', full: 'KeyF',
  town: 'KeyN',
};
const labels = {
  fire: 'Zünden', salvo: 'Einzeln oder Salve', choose: 'Feuerwerk wählen', less: 'Kleiner', more: 'Größer',
  town: 'Stadt / Hafen',
  finale: 'Finale mit 25 Raketen', camera: 'Kamera wechseln', damage: 'Schäden an / aus',
  pause: 'Pause / Weiter', reset: 'Zurücksetzen', editor: 'Showeditor', challenges: 'Aufgaben',
  replay: 'Wiederholen', mute: 'Ton an / aus', full: 'Vollbild',
};
const symbols = {
  Space: 'Leertaste', NumpadSubtract: '−', NumpadAdd: '+', Digit0: '0',
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Comma: ',', Period: '.',
};
const ids = Object.keys(defaults);
const usable = code => typeof code === 'string' && (Object.hasOwn(symbols, code) ||
  (/^Key[A-Z]$/.test(code) && !/^Key[QEWASDVH]$/.test(code)));
const label = code => symbols[code] ?? code.slice(3);

// Keep the main keyboard and numeric keypad aliases together when reassigned.
function keyCode(e) {
  if (e.key === '+' || e.key === '=') return 'NumpadAdd';
  if (e.key === '-') return 'NumpadSubtract';
  if (e.code === 'Numpad0') return 'Digit0';
  if (/^[yz]$/i.test(e.key) && /^Key[YZ]$/.test(e.code)) return 'Key' + e.key.toUpperCase();
  return e.code;
}

export function bindings(panel, saved, persist) {
  const values = { ...defaults };
  for (const id of ids) {
    if (usable(saved?.[id])) values[id] = saved[id];
  }
  // An older profile may already use N for another action.
  if (!saved?.town && Object.values(saved ?? {}).includes(defaults.town)) {
    values.town = ['KeyU','KeyI','KeyO','KeyY','Digit0'].find(code=>!Object.values(values).includes(code)) ?? defaults.town;
  }
  if (new Set(Object.values(values)).size !== ids.length) Object.assign(values, defaults);

  const details = document.createElement('details');
  details.id = 'bindings';
  details.innerHTML = '<summary>Tastenbelegung</summary><p role="status" id="bindingWarning"></p>';
  const warning = details.querySelector('p');
  panel.append(details);
  const help = document.querySelector('aside dl');
  const shortcuts = new Map([...help.querySelectorAll('dt')].map(term => [term.textContent, term.nextElementSibling]));
  const rows = {};
  let pending;

  for (const id of ids) {
    const row = document.createElement('button');
    row.type = 'button';
    row.dataset.bind = id;
    row.setAttribute('aria-pressed', 'false');
    row.append(labels[id], document.createElement('kbd'));
    row.onclick = () => {
      const wasActive = pending === id;
      cancel();
      if (wasActive) return;
      pending = id;
      row.setAttribute('aria-pressed', 'true');
      warning.textContent = 'Neue Taste drücken · Esc zum Abbrechen';
    };
    details.append(row);
    rows[id] = row;

    if (!shortcuts.has(labels[id]) && id !== 'less' && id !== 'more') {
      const term = document.createElement('dt'), key = document.createElement('dd');
      term.textContent = labels[id];
      help.append(term, key);
      shortcuts.set(labels[id], key);
    }
  }

  function cancel() {
    if (pending) rows[pending].setAttribute('aria-pressed', 'false');
    pending = undefined;
    warning.textContent = '';
  }
  function refresh() {
    for (const id of ids) {
      const text = label(values[id]);
      rows[id].lastElementChild.textContent = text;
      const shortcut = shortcuts.get(labels[id]);
      if (shortcut) shortcut.textContent = text;
      const button = document.getElementById(id);
      button.title = button.title.replace(/\([^)]*\)/, '(' + text + ')');
      if (id === 'choose') button.setAttribute('aria-label', button.title);
      const badge = button.querySelector('kbd');
      if (badge) badge.textContent = values[id] === 'Space' ? '␣' : text;
    }
    shortcuts.get('Größe').textContent = label(values.less) + ' / ' + label(values.more);
  }
  const owner = code => ids.find(id => values[id] === code);
  window.addEventListener('keydown', e => {
    if (!pending) return;
    if (panel.hidden || !details.open) return cancel();
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat || e.key === 'Shift') return;
    if (e.key === 'Escape') return cancel();
    const code = keyCode(e);
    if (e.ctrlKey || e.altKey || e.metaKey || e.key === '?' || !usable(code)) {
      warning.textContent = 'Taste reserviert oder nicht verfügbar. Andere Taste drücken.';
      return;
    }
    const conflict = owner(code);
    if (conflict && conflict !== pending) {
      warning.textContent = label(code) + ' ist bereits für „' + labels[conflict] + '“ belegt. Andere Taste drücken.';
      return;
    }
    if (conflict === pending) return cancel();
    values[pending] = code;
    cancel();
    refresh();
    persist();
  }, true);
  window.addEventListener('pointerdown', e => {
    if (pending && !rows[pending].contains(e.target)) cancel();
  }, true);
  window.addEventListener('blur', cancel);
  details.ontoggle = () => { if (!details.open) cancel(); };
  refresh();
  return {
    action(e) {
      if (e.key === '?') return '#help';
      const id = owner(keyCode(e));
      if (id) return '#' + id;
    },
    get values() { return { ...values }; },
    reset() { cancel(); Object.assign(values, defaults); refresh(); },
    refresh,
  };
}
