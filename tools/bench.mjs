import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { parseArgs } from 'node:util';
import { withScene } from './browser.mjs';

const scenarios = ['single', 'finale', 'collapse'];
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { balanced: { type: 'boolean' }, quick: { type: 'boolean' }, slow: { type: 'boolean' } },
});
if (positionals.length > 1 || (positionals.length && !scenarios.includes(positionals[0]))) {
  throw Error('Aufruf: npm run bench -- [single|finale|collapse] [--quick] [--slow] [--balanced]');
}

function command(file, ...args) {
  try {
    return execFileSync(file, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

const status = command('git', 'status', '--porcelain');
const cpus = os.cpus();
const host = {
  commit: command('git', 'rev-parse', 'HEAD'),
  dirty: status === null ? null : status.length > 0,
  platform: process.platform,
  os: process.platform === 'darwin' ? `macOS ${command('sw_vers', '-productVersion') ?? '?'}` : os.version(),
  kernel: os.release(),
  arch: os.arch(),
  cpu: cpus[0]?.model ?? null,
  logicalCores: cpus.length,
  ramBytes: os.totalmem(),
  node: process.version,
};

await mkdir('reports', { recursive: true });
for (const scenario of positionals.length ? positionals : scenarios) {
  const options = {
    scenario,
    quality: values.balanced ? 'balanced' : 'high',
    warmup: values.quick ? 0.3 : 15,
    seconds: values.quick ? 5.5 : 60,
    slowMs: values.slow ? 38 : 0,
  };
  const path = `reports/${scenario}${values.balanced ? '-balanced' : ''}.json`;
  console.log(`Starte ${scenario} (${options.warmup} s Aufwärmzeit, ${options.seconds} s Messung)`);
  const report = await withScene(async (page, browser) => {
    await page.click('#fire');
    await page.evaluate(async () => {
      const sound=window.firework.sound;
      if(!sound.context) throw Error('Audio konnte nicht gestartet werden');
      await sound.context.resume();
    });
    return {
      ...host, timestamp: new Date().toISOString(), chromium: browser.version(), ...options,
      ...await page.evaluate(config => window.firework.benchmark(config), options),
    };
  }, { width: 1920, height: 1080, uncapped: true });
  const json = JSON.stringify(report, null, 2);
  await writeFile(path, json + '\n');
  console.log(path, json);
}
