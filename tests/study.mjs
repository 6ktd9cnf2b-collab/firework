import assert from 'node:assert/strict';
import { buffer } from 'node:stream/consumers';
import { buildURL, withScene } from '../tools/browser.mjs';

await withScene(async page => {
  // Start with the normal build. Adding the query as well as the hash forces
  // a fresh boot, so opt-in is evaluated exactly as on opening a shared link.
  assert.equal(await page.locator('#studyDialog, #studyEnd').count(), 0);
  await page.goto(buildURL + '?test#spieltest');
  assert.ok(await page.isVisible('#studyDialog'));
  const before = await page.evaluate(() => performance.now());
  await page.click('#studyStart');
  assert.equal(await page.isVisible('#studyDialog'), false);

  const advance = seconds => page.evaluate(dt => window.firework.frame(dt), seconds);
  await page.keyboard.press('2');
  await advance(0);
  await page.click('#more');
  await advance(0);
  await page.click('#fire');
  assert.deepEqual(await page.evaluate(() => window.firework.flight.active.map(r => [r.type, r.size])), [[1, 3]]);
  await advance(8);
  const buildings = () => page.evaluate(() => window.firework.buildings.map(b => b.damage.state));
  assert.ok((await buildings()).includes('ruin'));
  await page.click('#reset');
  await advance(0);
  assert.deepEqual(await buildings(), ['intact', 'intact']);

  await page.click('#editor');
  await page.click('#showNew');
  for (const [time, type] of [['0', '0'], ['1', '2']]) {
    await page.fill('#cueTime', time);
    await page.selectOption('#cueType', type);
    await page.click('#cueAdd');
  }
  await page.click('#showPlay');
  await advance(1.2);
  assert.deepEqual(await page.evaluate(() => {
    const f = window.firework;
    return [f.director.mode, ...f.flight.active.map(r => r.type)];
  }), ['show', 0, 2]);
  await advance(7);
  await page.click('#studyEnd');
  const elapsed = Math.ceil(await page.evaluate(start => performance.now() - start, before)) / 1000;
  assert.ok(await page.isVisible('#studyForm'));

  const answers = {
    assisted: true, help: 'Testhinweis zur Leertaste', repeats: 2, fun: 4, clarity: 3,
    favorite: 'Testfall mit Einsturz', friction: 'Testfall im Showeditor', category: 'editor',
  };
  const field = name => page.locator(`#studyForm [name="${name}"]`);
  await field('assisted').check();
  for (const key of ['help', 'repeats', 'favorite', 'friction']) await field(key).fill(String(answers[key]));
  for (const key of ['fun', 'clarity', 'category']) await field(key).selectOption(String(answers[key]));
  const pending = page.waitForEvent('download');
  await page.click('#studyExport');
  const data = await buffer(await (await pending).createReadStream());
  const report = JSON.parse(data.toString());

  // Validate an exact allowlist. No identifiers, raw events or device details.
  const expected = { version: 1, phase: 'first', ...answers };
  let prior = 0;
  for (const key of ['variant', 'size', 'firstLaunch', 'large', 'damage', 'collapse', 'reset', 'show']) {
    assert.ok(Number.isFinite(report[key]) && report[key] >= prior && report[key] <= elapsed,
      'Ungültige Zeit in Sekunden für ' + key);
    prior = report[key];
    expected[key] = report[key];
  }
  assert.deepEqual(report, expected);
  console.log('Freiwilliger Spieltest mit zwei eigenen Showeinträgen und geprüftem JSON-Export');
}, { width: 960, height: 640, test: false });
