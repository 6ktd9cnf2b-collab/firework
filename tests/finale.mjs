import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';
await withScene(async page=>{
  await page.keyboard.press('g');
  const stats=await page.evaluate(()=>{
    const f=window.firework;
    const queued=()=>f.flight.pending.length+f.flight.active.length;
    const started=queued();
    document.querySelector('#finale').click();
    const limited=queued();
    f.frame(2.4);
    return {started,limited,blooms:f.sparks.stats.blooms,moving:f.buildings.map(b=>b.damage.moving)};
  });
  assert.equal(stats.started,25);
  assert.equal(stats.limited,25);
  assert.equal(stats.blooms,25);
  assert.ok(stats.moving.every(n=>n>0));
  await page.keyboard.press('r');
  await page.keyboard.press('x');
  await page.click('#finale');
  const state=await page.evaluate(()=>{
    const f=window.firework;
    f.frame(2.4);
    return [f.sparks.stats.blooms,f.reactions.history.length,...f.buildings.map(b=>b.damage.state)];
  });
  assert.deepEqual(state,[25,0,'intact','intact']);
  console.log('Finale with keyboard, button, capacity and show mode passed');
},{width:800,height:450});
