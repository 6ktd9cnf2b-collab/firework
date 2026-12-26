import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';

await withScene(async page => {
  const editor = () => page.evaluate(() => window.firework.editor.show);
  const advance = seconds => page.evaluate(dt => {
    const f = window.firework;
    const before = f.flight.tick;
    f.frame(dt);
    return f.flight.tick - before;
  }, seconds);
  const damage = () => page.evaluate(() => {
    const f = window.firework;
    return {
      buildings: f.buildings.map(({ damage }) => ({
        state: damage.state,
        loose: damage.blocks.flatMap((b, i) => b.loose ? [i] : []),
      })),
      broken: f.reactions.objects.filter(o => o.broken).map(o => o.id),
    };
  });
  await page.evaluate(() => {
    const f = window.firework;
    f.events.addEventListener('burst', ({ detail: r }) => {
      window.trace?.push([f.flight.tick - window.baseTick, 'burst', r.type, r.size,
        r.seed, r.wind, r.origin.toArray(), r.pos.toArray()]);
    });
    f.events.addEventListener('impact', ({ detail: hit }) => {
      window.trace?.push([f.flight.tick - window.baseTick, 'impact', hit.id, hit.source, hit.depth]);
    });
  });
  const begin = () => page.evaluate(() => {
    window.baseTick = window.firework.flight.tick;
    window.trace = [];
    return window.firework.director.mode;
  });
  const stop = async () => {
    await page.click('#stopShow');
    const state = await page.evaluate(() => {
      const { director, sound, flight } = window.firework;
      return [director.mode, sound.voices.size, flight.active.length, flight.pending.length];
    });
    assert.deepEqual(state, ['free', 0, 0, 0]);
  };

  async function checkReplays(label, seconds, expectedBursts) {
    const source = await editor();
    const original = await damage();
    const mode = await begin();
    await advance(seconds);
    const expected = await page.evaluate(() => window.trace);
    const final = await damage();
    assert.equal(expected.filter(e => e[1] === 'burst').length, expectedBursts);
    assert.ok(expected.some(e => e[1] === 'impact'));
    if (mode === 'show') await stop();

    const cameras = new Set();
    for (let run = 0; run < 3; run++) {
      if (run === 1) await page.keyboard.press('j');
      else await page.click('#replay');
      assert.equal(await begin(), 'replay');
      assert.deepEqual(await damage(), original, label + ' Ausgangszustand');
      for (let i = 0; i < run; i++) await page.keyboard.press('c');
      cameras.add(await page.evaluate(() => window.firework.rig.mode));
      if (run === 0) {
        await page.keyboard.press('p');
        assert.equal(await advance(.5), 0);
        await page.keyboard.press('h');
        assert.equal(await page.isVisible('#stopShow'), false);
        await page.keyboard.press('h');
        assert.equal(await page.isVisible('#stopShow'), true);
        await page.keyboard.press('p');
        await page.click('#speed');
        assert.equal(await advance(8), 240, 'Viertelgeschwindigkeit');
        await page.click('#speed');
        assert.equal(await advance(.75), 90, 'Normalgeschwindigkeit');
      }
      await advance(seconds - (run === 0 ? 2.75 : 0));
      const actual = await page.evaluate(() => window.trace);
      assert.equal(actual.length, expected.length, label + ' Ereigniszahl');
      for (const [i, [tick, ...event]] of actual.entries()) {
        assert.deepEqual(event, expected[i].slice(1), label + ' Reihenfolge');
        assert.ok(Math.abs(tick - expected[i][0]) <= 1, label + ' Zeitpunkt ' + i);
      }
      assert.deepEqual(await damage(), final, label + ' Endzustand');
      await stop();
      assert.deepEqual(await editor(), source, label + ' Editorinhalt');
    }
    assert.deepEqual(cameras, new Set(['overview', 'follow', 'free']));
    console.log(label, expected.length, 'Ereignisse in drei Wiederholungen reproduziert');
  }

  // Only the subsequent finale belongs to the replay. Its initial state must
  // include the damage from this earlier launch, without replaying the launch.
  await page.evaluate(() => {
    const f = window.firework;
    f.ui.state.size = 1;
    f.ui.state.target.set(9, 7, 1.8);
    f.ui.fire();
    f.frame(10);
  });
  const prior = await damage();
  assert.equal(prior.buildings[0].state, 'partial');
  assert.ok(prior.broken.length > 0);
  await page.click('#finale');
  assert.deepEqual(await damage(), prior);
  await checkReplays('Freies Finale', 10, 25);

  await page.click('#editor');
  await page.click('#showExample');
  await page.selectOption('#showWind', '-1');
  await page.fill('#showSeed', '9321');
  await page.locator('#showSeed').blur();
  const show = await editor();
  await page.click('#showPlay');
  await checkReplays('Show', 26, show.events.reduce((n, cue) => n + (cue.salvo ? 5 : 1), 0));
  assert.deepEqual(await editor(), show);
}, { width: 800, height: 550 });
