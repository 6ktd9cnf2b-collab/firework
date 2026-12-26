import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';

await withScene(async page=>{
  const advance=dt=>page.evaluate(delta=>window.firework.frame(delta),dt);
  const selection=()=>page.evaluate(()=>{
    const {type,size,salvo,target}=window.firework.ui.state;
    return [type,size,salvo,target.toArray()];
  });
  const start=await selection();
  await page.keyboard.press('v');
  await page.keyboard.press('m');
  await page.click('#editor');
  await page.selectOption('#showWind','0');
  await page.click('#showPlay');
  await advance(.1);
  await page.keyboard.press('p');
  const frozen=await page.evaluate(()=>{
    const f=window.firework;
    return {tick:f.flight.tick,frame:f.renderer.info.render.frame};
  });
  await page.setViewportSize({width:860,height:540});
  await page.waitForFunction(()=>window.firework.renderer.domElement.width===860);
  await advance(1);
  assert.deepEqual(await page.evaluate(reference=>{
    const f=window.firework;
    return [f.flight.tick,f.renderer.info.render.frame>reference];
  },frozen.frame),[frozen.tick,true],'Pausenbild nach Fensterwechsel neu zeichnen');
  await page.keyboard.press('m');
  await page.click('#resume');
  await advance(.8);
  assert.ok(await page.evaluate(()=>window.firework.sound.voices.size>0),'Ton nach stummem Start');
  await page.waitForFunction(()=>{
    const {context}=window.firework.sound;
    return context.state==='running' && context.currentTime>.05;
  });
  for(const mode of ['show','replay']){
    if(mode==='replay') await page.click('#replay');
    await page.keyboard.press('2');
    await page.keyboard.press('b');
    await page.keyboard.press('NumpadAdd');
    await page.mouse.click(230,320);
    assert.deepEqual(await selection(),start,'Freie Auswahl während '+mode);
  }
  await page.click('#settings');
  await page.click('#resetPreferences');
  assert.equal(await page.evaluate(()=>window.firework.settings.wind),0);
  await page.keyboard.press('Escape');
  await page.click('#stopShow');
  assert.equal(await page.evaluate(()=>window.firework.settings.wind),1);
  await page.keyboard.press('h');
  await page.keyboard.press('z');
  assert.ok(await page.isVisible('#goalDialog'));
  await page.keyboard.press('Escape');
  await page.click('#fire');
  await advance(.9);
  await page.keyboard.press('v');
  await page.keyboard.press('x');
  await advance(.8);
  await page.keyboard.press('x');
  await page.keyboard.press('2');
  await page.click('#fire');
  await advance(6);
  const signature=()=>page.evaluate(()=>{
    const f=window.firework;
    return [f.settings.wind,f.ui.state.damage,f.reactions.history,
      f.buildings.map(b=>b.damage.snapshot())];
  });
  const original=await signature();
  await page.click('#replay');
  await advance(7.7);
  assert.deepEqual(await signature(),original,'Wind- und Schadenswechsel in der Wiederholung');
  console.log('Pause, Größenwechsel, Ton, verborgene Eingaben und Wiederholung geprüft');
},{width:960,height:600});
