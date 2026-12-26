import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';

const limits = {
  high: { particles: 300000, lights: 4, smoke: 18, shadows: 1 },
  balanced: { particles: 150000, lights: 2, smoke: 8, shadows: 0 },
};

await withScene(async page => {
  await page.click('#settings');
  for (const count of [25, 40]) {
    const damage = count === 40;
    let reference;
    for (const profiles of [['high'], ['balanced'], ['high', 'balanced', 'high']]) {
      const result = await page.evaluate(({ count, damage, profiles }) => {
        const f = window.firework;
        const events = [], samples = [];
        function select(profile) {
          document.querySelector('[data-quality="' + profile + '"]').click();
          if (f.settings.quality !== profile) throw Error('Profilwechsel fehlgeschlagen: ' + profile);
        }
        function record({ detail: r }) {
          events.push({
            tick: f.flight.tick, id: r.id, shape: r.variant.shape, type: r.type,
            size: r.size, seed: r.seed, position: r.pos.toArray(),
          });
        }
        function snapshot() {
          return f.buildings.map(({ damage }) => damage.blocks.map(b => ({
            loose: b.loose, marked: !!b.cracks.parent, moving: b.moving,
            position: b.piece.position.toArray(), rotation: b.piece.quaternion.toArray(),
          })));
        }

        select(profiles[0]);
        f.reset();
        f.ui.state.damage = damage;
        f.events.addEventListener('burst', record);
        for (let i = 0; i < count; i++) {
          const rocket = f.flight.launch({ type: i % 12, size: i % 4 });
          rocket.target.set((i % 9 - 4) * 4, 9 + i % 5, 1.8);
        }
        for (const [i, profile] of profiles.entries()) {
          if (i) select(profile);
          f.frame(i ? 1 / 120 : 1.8);
          samples.push({
            profile: f.settings.quality, ...f.sparks.stats, smoke: f.smoke.count,
            shadows: f.lighting.lamps.filter(light => light.castShadow).length,
            lit: f.lighting.lamps.filter(light => light.intensity > 0).length,
          });
        }
        // Compare geometry at exactly the same simulation tick, including after switches.
        f.frame(2.8 - f.flight.time);
        const state = { events, tick: f.flight.tick, buildings: snapshot() };
        f.frame(7);
        f.events.removeEventListener('burst', record);
        const gl = f.renderer.getContext();
        return { samples, state, idle: [f.flight.active.length, f.flight.pending.length,
          f.smoke.count, f.sparks.stats.blooms, f.sparks.stats.particles, f.sparks.stats.lights,
          gl.getError(), Number(gl.isContextLost())] };
      }, { count, damage, profiles });

      const { state, samples, idle } = result;
      assert.deepEqual(samples.map(s => s.profile), profiles);
      for (const s of samples) {
        const budget = limits[s.profile];
        assert.equal(s.blooms, count, 'Blüte beim Profilwechsel verloren');
        assert.equal(s.lights, s.lit);
        assert.equal(s.shadows, budget.shadows);
        for (const key of ['particles', 'lights', 'smoke']) {
          assert.ok(s[key] > 0 && s[key] <= budget[key], s.profile + ' ' + key + ': ' + s[key]);
        }
      }
      assert.equal(state.tick, 336);
      assert.equal(state.events.length, count);
      assert.equal(new Set(state.events.map(e => e.id)).size, count);
      assert.equal(new Set(state.events.map(e => e.shape)).size, 6);
      for (const building of state.buildings) {
        assert.equal(building.some(b => b.loose || b.marked), damage);
      }
      reference ??= state;
      assert.deepEqual(state, reference, 'Grafikprofil verändert Ereignisse oder Gebäudeschäden');
      assert.deepEqual(idle, Array(8).fill(0), 'Rückstände oder WebGL-Fehler');
    }
    console.log(count, 'Blüten mit identischen Ereignissen, Schäden und eingehaltenen Profilgrenzen');
  }
}, { width: 480, height: 270 });
