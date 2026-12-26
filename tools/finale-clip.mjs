import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { withScene } from './browser.mjs';

const fps = 30, seconds = 7.5, rate = 24000;
const frames = [], audio = [];
const stills = new Set([65, 75, 92, 110, 150]);
await mkdir('reports', { recursive: true });

for (const view of ['ground', 'overview']) {
  await withScene(async page => {
    await page.keyboard.press('h');
    await page.evaluate(({ seconds, rate }) => {
      const f = window.firework;
      f.reset();
      f.rig.setMode('free');
      f.ui.state.damage = true;
      const ctx = new OfflineAudioContext(2, seconds * rate, rate);
      window.AudioContext = class { constructor() { return ctx; } };
      window.movieTime = 0;
      f.sound.now = () => window.movieTime;
      f.sound.unlock();
      if (f.sound.context !== ctx) throw Error('Offline-Audio nicht verfügbar');
    }, { seconds, rate });

    for (let i = 0; i < fps * seconds; i++) {
      const jpeg = await page.evaluate(({ view, i, fps, seconds }) => {
        const f = window.firework;
        const t = window.movieTime = i / fps;
        const travel = .5 - .5 * Math.cos(Math.PI * t / seconds);
        const lift = Math.exp(-((t - 2.65) ** 2) / 2.4);
        if (view === 'ground') {
          f.camera.position.set(-7 + 6 * travel, 1.7, 48 - 5 * travel);
          f.camera.lookAt(-2, 8 + 5.2 * lift - 3 * travel, -2);
        } else {
          f.camera.position.set(13 - 9 * travel, 22 + 2 * travel, 48 - 5 * travel);
          f.camera.lookAt(-1, 8 + 5.8 * lift - 4 * travel, -1);
        }

        // OfflineAudioContext sends ended events only when rendering the mix.
        // Free expired voice slots now without disconnecting the recorded nodes.
        for (const voice of f.sound.voices) {
          const end = voice.start + voice.source.buffer.duration / voice.source.playbackRate.value;
          if (end <= t) f.sound.voices.delete(voice);
        }
        // Move the camera alone for nine frames. Both takes start on tick zero.
        if (i === 9) f.finale();
        f.frame(i <= 9 ? 0 : 1 / fps);
        return f.renderer.domElement.toDataURL('image/jpeg', .95).split(',')[1];
      }, { view, i, fps, seconds });
      const frame = Buffer.from(jpeg, 'base64');
      frames.push(frame);
      if (stills.has(i)) await writeFile(`.build/finale-${view}-${i}.jpg`, frame);
    }

    const pcm = await page.evaluate(async () => {
      const mix = await window.firework.sound.context.startRendering();
      const left = mix.getChannelData(0), right = mix.getChannelData(1);
      const stereo = new Float32Array(2 * mix.length);
      for (let i = 0; i < mix.length; i++) {
        stereo[2 * i] = left[i];
        stereo[2 * i + 1] = right[i];
      }
      if (!stereo.some(v => Math.abs(v) > .001)) throw Error('Stumme Tonspur');
      const bytes = new Uint8Array(stereo.buffer);
      let raw = '';
      for (let i = 0; i < bytes.length; i += 32000) {
        raw += String.fromCharCode(...bytes.subarray(i, i + 32000));
      }
      return btoa(raw);
    });
    audio.push(Buffer.from(pcm, 'base64'));
    console.log(view, fps * seconds, 'Bilder mit Spielton');
  }, { width: 1280, height: 720 });
}

// Concatenate before encoding to avoid an AAC delay at the camera cut.
await writeFile('.build/finale.pcm', Buffer.concat(audio));
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', 'pipe:0',
  '-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', '.build/finale.pcm',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', 'reports/Finale.mp4'],
{ input: Buffer.concat(frames) });
console.log('reports/Finale.mp4');
