import { pathToFileURL } from 'node:url';

const tasks = ['firstLaunch', 'variant', 'size', 'damage', 'collapse', 'reset', 'show', 'large'];
const categories = {
  start: 'Erster Start', size: 'Rakete und Größe', aim: 'Zielen', damage: 'Einsturz',
  reset: 'Zurücksetzen', editor: 'Showeditor', controls: 'Steuerung', other: 'Sonstiges',
};

function valid(r) {
  return r?.version === 1 && ['first', 'followup'].includes(r.phase) &&
    tasks.every(key => r[key] === null || (Number.isFinite(r[key]) && r[key] >= 0)) &&
    (r.reset === null || (r.damage !== null && r.reset >= r.damage)) &&
    typeof r.assisted === 'boolean' && Number.isSafeInteger(r.repeats) && r.repeats >= 0 &&
    [r.fun, r.clarity].every(n => Number.isInteger(n) && n >= 1 && n <= 5) &&
    typeof r.help === 'string' &&
    [r.favorite, r.friction].every(s => typeof s === 'string' && s.trim().length > 0) &&
    (r.category === 'none' || Object.hasOwn(categories, r.category));
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const started = r => !r.assisted && r.firstLaunch !== null && r.firstLaunch <= 30;
const completed = r => ['variant', 'size', 'damage', 'reset'].every(k => r[k] !== null && r[k] <= 180);

// Do not publish free text, filenames or exact individual timings. Describe an
// observed action from the same report as the selected problem category.
function example(r) {
  const action = {
    start: ['firstLaunch', 'Erster Start', 30],
    size: ['size', 'Größenwechsel', 180],
    aim: ['damage', 'Erster Schaden', 180],
    damage: ['collapse', 'Erster Einsturz', 180],
    reset: ['reset', 'Neustart nach Gebäudeschaden', 180],
    editor: ['show', 'Erste Show', 180],
    controls: ['variant', 'Raketenwechsel', 180],
  }[r.category];
  if (!action) return r.repeats ? 'Ein Versuch wurde freiwillig wiederholt.' : 'Ein Versuch blieb ohne Wiederholung.';
  const [key, label, seconds] = action;
  if (r[key] === null) return label + ' wurde nicht erfasst.';
  const when = r[key] <= seconds ? ' innerhalb von ' : ' erst nach mehr als ';
  const assisted = key === 'firstLaunch' && r.assisted ? ' mit Hilfe' : '';
  return label + assisted + when + seconds + ' Sekunden.';
}

function group(rows) {
  const count = fn => rows.filter(fn).length;
  const problems = Object.keys(categories).map(category => {
    const matches = rows.filter(r => r.category === category);
    return { category, label: categories[category], count: matches.length,
      example: matches.length ? example(matches[0]) : null };
  });
  const taskStats = Object.fromEntries(tasks.map(key => {
    const times = rows.map(r => r[key]).filter(n => n !== null);
    return [key, { count: times.length, medianSeconds: median(times) }];
  }));
  return {
    count: rows.length, startedIn30: count(started), completedIn180: count(completed),
    both: count(r => started(r) && completed(r)), assisted: count(r => r.assisted),
    funMedian: median(rows.map(r => r.fun)), clarityMedian: median(rows.map(r => r.clarity)),
    repeats: rows.reduce((total, r) => total + r.repeats, 0), tasks: taskStats,
    problemCounts: Object.fromEntries(problems.map(p => [p.category, p.count])),
    topProblems: problems.filter(p => p.count).sort((a, b) => b.count - a.count).slice(0, 2),
  };
}

export function summarize(reports) {
  if (!Array.isArray(reports) || !reports.every(valid)) throw Error('Ungültiger Spieltestbericht.');
  const first = group(reports.filter(r => r.phase === 'first'));
  const followup = group(reports.filter(r => r.phase === 'followup'));
  const missingFirst = Math.max(0, 5 - first.count);
  return {
    sample: {
      requiredFirst: 5, missingFirst, status: missingFirst ? 'unvollständig' : 'vollständig',
      followupAvailable: followup.count > 0,
      timingTargetMet: missingFirst ? null : first.both / first.count >= .8,
      funTargetMet: missingFirst ? null : first.funMedian >= 4,
    },
    first, followup,
  };
}

async function main(directory) {
  const { readdir, readFile } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const files = await readdir(directory, { withFileTypes: true });
  const reports = [];
  for (const entry of files) {
    if (entry.isFile() && /\.json$/i.test(entry.name)) {
      reports.push(JSON.parse(await readFile(join(directory, entry.name), 'utf8')));
    }
  }
  console.log(JSON.stringify(summarize(reports), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3) {
    console.error('Aufruf: node tools/study.mjs reports/study');
    process.exitCode = 1;
  } else {
    try {
      await main(process.argv[2]);
    } catch {
      console.error('Auswertung fehlgeschlagen. Bitte Verzeichnis und JSON-Spieltestberichte der Version 1 prüfen.');
      process.exitCode = 1;
    }
  }
}
