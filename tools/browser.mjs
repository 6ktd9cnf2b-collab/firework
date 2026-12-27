import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';

export const buildURL = pathToFileURL('dist/Firework.html').href;
export async function withScene(run, { width=1280, height=720, test=true, uncapped=false, hasTouch=false } = {}) {
  const args = [];
  if (uncapped) args.push('--enable-precise-memory-info','--disable-frame-rate-limit','--disable-gpu-vsync');
  // Hosted Windows runners can lose their system audio endpoint during a
  // replay. Keep the Web Audio graph and clock running on a silent output.
  if (process.env.CI) args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-audio-output');
  else if (process.platform === 'darwin') args.push('--use-angle=metal');
  const browser = await chromium.launch({ channel:'chromium', args });
  try {
    await mkdir('.build',{recursive:true});
    const page = await browser.newPage({ viewport: {width,height}, deviceScaleFactor:1, hasTouch });
    // A cold SwiftShader load recompiles the scene shaders on the hosted CPU.
    // Keep input, rendering and simulation assertions at their original limits.
    if (process.env.CI) page.setDefaultNavigationTimeout(120000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => { if(m.type()==='error') errors.push(m.text()); });
    await page.route(/^https?:/, route => {
      errors.push('Externer Abruf: ' + route.request().url());
      return route.abort();
    });
    await page.goto(buildURL + (test?'?test':''));
    if (errors.length) throw Error(errors.join('\n'));
    const result = await run(page, browser);
    if (errors.length) throw Error(errors.join('\n'));
    return result;
  } finally {
    await browser.close();
  }
}
