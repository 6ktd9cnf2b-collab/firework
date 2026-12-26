import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';

await withScene(async page => {
  const toggles = ['flash', 'shake', 'autoFollow', 'reduced'];
  const queued = () => page.evaluate(() => {
    const { active, pending } = window.firework.flight;
    return active.length + pending.length;
  });
  async function checkPreferences(enabled) {
    const quality = enabled ? 'balanced' : 'high';
    const master = enabled ? .99 : 1;
    const values = await page.evaluate(() => {
      const { settings, sound } = window.firework;
      return [settings.flash, settings.shake, settings.autoFollow, !!sound.reduced,
        sound.levels.master, settings.quality];
    });
    assert.deepEqual(values, [enabled, enabled, enabled, enabled, master, quality]);
    for (const id of toggles) {
      assert.equal(await page.getAttribute('#' + id, 'aria-pressed'), String(enabled), id);
    }
    assert.equal(await page.inputValue('[data-level=master]'), String(master * 100));
    assert.equal(await page.getAttribute(`[data-quality=${quality}]`, 'aria-pressed'), 'true');
  }
  async function customize() {
    await page.click('#settings');
    await page.locator('[data-level=master]').press('ArrowLeft');
    for (const id of toggles) await page.click('#' + id);
    await page.click('[data-quality=balanced]');
    await checkPreferences(true);
  }

  await checkPreferences(false);
  await customize();
  await page.click('#preferences details summary');
  await page.click('[data-bind=fire]');
  await page.keyboard.press('g');
  assert.ok(await page.isVisible('#bindingWarning'));
  assert.ok((await page.innerText('#bindingWarning')).trim());
  assert.equal(await queued(), 0, 'Tastenkonflikt löst kein Finale aus');
  await page.keyboard.press('k');
  assert.equal(await queued(), 0, 'Neubelegung zündet keine Rakete');
  await page.reload();
  await checkPreferences(true);
  await page.keyboard.press('Space');
  assert.equal(await queued(), 0);
  await page.keyboard.press('k');
  assert.equal(await queued(), 1);
  await page.click('#settings');
  await page.click('#resetPreferences');
  await checkPreferences(false);
  await page.reload();
  await checkPreferences(false);
  await page.keyboard.press('k');
  assert.equal(await queued(), 0);
  await page.keyboard.press('Space');
  assert.equal(await queued(), 1);

  // Both takes use the same show seed and fixed time steps. Change settings
  // while the first rocket is airborne and before the second one launches.
  await page.evaluate(() => {
    const f = window.firework;
    f.events.addEventListener('burst', ({ detail }) => {
      window.bursts.push([f.flight.tick, detail.type, detail.pos.toArray()]);
    });
  });
  async function play(change) {
    await page.evaluate(() => {
      window.bursts = [];
      window.firework.director.play({
        version: 1, wind: 1, damage: true, seed: 1641,
        events: [9, -13].map((x, i) => ({
          tick: i * 120, type: i, size: 3, pad: 1, x, y: 7, salvo: false,
        })),
      });
    });
    await page.keyboard.press('7');
    const pose = () => page.evaluate(() => {
      const { camera, rig } = window.firework;
      return [rig.mode, ...camera.position.toArray(), ...camera.quaternion.toArray(), camera.zoom];
    });
    const start = await pose();
    assert.equal(start[0], 'free');
    await page.evaluate(() => window.firework.frame(.5));
    if (change) {
      await page.keyboard.press('c');
      assert.notEqual((await pose())[0], 'free');
      await customize();
      await page.keyboard.press('Escape');
    }
    for (const dt of [1.05, .05, .55, .28, .17, .5, 7]) {
      await page.evaluate(seconds => window.firework.frame(seconds), dt);
      if (!change) assert.deepEqual(await pose(), start, 'Feste Kamera während des Einsturzes');
    }
    const result = await page.evaluate(() => {
      const { buildings, reactions } = window.firework;
      return { bursts: window.bursts, hits: reactions.history,
        states: buildings.map(b => b.damage.state),
        damage: buildings.map(b => b.damage.snapshot()) };
    });
    await page.click('#stopShow');
    return result;
  }
  const baseline = await play(false);
  assert.equal(baseline.bursts.length, 2);
  assert.ok(baseline.hits.length > 0);
  assert.deepEqual(baseline.states, ['ruin', 'ruin']);
  assert.deepEqual(await play(true), baseline, 'Identische Öffnungszeiten, Treffer und Schäden');
  console.log('Einstellungen, Tastenbelegung und gleichbleibende Show geprüft');
}, { width: 960, height: 640 });
