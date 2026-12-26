import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { withScene } from './browser.mjs';
import { physicsLimits } from '../src/quality.js';

const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const limits = physicsLimits({ quality: 'high' });
const report = await withScene(async (page, browser) => {
  // A real gesture unlocks Web Audio. Keep the same page, renderer and pools for all runs.
  await page.click('#fire');
  await page.waitForFunction(() => window.firework.sound.context?.state === 'running');
  const info = await page.evaluate(() => {
    const f = window.firework, env = f.reactions, gl = f.renderer.getContext();
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const pixel = new Uint8Array(4);
    function sync() {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL failure');
    }
    function geometry() {
      return JSON.stringify({
        sections: f.buildings.flatMap(b => b.damage.blocks.map(x =>
          [x.piece.matrixWorld.elements, x.collider.min, x.collider.max, x.mesh.material === x.original])),
        fixtures: env.objects.map(o => [o.id, o.broken, o.box.min, o.box.max, o.root?.matrixWorld.elements,
          o.light?.intensity, o.bulbs?.map(m => m.visible), !!o.hole?.parent]),
        lights: f.lighting.lamps.map(l => [l.visible, l.intensity]),
        exposure: f.renderer.toneMappingExposure,
      });
    }
    function residual() {
      return f.flight.active.length + f.flight.pending.length + f.smoke.count + f.sound.voices.size +
        f.sparks.stats.blooms + f.sparks.stats.particles + f.sparks.stats.lights +
        env.history.length + env.moving + env.effects.count + env.maxContacts +
        f.buildings.reduce((n, b) => n + b.damage.awake + b.damage.broken + b.damage.marked +
          b.damage.moving + b.fragments + b.movingFragments + b.motes +
          b.ruins.instances + b.ruins.colliders.length, 0);
    }
    f.settings.quality = 'high';
    f.ui.state.damage = true;
    f.reset();
    f.frame(0);
    sync();
    const original = geometry();
    const bursts = [], impacts = [];
    f.events.addEventListener('burst', e => bursts.push(e.detail.id));
    f.events.addEventListener('impact', e => impacts.push(e.detail));
    window.checks = { sync, bursts, impacts, residual, restored: () => geometry() === original };
    return { renderer: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      resolution: [gl.drawingBufferWidth, gl.drawingBufferHeight], quality: f.settings.quality };
  });
  assert.deepEqual(info.resolution, [1920, 1080]);

  const rounds = [];
  let warmup, referenceEvents;
  for (let i = 0; i <= 10; i++) {
    await page.evaluate(() => {
      const f = window.firework, c = window.checks;
      c.bursts.length = c.impacts.length = 0;
      f.reset(); // The post-reset observation frame advanced the previous clock.
      f.ui.state.damage = true;
      document.querySelector('#finale').click();
      f.rig.setMode('free');
      f.frame(2.2);
      c.sync();
      c.eye = f.camera.position.clone();
      c.orientation = f.camera.quaternion.clone();
    });
    await page.mouse.move(840, 480);
    await page.mouse.down();
    await page.mouse.move(888, 461, { steps: 3 });
    await page.mouse.up();
    await page.keyboard.down('w');
    const peak = await page.evaluate(() => {
      const f = window.firework, c = window.checks;
      f.frame(.05);
      c.sync();
      return { tick: f.flight.tick, ...f.sparks.stats, smoke: f.smoke.count, voices: f.sound.voices.size,
        moving: f.buildings.map(b => b.damage.moving), movingProps: f.reactions.moving,
        fragments: f.buildings.reduce((n, b) => n + b.fragments, f.reactions.effects.count),
        translation: f.camera.position.distanceTo(c.eye), rotation: f.camera.quaternion.angleTo(c.orientation) };
    });
    await page.keyboard.up('w');
    assert.equal(peak.tick, 270);
    assert.ok(peak.translation > .4 && peak.rotation > .1);
    assert.equal(peak.blooms, 25);
    assert.ok(peak.moving.length === 2 && peak.moving.every(n => n > 0));
    assert.ok(peak.moving[0] + peak.moving[1] + peak.movingProps <= limits.bodies);
    assert.ok(peak.fragments > 0 && peak.fragments <= limits.fragments && peak.voices <= 32);
    assert.ok(peak.lights > 0 && peak.particles > 0 && peak.smoke > 0);

    const settled = await page.evaluate(() => {
      const f = window.firework, env = f.reactions, c = window.checks;
      f.frame(.35);
      f.frame(5.5);
      c.sync();
      const p = f.camera.position.clone();
      const ruins = f.buildings.map(b => {
        const solid = box => !box.isEmpty() && b.contains(box.getCenter(p));
        return { state: b.damage.state, broken: b.damage.broken, colliders: b.ruins.colliders.length,
          instances: b.ruins.instances, solid: b.ruins.colliders.every(solid) &&
            b.damage.blocks.every(x => solid(x.collider) && Math.abs(x.collider.min.y) < 1e-5) };
      });
      return { ruins, events: env.history.map(e => [e.id, e.source, e.tick]),
        delivered: JSON.stringify(c.impacts) === JSON.stringify(env.history),
        bursts: c.bursts.length, distinct: new Set(c.bursts).size, maxContacts: env.maxContacts,
        moving: env.effects.count + env.moving + f.buildings.reduce((n, b) =>
          n + b.damage.awake + b.damage.moving + b.movingFragments + b.motes, 0),
        rockets: f.flight.active.length + f.flight.pending.length + f.sparks.stats.blooms };
    });
    const { events, ...end } = settled;
    assert.equal(end.bursts, 25);
    assert.equal(end.distinct, 25);
    assert.ok(end.delivered && events.length > 0 && new Set(events.map(e => e[0])).size === events.length);
    assert.ok(events.some(([, source]) => /^(hall|residence)-/.test(source)), 'No debris impact');
    referenceEvents ??= events;
    assert.deepEqual(events, referenceEvents);
    assert.ok(end.maxContacts > 0 && end.maxContacts <= limits.collisions);
    assert.equal(end.moving + end.rockets, 0);
    assert.deepEqual(end.ruins.map(r => r.broken), [18, 25]);
    assert.ok(end.ruins.every(r => r.state === 'ruin' && r.colliders > 0 && r.instances > 0 && r.solid));

    const reset = await page.evaluate(() => {
      const f = window.firework, c = window.checks;
      const click = selector => document.querySelector(selector).click();
      if (!f.ui.state.salvo) click('#salvo');
      click('#fire');
      f.frame(.1);
      c.sync();
      const pending = f.flight.pending.length, voices = f.sound.voices.size;
      const start = performance.now();
      click('#reset');
      f.frame(1 / 60);
      c.sync();
      const ms = +(performance.now() - start).toFixed(2);
      const immediate = c.residual();
      f.frame(1); // All four queued launches would be active by now.
      c.sync();
      return { pending, voices, ms, immediate, residual: c.residual(), restored: c.restored(),
        pools: { chips: f.buildings.map(b => b.capacity), ruins: f.buildings.map(b => b.ruins.capacity),
          impacts: f.reactions.effects.capacity, sceneChildren: f.scene.children.length,
          ...f.renderer.info.memory } };
    });
    assert.ok(reset.pending === 4 && reset.voices > 0 && reset.voices <= 32);
    assert.ok(reset.ms < 2000 && reset.immediate === 0 && reset.residual === 0 && reset.restored);
    const round = { peak, end, reset };
    if (!i) warmup = round;
    else {
      assert.deepEqual(reset.pools, warmup.reset.pools);
      rounds.push(round);
    }
  }
  return { commit, timestamp: new Date().toISOString(), chromium: browser.version(), ...info,
    limits, events: referenceEvents, warmup, rounds, maxResetMs: Math.max(...rounds.map(r => r.reset.ms)) };
}, { width: 1920, height: 1080 });

await mkdir('reports', { recursive: true });
await writeFile('reports/finale-reset.json', JSON.stringify(report, null, 2) + '\n');
console.log('Finale, camera input, collisions and ten resets passed', report.maxResetMs, 'ms');
