import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { withScene } from './browser.mjs';

const fps = 30, seconds = 7;
const views = [
  { name: 'ground', eye: [-5, 1.65, 30], target: [-2, 6.4, -2] },
  { name: 'overview', eye: [17, 22, 32], target: [-1, 5, -1] },
];

await mkdir('reports', { recursive: true });
await withScene(async page => {
  await page.keyboard.press('h');
  for (const view of views) {
    await page.evaluate(({ eye, target }) => {
      const f = window.firework;
      f.reset();
      f.ui.state.damage = true;
      f.rig.setMode('free');
      f.camera.position.fromArray(eye);
      f.camera.lookAt(...target);
      f.flight.launch({ type: 4, size: 3, delay: .3 }).target.set(9, 7, 1.8);
      f.flight.launch({ type: 8, size: 3, delay: .9 }).target.set(-13, 7, 1.8);
    }, view);

    const frames = [];
    for (let i = 0; i < fps * seconds; i++) {
      // Read before WebGL discards the drawing buffer at the end of the task.
      const jpeg = await page.evaluate(dt => {
        const f = window.firework;
        f.frame(dt);
        return f.renderer.domElement.toDataURL('image/jpeg', .95).split(',')[1];
      }, 1 / fps);
      const frame = Buffer.from(jpeg, 'base64');
      frames.push(frame);
      if ([0, 60, 90, 120, 209].includes(i)) {
        await writeFile(`.build/hall-${view.name}-${i}.jpg`, frame);
      }
    }

    const path = `reports/hall-${view.name}.mp4`;
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', 'pipe:0',
      '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart', path], { input: Buffer.concat(frames) });
    console.log(path);
  }
}, { width: 1280, height: 720 });
