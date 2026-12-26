import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

const { values: { resume } } = parseArgs({ options: { resume: { type: 'boolean' } } });
const directory = 'reports/m4/performance';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');
function checkTree() {
  assert.equal(git('rev-parse', 'HEAD'), commit, 'Der Commit hat sich während der Messung geändert.');
  assert.equal(git('status', '--porcelain'), '', 'Die Referenzmessung braucht einen sauberen Arbeitsbaum.');
}

const runs = [];
for (let round = 1; round <= 3; round++) {
  for (const scenario of ['single', 'finale', 'collapse']) {
    for (const quality of ['high', 'balanced']) {
      const file = directory + '/' + scenario + '-' + quality + '-' + round + '.json';
      runs.push({ scenario, quality, file });
    }
  }
}

function verify(r, { scenario, quality, file }) {
  assert.equal(r.commit, commit, file + ' stammt von einem anderen Commit.');
  assert.equal(r.dirty, false, file);
  assert.equal(r.scenario, scenario);
  assert.equal(r.quality, quality);
  assert.equal(r.profile, quality === 'high' ? 'Hoch' : 'Ausgewogen');
  assert.deepEqual(r.resolution, [1920, 1080]);
  assert.equal(r.cpu, 'Apple M2 Pro');
  assert.equal(r.logicalCores, 12);
  assert.equal(r.ramBytes, 16 * 1024 ** 3);
  assert.equal(r.platform, 'darwin');
  assert.equal(r.arch, 'arm64');
  assert.match(r.renderer, /Metal.*Apple M2 Pro/);
  assert.equal(r.warmup, 15);
  assert.equal(r.seconds, 60);
  assert.equal(r.slowMs, 0);
  assert.equal(r.seed, 1641);
  assert.deepEqual(r.placeholders, []);
  assert.ok(r.samples > 0 && r.cpuSubmissionMs && r.peakJSHeapBytes > 0);
  assert.ok(r.audio === 'running' && r.reflections && r.peaks.voices > 0);
  assert.equal(r.peaks.visible, scenario === 'single' ? 1 : 25);
  if (scenario === 'collapse') {
    assert.equal(r.overlap.length, 10);
    assert.ok(r.overlap.every(c => c?.frames > 0 && c.example.concurrentCollapses === 2));
  }
  assert.ok(['median', 'p95', 'p99'].every(k => Number.isFinite(r.frameMs[k]) && r.frameMs[k] > 0));
  assert.deepEqual(r.limits, { p95: 16.7, p99: 33.3 });
  assert.equal(r.passed, r.frameMs.p95 <= 16.7 && r.frameMs.p99 <= 33.3);
}

checkTree();
await mkdir(directory, { recursive: true });
if (resume) {
  // Validate the entire saved set before starting even one new measurement.
  for (const run of runs) {
    if (!existsSync(run.file)) continue;
    run.report = JSON.parse(await readFile(run.file, 'utf8'));
    verify(run.report, run);
  }
} else if (runs.some(run => existsSync(run.file))) {
  // Keep the previous series separate, even when repeating the same commit.
  await rename(directory, directory + '-' + Date.now());
  await mkdir(directory);
}

console.log('M4 · ' + commit + ' · 1920 × 1080');
if (runs.some(run => !run.report)) execFileSync(process.execPath, ['tools/build.mjs'], { stdio: 'inherit' });
const failures = [];
for (const [i, run] of runs.entries()) {
  const { scenario, quality, file } = run;
  const prefix = '[' + (i + 1) + '/' + runs.length + '] ' + file;
  if (!run.report) {
    checkTree();
    console.log(prefix + ' · 15 s aufwärmen, 60 s messen');
    const balanced = quality === 'balanced';
    execFileSync(process.execPath, ['tools/bench.mjs', scenario, ...(balanced ? ['--balanced'] : [])],
      { stdio: ['ignore', 'ignore', 'inherit'] });
    checkTree();
    const json = await readFile('reports/' + scenario + (balanced ? '-balanced' : '') + '.json', 'utf8');
    run.report = JSON.parse(json);
    verify(run.report, run);
    await writeFile(file + '.tmp', json);
    await rename(file + '.tmp', file);
  } else console.log(prefix + ' · übernommen');
  const { frameMs: { median, p95, p99 }, passed, samples } = run.report;
  const missed = quality === 'high' && !passed;
  if (missed) failures.push(file);
  console.log(`  ${samples} Bilder · Median ${median} ms · p95 ${p95} ms · p99 ${p99} ms` +
    (missed ? ' · Grenzwert überschritten' : ''));
}
checkTree();
assert.equal(failures.length, 0, 'Hoch überschreitet die Grenzwerte in ' + failures.join(', '));
console.log('Alle 18 Messungen vollständig. Hoch erfüllt p95 ≤ 16,7 ms und p99 ≤ 33,3 ms.');
