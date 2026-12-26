// Fixed framing and grayscale keep the comparison about motion and silhouette.
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { withScene } from './browser.mjs';

const fps = 22;
const shapes = ['willow', 'sphere', 'ring', 'spiral', 'comet', 'cascade'];
const output = 'docs/m2/families';
await mkdir(output, { recursive: true });

await withScene(async page => {
  await page.keyboard.press('h');
  for (const [type, shape] of shapes.entries()) {
    await page.evaluate(({ type, shape }) => {
      const game = window.firework;
      game.ui.state.damage = false;
      game.reset();
      const rocket = game.flight.launch({ type, size: 2 });
      if (rocket.variant?.shape !== shape) throw Error('Unerwartete Effektfamilie bei Typ ' + type);
      rocket.target.set(0, 17, 1.8);
      game.frame(1.38);
    }, { type, shape });

    const frames = [];
    for (let i = 0; i < fps * 3.5; i++) {
      if (i) await page.evaluate(dt => window.firework.frame(dt), 1 / fps);
      frames.push(await page.screenshot({ type: 'jpeg', quality: 94 }));
    }
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe',
      '-framerate', String(fps), '-c:v', 'mjpeg', '-i', 'pipe:0', '-vf', 'hue=s=0',
      '-an', '-c:v', 'libx264', '-crf', '24', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart', output + '/' + shape + '.mp4'],
    { input: Buffer.concat(frames) });
  }
}, { width: 768, height: 432 });
