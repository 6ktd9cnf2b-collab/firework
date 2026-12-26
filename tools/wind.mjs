import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { withScene } from './browser.mjs';

const dir = 'docs/m2/smoke';
await mkdir(dir, { recursive: true });

await withScene(async page => {
  await page.keyboard.press('h');
  for (const [name, wind] of [['links', -1], ['still', 0], ['rechts', 1], ['licht', 0]]) {
    await page.evaluate(({ wind, illuminate }) => {
      const f = window.firework;
      f.reset();
      f.settings.wind = wind;
      f.ui.state.damage = false;
      f.flight.launch({ type: 2, size: 2 }).target.set(1, 17, 1.8);
      if (illuminate) {
        f.frame(2.45);
        f.flight.launch({ type: 1, size: 2 }).target.set(1, 17, -3);
        f.frame(4.25 - 2.45);
      } else {
        f.frame(4.5);
      }
    }, { wind, illuminate: name === 'licht' });
    await page.screenshot({ path: dir + '/' + name + '.jpg', quality: 94 });
    const remaining = await page.evaluate(() => {
      const f = window.firework;
      f.frame(61);
      return { active: f.flight.active.length, smoke: f.smoke.count };
    });
    assert.deepEqual(remaining, { active: 0, smoke: 0 }, name + ': Effekte nach 61 Sekunden noch aktiv');
  }
}, { width: 1280, height: 720 });
