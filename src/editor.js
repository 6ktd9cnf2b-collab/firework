import { variants } from './flight.js';
import { exampleShow, emptyShow, validateShow, parseShow, pads } from './show.js';

const storageKey = 'firework.show.v1';
const hz = 120;
const sizes = ['Klein', 'Mittel', 'Groß', 'Gigantisch'];
const seconds = tick => Number((tick / hz).toFixed(3));
const labelTime = tick => seconds(tick).toLocaleString('de-DE') + ' s';
const options = names => names.map((name, i) => `<option value="${i}">${name}</option>`).join('');
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export function createEditor({ play }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'showEditor';
  dialog.setAttribute('aria-labelledby', 'showTitle');
  dialog.innerHTML = `
    <header>
      <h2 id="showTitle">Showeditor</h2><span id="showCount"></span>
      <button id="showClose" aria-label="Schließen" title="Schließen (Esc)">${icon('M6 6l12 12M6 18 18 6')}</button>
    </header>
    <div class="show-tools">
      <button id="showNew">${icon('M12 5v14M5 12h14')}Neu</button>
      <button id="showExample">Beispiel</button>
      <button id="showUndo" title="Rückgängig (Strg oder ⌘ + Z)">${icon('M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v3')}Rückgängig</button>
      <button id="showSave" title="Im Browser auf diesem Gerät speichern">${icon('M4 3h12l5 5v13H3V3ZM8 3v6h8V3M7 21v-8h10v8')}Speichern</button>
      <button id="showLoad" title="Letzte lokal gespeicherte Show öffnen">Laden</button>
      <button id="showExport" title="Als JSON-Datei speichern">${icon('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4')}Export</button>
      <button id="showFile" title="JSON-Datei öffnen">Import</button>
      <input id="showImport" type="file" accept=".json,application/json" hidden>
    </div>
    <div id="showTimeline" aria-label="Zeitleiste nach Startort" role="group"></div>
    <div id="showMessage" role="status"></div>
    <div class="cue-fields">
      <label>Zeit (s)<input id="cueTime" type="number" min="0" max="180" step="any" required></label>
      <label>Startort<select id="cuePad">${options(pads.map(p => p.name))}</select></label>
      <label>Rakete<select id="cueType">${options(variants.map(v => v.name))}</select></label>
      <label>Größe<select id="cueSize">${options(sizes)}</select></label>
      <label>Ziel X (m)<input id="cueX" type="number" min="-24" max="24" step="any" required></label>
      <label>Ziel Y (m)<input id="cueY" type="number" min="3" max="27" step="any" required></label>
      <label class="show-check"><input id="cueSalvo" type="checkbox">Salve ×5</label>
    </div>
    <div class="cue-actions">
      <button id="cueAdd">${icon('M12 5v14M5 12h14')}Einfügen</button>
      <button id="cueApply">Übernehmen</button>
      <button id="cueCopy">${icon('M8 8h12v12H8ZM4 15V4h11')}Kopieren</button>
      <button id="cueRemove">${icon('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7')}Entfernen</button>
    </div>
    <footer>
      <label>Wind<select id="showWind"><option value="-1">Nach links</option><option value="0">Windstill</option><option value="1">Nach rechts</option></select></label>
      <label>Zufallsstartwert<input id="showSeed" type="number" min="0" max="4294967295" step="1" required></label>
      <label class="show-check"><input id="showDamage" type="checkbox">Schäden</label>
      <button id="showPlay">${icon('M6 4v16l13-8Z')}Abspielen</button>
    </footer>`;
  document.querySelector('#hud').append(dialog);
  const el = id => dialog.querySelector('#' + id);
  const timeline = el('showTimeline');
  const history = [];
  let show = exampleShow(), selected = 0, pending = false;
  let baseline = show.events;
  const draft = { tick: 0, pad: 0, type: 0, size: 2, x: 5, y: 16, salvo: false };
  function message(text, error = false) {
    el('showMessage').textContent = text;
    el('showMessage').classList.toggle('invalid', error);
  }
  function attempt(fn) {
    try { fn(); }
    catch (error) {
      message(error instanceof DOMException ? 'Speicher nicht verfügbar. Bitte die Show als Datei exportieren.' : error.message, true);
    }
  }
  function number(id, name) {
    const field = el(id);
    if (!field.validity.valid || !Number.isFinite(field.valueAsNumber)) {
      field.focus();
      throw Error(`${name} muss zwischen ${field.min} und ${field.max} liegen.`);
    }
    return field.valueAsNumber;
  }
  function readCue() {
    return {
      tick: Math.round(number('cueTime', 'Die Zeit in Sekunden') * hz),
      pad: +el('cuePad').value, type: +el('cueType').value, size: +el('cueSize').value,
      x: number('cueX', 'Ziel X'), y: number('cueY', 'Ziel Y'), salvo: el('cueSalvo').checked,
    };
  }
  function select(index, cue = show.events[index] ?? draft) {
    selected = index;
    pending = false;
    el('cueTime').value = seconds(cue.tick);
    for (const key of ['Pad', 'Type', 'Size', 'X', 'Y']) el('cue' + key).value = cue[key.toLowerCase()];
    el('cueSalvo').checked = cue.salvo;
    for (const id of ['cueApply', 'cueRemove', 'cueCopy']) el(id).disabled = index < 0;
    for (const node of timeline.querySelectorAll('[data-event]')) {
      node.setAttribute('aria-pressed', String(+node.dataset.event === selected));
    }
    message(index < 0 ? 'Felder ausfüllen und einen Start einfügen.' :
      'Zum Verschieben ziehen. Änderungen mit „Übernehmen“ bestätigen.');
  }

  function marker(cue, index, left, lane, scale) {
    const node = document.createElement('button');
    const variant = variants[cue.type];
    const title = [labelTime(cue.tick), pads[cue.pad].name, variant.name, sizes[cue.size],
      cue.salvo ? 'Salve' : 'Einzelstart'].join(' · ');
    node.dataset.event = index;
    node.style.setProperty('--cue', variant.color);
    node.style.left = left + 'px';
    node.style.top = (6 + lane * 34) + 'px';
    node.textContent = cue.salvo ? '×5' : index + 1;
    node.title = title;
    node.setAttribute('aria-label', title);
    node.onclick = () => select(index);
    node.onpointerdown = e => {
      if (e.button !== 0) return;
      const start = e.clientX;
      let tick = cue.tick;
      node.setPointerCapture(e.pointerId);
      node.onpointermove = move => {
        if (move.pointerId !== e.pointerId) return;
        const delta = move.clientX - start;
        tick = Math.abs(delta) < 3 ? cue.tick : Math.max(0, Math.min(180 * hz, cue.tick + Math.round(delta * hz / scale)));
        node.style.left = (tick * scale / hz) + 'px';
        message(variant.name + ' · ' + labelTime(tick));
      };
      node.onlostpointercapture = end => {
        node.onpointermove = node.onlostpointercapture = null;
        node.style.left = left + 'px';
        if (end.pointerId === e.pointerId && tick !== cue.tick && show.events[index] === cue) {
          attempt(() => replace(index, { ...cue, tick }));
        }
      };
      node.onpointercancel = () => { tick = cue.tick; };
    };
    return node;
  }

  function drawTimeline() {
    const scroll = [timeline.scrollLeft, timeline.scrollTop];
    const latest = show.events.reduce((t, e) => Math.max(t, e.tick / hz), 0);
    const length = Math.min(180, Math.max(10, Math.ceil((latest + 1) / 5) * 5));
    const scale = Math.max(31, (timeline.clientWidth - 142) / length);
    const step = scale < 48 ? 2 : 1;
    const tracks = document.createElement('div');
    tracks.className = 'show-tracks';
    tracks.style.width = (length * scale + 142) + 'px';
    tracks.style.setProperty('--grid', scale * step + 'px');
    const axis = document.createElement('div');
    axis.className = 'show-axis';
    axis.innerHTML = '<strong>Sekunden</strong>';
    for (let t = 0; t <= length; t += step) {
      const label = document.createElement('span');
      label.style.left = (t * scale) + 'px';
      label.textContent = t;
      axis.append(label);
    }
    tracks.append(axis);
    pads.forEach((pad, i) => {
      const row = document.createElement('div');
      row.className = 'show-track';
      const name = document.createElement('strong');
      name.textContent = pad.name;
      row.append(name);
      const lanes = [];
      // Preserve source order and use extra lanes for coincident or close launches.
      const cues = show.events.map((cue, index) => ({ cue, index })).filter(x => x.cue.pad === i);
      cues.sort((a, b) => a.cue.tick - b.cue.tick);
      for (const { cue, index } of cues) {
        const left = cue.tick * scale / hz;
        let lane = lanes.findIndex(x => x + 36 <= left);
        if (lane < 0) lane = lanes.length;
        lanes[lane] = left;
        row.append(marker(cue, index, left, lane, scale));
      }
      row.style.height = (12 + Math.max(1, lanes.length) * 34) + 'px';
      row.onclick = e => {
        if (e.target !== row) return;
        const tick = Math.max(0, Math.min(180 * hz, Math.round(e.offsetX / scale * hz)));
        select(-1, { ...(show.events[selected] ?? draft), tick, pad: i });
      };
      tracks.append(row);
    });
    timeline.replaceChildren(tracks);
    timeline.scrollTo(...scroll);
  }

  function render() {
    const count = show.events.length;
    const shots = show.events.reduce((n, e) => n + (e.salvo ? 5 : 1), 0);
    el('showCount').textContent = count + (count === 1 ? ' Eintrag' : ' Einträge') + ' · ' +
      shots + (shots === 1 ? ' Start' : ' Starts');
    el('showWind').value = show.wind;
    el('showSeed').value = show.seed;
    el('showDamage').checked = show.damage;
    el('showUndo').disabled = !history.length;
    el('showPlay').disabled = !count;
    drawTimeline();
    select(selected);
    timeline.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // Commit only validated snapshots. Even replacing the entire show can be undone.
  function commit(candidate, index = candidate.events.length ? 0 : -1, keepDraft = false) {
    const next = validateShow(candidate);
    history.push({ show, selected, baseline });
    if (history.length > 50) history.shift();
    show = next;
    selected = index;
    if (keepDraft) el('showUndo').disabled = false;
    else render();
  }
  function replace(index, cue) {
    const events = show.events.slice();
    events[index] = cue;
    commit({ ...show, events }, index);
  }
  function undo() {
    if (!history.length) return;
    ({ show, selected, baseline } = history.pop());
    render();
    message('Letzte Änderung rückgängig gemacht.');
  }
  function setPreferences() {
    const seed = number('showSeed', 'Der ganzzahlige Zufallsstartwert');
    const wind = +el('showWind').value, damage = el('showDamage').checked;
    if (seed === show.seed && wind === show.wind && damage === show.damage) return;
    commit({ ...show, seed, wind, damage }, selected, true);
  }
  function checkReady() {
    setPreferences();
    if (!pending) return;
    const cue = readCue();
    if (Object.keys(cue).some(k => cue[k] !== show.events[selected]?.[k])) {
      throw Error('Bitte die geänderten Startdaten erst übernehmen oder einfügen.');
    }
  }
  dialog.querySelector('.cue-fields').oninput = () => {
    pending = true;
    message(selected < 0 ? 'Mit „Einfügen“ einen neuen Start erstellen.' :
      'Mit „Übernehmen“ ändern oder mit „Einfügen“ einen weiteren Start erstellen.');
  };
  for (const id of ['showSeed', 'showDamage', 'showWind']) el(id).onchange = () => attempt(setPreferences);
  el('cueAdd').onclick = () => attempt(() => replace(show.events.length, readCue()));
  el('cueApply').onclick = () => attempt(() => replace(selected, readCue()));
  el('cueCopy').onclick = () => attempt(() => {
    const cue = show.events[selected];
    replace(show.events.length, { ...cue, tick: Math.min(180 * hz, cue.tick + hz) });
  });
  el('cueRemove').onclick = () => {
    const events = show.events.filter((_, i) => i !== selected);
    commit({ ...show, events }, Math.min(selected, events.length - 1));
  };
  el('showUndo').onclick = undo;
  function loadShow(next) {
    commit(next);
    baseline = show.events;
  }
  el('showNew').onclick = () => loadShow(emptyShow());
  el('showExample').onclick = () => loadShow(exampleShow());
  el('showSave').onclick = () => attempt(() => {
    checkReady();
    localStorage.setItem(storageKey, JSON.stringify(show));
    message('Show auf diesem Gerät gespeichert.');
  });
  el('showLoad').onclick = () => attempt(() => {
    const data = localStorage.getItem(storageKey);
    if (data === null) throw Error('Auf diesem Gerät ist noch keine Show gespeichert.');
    loadShow(parseShow(data));
    message('Gespeicherte Show geladen.');
  });
  el('showExport').onclick = () => attempt(() => {
    checkReady();
    const url = URL.createObjectURL(new Blob([JSON.stringify(show, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Firework-Show.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });
  el('showFile').onclick = () => el('showImport').click();
  el('showImport').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1048576) return message('Die Showdatei darf höchstens 1 MB groß sein.', true);
    let text;
    try { text = await file.text(); }
    catch { return message('Die Datei ließ sich nicht lesen.', true); }
    attempt(() => {
      loadShow(parseShow(text));
      message('Show importiert. Die lokale Speicherung bleibt unverändert.');
    });
  };
  el('showPlay').onclick = () => attempt(() => {
    checkReady();
    play(validateShow(show));
    dialog.close();
  });
  el('showClose').onclick = () => dialog.close();
  dialog.onkeydown = e => {
    e.stopPropagation();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.matches('input')) {
      e.preventDefault();
      undo();
    }
  };
  dialog.onkeyup = e => e.stopPropagation();
  window.addEventListener('resize', () => {
    if (!dialog.open) return;
    drawTimeline();
    timeline.querySelector(`[data-event="${selected}"]`)?.setAttribute('aria-pressed', 'true');
  });
  return {
    open() { dialog.showModal(); render(); },
    get show() { return validateShow(show); },
    get edited() { return JSON.stringify(show.events) !== JSON.stringify(baseline); },
    get dialog() { return dialog; },
  };
}
