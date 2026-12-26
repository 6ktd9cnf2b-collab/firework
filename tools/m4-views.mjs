import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { withScene } from './browser.mjs';

const directory = 'reports/m4/views';
const width = 1600, height = 900;
await mkdir(directory, { recursive: true });

await withScene(async page => {
  await page.keyboard.press('h');
  for (const [index, name] of ['kai', 'ufer', 'daecher'].entries()) {
    const shots = await page.evaluate(i => {
      const f = window.firework;
      f.reset();
      f.ui.state.damage = true;
      f.ui.recall(i, true);
      const canvas = f.renderer.domElement, gl = f.renderer.getContext();
      const pixels = new Uint8Array(canvas.width * canvas.height * 4);
      let original;
      function capture(phase, dt) {
        f.frame(dt);
        // Sample the rendered frame before WebGL discards its drawing buffer.
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        original ??= pixels.slice();
        let changed = 0, clipped = 0, samples = 0, low = 255, high = 0;
        for (let y = 0; y < canvas.height; y += 4) {
          for (let x = 0; x < canvas.width; x += 4) {
            const p = 4 * (y * canvas.width + x);
            const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
            const luma = .2126 * r + .7152 * g + .0722 * b;
            low = Math.min(low, luma);
            high = Math.max(high, luma);
            if (luma >= 253) clipped++;
            if (Math.abs(r - original[p]) + Math.abs(g - original[p + 1]) +
                Math.abs(b - original[p + 2]) > 24) changed++;
            samples++;
          }
        }
        return {
          phase, jpeg: canvas.toDataURL('image/jpeg', .94).split(',')[1],
          dimensions: [canvas.width, canvas.height], error: gl.getError(), lost: gl.isContextLost(),
          camera: [...f.camera.matrixWorld.elements, ...f.camera.projectionMatrix.elements],
          range: high - low, changed: changed / samples, clipped: clipped / samples,
          states: f.buildings.map(b => b.damage.state), moving: f.buildings.map(b => b.damage.moving),
          smoke: f.smoke.count, lights: f.lighting.lamps.filter(l => l.intensity > 0).length,
        };
      }

      const before = capture('vor', 0);
      f.flight.launch({ type: 0, size: 3 }).target.set(9, 7, 1.8);
      f.flight.launch({ type: 2, size: 3, delay: .16 }).target.set(-13, 7, 1.8);
      // The blue bloom opens a little later, lighting the falling masonry and smoke.
      f.flight.launch({ type: 1, size: 1, delay: .46 }).target.set(1, 6, 1.2);
      return [before, capture('waehrend', 2.12), capture('nach', 8)];
    }, index);

    for (const shot of shots) {
      const path = `${directory}/${index + 7}-${name}-${shot.phase}.jpg`;
      await writeFile(path, Buffer.from(shot.jpeg, 'base64'));
      console.log(path, 'Geändert', (100 * shot.changed).toFixed(2) + '%',
        'Weißanteil', (100 * shot.clipped).toFixed(2) + '%');
      assert.deepEqual(shot.dimensions, [width, height]);
      assert.ok(!shot.lost && !shot.error, 'WebGL-Fehler in ' + path);
      assert.deepEqual(shot.camera, shots[0].camera, 'Kamerabewegung in ' + path);
      assert.ok(shot.range > 35 && shot.clipped < .25, 'Auffällige Belichtung in ' + path);
      if (shot.phase !== 'vor') assert.ok(shot.changed > .005, 'Kaum Bildänderung in ' + path);
    }
    const [before, during, after] = shots;
    assert.deepEqual(before.states, ['intact', 'intact']);
    assert.ok(during.moving.every(n => n > 0) && during.smoke >= 2 && during.lights >= 2);
    assert.deepEqual(after.states, ['ruin', 'ruin']);
    assert.deepEqual([...after.moving, after.smoke, after.lights], [0, 0, 0, 0]);
  }
}, { width, height });
