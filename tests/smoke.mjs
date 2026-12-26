import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';

await withScene(async page => {
  const state = await page.evaluate(() => {
    const f = window.firework;
    for(let i=0; i<6; i++) f.frame(1/60);
    const t = f.time;
    const gl = f.renderer.getContext();
    const pixels = new Uint8Array(4*gl.drawingBufferHeight);
    gl.readPixels(gl.drawingBufferWidth/2,0,1,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const colors = new Set(new Uint32Array(pixels.buffer));
    f.reset();
    return { t, reset:f.time, pieces:f.house.pieces.length,
      error:gl.getError(), colors:colors.size, lost:gl.isContextLost() };
  });
  assert.ok(state.t > .08 && state.reset===0);
  assert.equal(state.pieces,18);
  assert.ok(state.colors>12, 'Leeres Bild');
  assert.equal(state.error,0);
  assert.equal(state.lost,false);
  await page.screenshot({path:'.build/smoke.png'});
  console.log('Offline-Start, Szenenaufbau, Bild und Reset OK',state);
});
