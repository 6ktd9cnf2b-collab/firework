import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { withScene } from './browser.mjs';
import { distribution } from '../src/metrics.js';

const mode = process.argv[2];
if (!['light', 'smoke'].includes(mode)) throw Error('Aufruf: node tools/compare.mjs light|smoke');
const smoke = mode === 'smoke';
const variants = smoke ? [{ smoke: false }, { smoke: true }] :
  [0, 1, 2, 3].map(n => ({ lighting: n >= 1, shadows: n >= 2, reflections: n >= 3 }));
const options = { smoke, start: smoke ? 1.55 : 1.4, warmup: 60, frames: 160, dt: 1 / 120 };
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');
const dirty = Boolean(git('status', '--porcelain', '--', 'src', 'tools', 'package-lock.json'));

// Run in the game page. A new copy of the exact same sequence follows each warmup.
async function measure({ settings, smoke, start, warmup, frames, dt }) {
  const app = window.firework;
  const gl = app.renderer.getContext();
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const pixel = new Uint8Array(4);
  const next = () => new Promise(requestAnimationFrame);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  function restart() {
    Object.assign(app.settings, settings);
    app.ui.state.damage = false;
    app.reset();
    for (let i = 0; i < (smoke ? 25 : 3); i++) {
      const r = app.flight.launch({ type: i % 12, size: smoke ? i % 4 : 2 });
      r.target.set(smoke ? (i - 12) * 1.5 : (i - 1) * 7, 16, 5.5);
    }
    app.frame(start);
    sync();
  }
  restart();
  for (let i = 0; i < warmup; i++) {
    await next();
    app.frame(dt);
    sync();
  }

  restart();
  const queries = [], frame = [], gpu = [];
  if (timer) gl.getParameter(timer.GPU_DISJOINT_EXT); // Discard the warmup flag.
  for (let i = 0; i < frames; i++) {
    await next();
    const q = timer && gl.createQuery();
    const t = performance.now();
    if (q) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
    app.frame(dt);
    if (q) {
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      queries.push(q);
    }
    sync();
    frame.push(performance.now() - t);
  }
  // Give the browser several turns to publish results. Never poll on the hot path.
  for (let i = 0; i < 10 && queries.length; i++) {
    await next();
    if (i >= 2 && gl.getQueryParameter(queries.at(-1), gl.QUERY_RESULT_AVAILABLE)) break;
  }
  const disjoint = timer && gl.getParameter(timer.GPU_DISJOINT_EXT);
  for (const q of queries) {
    if (!disjoint && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
      const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
      if (ns > 0) gpu.push(ns / 1e6);
    }
    gl.deleteQuery(q);
  }
  if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL-Messung fehlgeschlagen');
  return { frame, gpu, disjoint };
}

function summarize(runs) {
  const gpu = runs.flatMap(r => r.gpu);
  const frame = runs.flatMap(r => r.frame);
  return { frameMs: distribution(frame), gpuSamples: gpu.length,
    gpuMs: gpu.length === frame.length ? distribution(gpu) : null };
}

function delta(a, b) {
  if (!a || !b) return null;
  return { median: +(b.median - a.median).toFixed(3), p95: +(b.p95 - a.p95).toFixed(3) };
}

const report = await withScene(async (page, browser) => {
  await page.keyboard.press('h');
  const info = await page.evaluate(() => {
    const gl = window.firework.renderer.getContext();
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    return { renderer: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      resolution: [gl.drawingBufferWidth, gl.drawingBufferHeight], seed: window.firework.flight.seed };
  });
  if (info.resolution.join('x') !== '1920x1080') throw Error('Unerwartete Auflösung');
  const runs = variants.map(() => []);
  const order = [...variants.keys()];
  // Reverse the order in pass two to reduce thermal and clock bias.
  for (const index of [...order, ...order.reverse()]) {
    runs[index].push(await page.evaluate(measure, { ...options, settings: variants[index] }));
  }
  const results = variants.map((settings, i) => ({
    settings, ...summarize(runs[i]),
    passes: runs[i].map(r => ({ ...summarize([r]), disjoint: r.disjoint })),
  }));
  const deltas = results.slice(1).map((current, i) => ({
    feature: smoke ? 'smoke' : ['lighting', 'shadows', 'reflections'][i],
    gpuMs: delta(results[i].gpuMs, current.gpuMs), frameMs: delta(results[i].frameMs, current.frameMs),
  }));
  return { commit, dirty, timestamp: new Date().toISOString(), chromium: browser.version(),
    ...info, profile: 'Hoch', ...options, results, deltas,
    method: 'Two passes in opposite order. Pooled percentiles, deltas to preceding configuration. Frame includes 1px readback. Missing, disjoint or incomplete GPU timings yield null.' };
}, { width: 1920, height: 1080, uncapped: true });

const dir = 'docs/m2/' + (smoke ? 'smoke' : 'lighting');
await mkdir(dir, { recursive: true });
await writeFile(dir + '/costs.json', JSON.stringify(report, null, 2) + '\n');
console.log(dir + '/costs.json', report.deltas);
