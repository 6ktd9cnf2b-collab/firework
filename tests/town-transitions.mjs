import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';

const frame = (page, dt) => page.evaluate(t => window.firework.frame(t), dt);
async function keys(page, ...codes) {
  for (const key of codes) await page.keyboard.press(key);
}

for (const [width, height] of [[375, 812], [768, 1024]]) {
  await withScene(async page => {
    await page.tap('#camera');
    await frame(page, .1);
    await page.tap('#camera');
    await frame(page, .1);
    const result = await page.evaluate(() => {
      const { camera, rig, town, ui } = window.firework;
      const target = ui.state.target.clone().project(camera);
      return [rig.mode, town.root.visible, rig.blocked(camera.position),
        town.occluded(camera.position, ui.state.target), target.toArray().every(n => Math.abs(n) <= 1)];
    });
    assert.deepEqual(result, ['free', true, false, false, true], 'Freie Sicht auf den Hafen bei ' + width);
    for (const selector of ['#tip span', '#finale']) {
      const box = await page.locator(selector).boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width, 'Hafenhinweis im Bild bei ' + width);
    }
  }, { width, height, hasTouch: true });
}

await withScene(async page => {
  const mode = () => page.evaluate(() => window.firework.rig.mode);
  const visible = () => page.evaluate(() => {
    const { camera, flight, town } = window.firework;
    const shot = flight.active.find(r => r.variant.shape === 'cracker' && r.opened);
    return !!shot && town.root.visible && shot.pos.clone().project(camera).toArray().every(n => Math.abs(n) <= 1);
  });
  await keys(page, 'Space');
  await frame(page, .5);
  await keys(page, 'n', 'e', 'Space');
  await frame(page, 1.35);
  assert.ok(await visible());
  await keys(page, 'n', 'Space');
  await frame(page, 8);
  await keys(page, 'j');
  for (let run = 0; run < 2; run++) {
    if (run) await page.click('#restartShow');
    await frame(page, .4);
    assert.equal(await mode(), 'overview');
    await frame(page, 1.45);
    assert.equal(await mode(), 'walk');
    assert.ok(await visible(), 'Böller im Bild der Wiederholung');
    await frame(page, .1);
    assert.equal(await mode(), 'overview');
    await frame(page, 8);
  }
  await page.click('#stopShow');

  const toggle = async () => {
    await page.click('#settings');
    await page.click('#autoFollow');
    await keys(page, 'Escape');
  };
  await keys(page, 'n', 'Escape');
  const pitch = () => page.evaluate(() => window.firework.camera.rotation.x);
  const start = await pitch();
  await toggle();
  await keys(page, '2', 'e', 'Space');
  await frame(page, 2.6);
  assert.ok(await page.evaluate(() => !!window.firework.rig.watch));
  assert.ok(await pitch() > start);
  await toggle();
  assert.equal(await pitch(), start);
  await frame(page, .4);
  assert.equal(await mode(), 'walk');
  assert.equal(await page.evaluate(() => !!window.firework.rig.watch), false);
  assert.equal(await pitch(), start);

  await keys(page, 'n', 'r');
  await page.click('#settings');
  await page.click('#bindings summary');
  await page.click('[data-bind=fire]');
  await keys(page, 'ArrowRight', 'Escape', 'n', 'e', 't');
  const focused = () => page.evaluate(() => document.activeElement.dataset.type);
  const previous = await focused();
  await keys(page, 'ArrowRight');
  assert.notEqual(await focused(), previous);
  const queue = () => page.evaluate(() => {
    const { flight, placement } = window.firework;
    return [placement.placed.length, flight.pending.length + flight.active.length];
  });
  assert.deepEqual(await queue(), [1, 0], 'Pfeiltaste im Katalog bewegt nur den Fokus');
  await keys(page, 'Escape', 'ArrowRight');
  assert.deepEqual(await queue(), [0, 1], 'Eigene Belegung bleibt im Spiel aktiv');
  console.log('Hafensicht, gemischte Wiederholung, Verfolgung und eigene Katalogtasten geprüft');

  // Escape can deliver the previous unlock after reset has started a new
  // mouse session. Simulate a browser that refuses the second lock.
  await keys(page, 'Escape');
  await page.evaluate(() => {
    document.querySelector('#view').requestPointerLock = undefined;
    document.querySelector('#reset').click();
    document.dispatchEvent(new Event('pointerlockchange'));
  });
  await page.mouse.move(400, 270);
  const yaw = () => page.evaluate(() => window.firework.camera.rotation.y);
  const before = await yaw();
  await page.mouse.move(640, 380, { steps: 4 });
  assert.ok(await yaw() < before - .3, 'Verspätete Mausfreigabe nach Reset beendet den neuen Mausblick nicht');
  await keys(page, 'Escape');
  assert.equal(await page.locator('#hud.looking').count(), 0);
}, { width: 1024, height: 768 });

await withScene(async page => {
  await page.click('#town');
  await frame(page, 0);
  assert.ok(await page.evaluate(() => matchMedia('(pointer:coarse)').matches));
  await page.mouse.click(512, 460);
  await page.mouse.move(580, 510, { steps: 5 });
  await page.mouse.click(580, 510);
  await frame(page, .016);
  assert.ok(await page.evaluate(() => window.firework.camera.rotation.y < 0));
  assert.equal(await page.innerText('#placedCount'), '1');
  await page.touchscreen.tap(512, 530);
  assert.equal(await page.innerText('#placedCount'), '2');
  assert.equal(await page.locator('#hud.looking').count(), 0);
  console.log('Maus und anschließende Touch-Platzierung am selben Gerät geprüft');
}, { width: 1024, height: 768, hasTouch: true });
