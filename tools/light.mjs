import { mkdir } from 'node:fs/promises';
import { withScene } from './browser.mjs';

const directory = 'docs/m2/lighting';
await mkdir(directory, { recursive: true });

await withScene(async page => {
  await page.keyboard.press('h');
  const capture = name => page.screenshot({
    path: `${directory}/${name}.jpg`, type: 'jpeg', quality: 92,
  });
  const prepare = index => page.evaluate(i => {
    const f = window.firework;
    f.reset();
    f.ui.state.damage = false;
    f.ui.recall(i, true);
    f.frame(0);
  }, index);

  for (const [index, name] of ['kai', 'ufer', 'daecher'].entries()) {
    await prepare(index);
    await capture(name + '-vor');
    await page.evaluate(() => {
      const f = window.firework;
      const rocket = f.flight.launch({ type: 2, size: 2 });
      rocket.target.set(4, 13, 5.5);
      f.frame(rocket.variant.flight + .32);
    });
    await capture(name + '-waehrend');
    await page.evaluate(() => window.firework.frame(8));
    await capture(name + '-nach');
  }

  await prepare(1);
  await page.evaluate(() => {
    const f = window.firework;
    for (const type of [0, 1, 2]) {
      const rocket = f.flight.launch({ type, size: 2 });
      rocket.target.set((type - 1) * 7, 16, 5.5);
    }
    f.frame(1.84);
  });
  await capture('ufer-dreifach');
});
