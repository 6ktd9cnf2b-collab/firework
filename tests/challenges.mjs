import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';

await withScene(async page => {
  const selection = () => page.evaluate(() => {
    const f = window.firework;
    return { size: f.ui.state.size, wind: f.settings.wind };
  });
  const queued = () => page.evaluate(() => {
    const { active, pending } = window.firework.flight;
    return active.length + pending.length;
  });
  const progress = () => page.locator('#goalProgress').innerText();

  // Restore a non-default free-play selection even after the giant shot in Domino.
  await page.click('#more');
  await page.keyboard.press('v');
  const original = await selection();
  const cases = [
    { name: 'Gleichklang', budget: 5, shots: 3, seconds: 2, won: true },
    { name: 'Farbenmeer', budget: 8, shots: 8, seconds: 10, won: false },
    { name: 'Domino', budget: 2, shots: 1, seconds: 10, won: true },
  ];

  for (const [index, goal] of cases.entries()) {
    await page.click('#challenges');
    assert.ok(await page.isVisible('#goalDialog'));
    await page.click(`#goalDialog [data-goal="${index}"]`);
    assert.ok(await page.isVisible('#goalStatus'));
    assert.ok(await page.isDisabled('#finale'));
    assert.equal(await page.isVisible('#goalResult'), false);
    const fresh = await progress();
    assert.ok(fresh.includes(`0/${goal.budget} Starts`), goal.name + ' Startbudget');

    // Neither the shortcut nor the button may bypass the launch budget.
    await page.keyboard.press('g');
    await page.evaluate(() => document.querySelector('#finale').click());
    assert.equal(await queued(), 0);
    assert.equal(await progress(), fresh);
    if (goal.name === 'Domino') {
      await page.keyboard.press('2');
      await page.click('#more');
      assert.equal((await selection()).size, 3);
    } else {
      await page.keyboard.press('1');
    }
    // The test build advances only via frame(). Equal launch ticks are intentional.
    for (let i = 0; i < goal.shots; i++) await page.click('#fire');
    if (goal.shots === goal.budget) {
      await page.evaluate(() => document.querySelector('#fire').click());
    }
    assert.equal(await queued(), goal.shots);
    await page.evaluate(seconds => window.firework.frame(seconds), goal.seconds);
    assert.ok((await progress()).includes(`${goal.shots}/${goal.budget} Starts`));
    assert.ok(await page.isVisible('#goalResult'));
    assert.equal(await page.getAttribute('#goalResult', 'data-won'), String(goal.won), goal.name);
    assert.ok((await page.innerText('#goalResult')).trim());
    if (goal.name === 'Domino') {
      const hits = await page.evaluate(() => new Set(window.firework.reactions.history.map(hit => hit.id)).size);
      assert.ok(hits >= 6);
    }

    assert.ok(await page.isVisible('#goalRetry'));
    const reset = await page.evaluate(() => {
      const f = window.firework;
      const start = performance.now();
      document.querySelector('#goalRetry').click();
      const ms = performance.now() - start;
      f.frame(0);
      return {
        ms, buildings: f.buildings.map(b => b.damage.state),
        remaining: f.reactions.history.length + f.reactions.moving + f.reactions.effects.count +
          f.smoke.count + f.sparks.stats.blooms + f.sound.voices.size,
      };
    });
    assert.ok(reset.ms < 2000, goal.name + ' Neustart in ' + reset.ms + ' ms');
    assert.deepEqual(reset.buildings, ['intact', 'intact']);
    assert.equal(reset.remaining, 0);
    assert.equal(await queued(), 0);
    assert.equal(await progress(), fresh);
    assert.equal(await page.isVisible('#goalResult'), false);
    if(index===1){
      for(let type=0;type<6;type++){
        await page.click('#choose');
        await page.click('[data-type="'+type+'"]');
        await page.click('#fire');
      }
      await page.evaluate(()=>window.firework.frame(3));
      assert.equal(await page.getAttribute('#goalResult','data-won'),'true');
    } else {
      await page.click('#fire');
      assert.equal(await queued(), 1);
    }
    await page.click('#goalExit');
    assert.equal(await page.evaluate(() => window.firework.director.mode), 'free');
    assert.equal(await page.isVisible('#goalStatus'), false);
    assert.equal(await queued(), 0);
    assert.deepEqual(await selection(), original);
    assert.ok(await page.isEnabled('#finale'));
    console.log(goal.name, goal.won ? 'erfüllt' : 'verfehlt', 'Neustart', reset.ms, 'ms');
  }
  await page.click('#finale');
  assert.equal(await queued(), 25);
}, { width: 960, height: 640 });
