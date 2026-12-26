import assert from 'node:assert/strict';
import { buffer } from 'node:stream/consumers';
import { withScene } from '../tools/browser.mjs';

await withScene(async page => {
  const show = () => page.evaluate(() => window.firework.editor.show);
  const stored = () => page.evaluate(() => localStorage.getItem('firework.show.v1'));
  const mode = () => page.evaluate(() => window.firework.director.mode);
  const file = buffer => ({ name: 'test.json', mimeType: 'application/json', buffer });

  await page.keyboard.press('7');
  await page.keyboard.press('h');
  await page.keyboard.down('w');
  await page.keyboard.press('l');
  await page.keyboard.up('w');
  assert.equal(await page.evaluate(()=>window.firework.rig.keys.size),0);
  assert.ok(await page.isVisible('#showEditor'));
  const editedEvents=()=>page.evaluate(()=>window.firework.editor.edited);
  assert.equal(await editedEvents(),false);
  await page.click('#cueCopy');
  assert.equal(await editedEvents(),true);
  await page.click('#showUndo');
  assert.equal(await editedEvents(),false);
  const example = await show();
  assert.ok(example.events.reduce((sum, e) => sum + (e.salvo ? 5 : 1), 0) >= 30);
  assert.equal(new Set(example.events.map(e => e.pad)).size, 3);
  assert.ok(new Set(example.events.map(e => e.tick)).size < example.events.length);
  await page.click('#showNew');
  assert.deepEqual((await show()).events, []);

  await page.selectOption('#showWind', '-1');
  await page.setChecked('#showDamage', false);
  await page.fill('#showSeed', '1007');
  await page.locator('#showSeed').blur();
  await page.fill('#cueTime', '0.5');
  await page.selectOption('#cuePad', '1');
  await page.selectOption('#cueType', '2');
  await page.selectOption('#cueSize', '2');
  await page.fill('#cueX', '3');
  await page.fill('#cueY', '13');
  await page.setChecked('#cueSalvo', false);
  await page.click('#cueAdd');
  const first = { tick: 60, type: 2, size: 2, pad: 1, x: 3, y: 13, salvo: false };
  assert.deepEqual(await show(), { version: 1, wind: -1, damage: false, seed: 1007, events: [first] });

  await page.click('[data-event="0"]');
  await page.click('#cueCopy');
  assert.equal((await show()).events.length, 2);
  await page.click('[data-event="1"]');
  await page.fill('#cueTime', '1.5');
  await page.selectOption('#cuePad', '2');
  await page.fill('#cueX', '-9');
  await page.setChecked('#cueSalvo', true);
  await page.click('#cueApply');
  const edited = await show();
  assert.deepEqual(edited.events, [first, { ...first, tick: 180, pad: 2, x: -9, salvo: true }]);
  await page.click('[data-event="0"]');
  await page.click('#cueRemove');
  assert.deepEqual((await show()).events, [edited.events[1]]);
  await page.click('#showUndo');
  assert.deepEqual(await show(), edited);

  await page.click('#showSave');
  const saved = await stored();
  assert.ok(saved);
  await page.click('#showExample');
  assert.deepEqual(await show(), example);
  await page.click('#showLoad');
  assert.deepEqual(await show(), edited);
  const download = page.waitForEvent('download');
  await page.click('#showExport');
  const exported = await buffer(await (await download).createReadStream());
  assert.deepEqual(JSON.parse(exported.toString()), edited);

  // Distinct unsaved edits must survive both a syntax error and an unknown format.
  for (const data of ['{"events":[', JSON.stringify({ ...edited, version: 999 })]) {
    await page.click('[data-event="0"]');
    await page.click('#cueRemove');
    const unsaved = await show();
    assert.deepEqual(unsaved.events, [edited.events[1]]);
    const previous = await page.textContent('#showMessage');
    await page.setInputFiles('#showImport', file(Buffer.from(data)));
    await page.waitForFunction(old => {
      const message = document.querySelector('#showMessage').textContent;
      return message.trim() && message !== old;
    }, previous);
    assert.ok(await page.isVisible('#showMessage'));
    assert.deepEqual(await show(), unsaved);
    assert.equal(await stored(), saved);
    await page.setInputFiles('#showImport', file(exported));
    await page.waitForFunction(() => window.firework.editor.show.events.length === 2);
    assert.deepEqual(await show(), edited);
  }

  const advance = seconds => page.evaluate(dt => {
    const f = window.firework;
    f.frame(dt);
    return f.flight.active.map(r => [r.startTick, r.type, r.seed, r.target.toArray()]);
  }, seconds);
  await page.click('#showPlay');
  assert.equal(await mode(), 'show');
  assert.equal(await page.isVisible('#showEditor'), false);
  const run = await advance(.75);
  assert.equal(run.length, 1);
  assert.deepEqual(run[0].slice(0, 2), [60, 2]);
  assert.equal((await advance(1.75)).length, 6);
  await page.click('#restartShow');
  assert.equal(await mode(), 'show');
  assert.deepEqual(await advance(.75), run);
  await page.click('#stopShow');
  assert.equal(await mode(), 'free');
  assert.deepEqual(await advance(2), []);
  await page.click('#editor');
  assert.deepEqual(await show(), edited);
  await page.click('#showClose');
  assert.equal(await page.isVisible('#showEditor'), false);
  console.log('Show bearbeiten, sichern, importieren, abspielen und neu starten OK');
}, { width: 960, height: 640 });
