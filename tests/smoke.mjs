import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';

await withScene(async page => {
  const state = await page.evaluate(() => {
    const f = window.firework;
    for(let i=0; i<6; i++) f.frame(1/60);
    const t = f.time;
    const gl = f.renderer.getContext();
    const pixels = new Uint8Array(4*gl.drawingBufferHeight);
    gl.readPixels(gl.drawingBufferWidth/2,0,1,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const colors = new Set(new Uint32Array(pixels.buffer));
    f.reset();
    return { t, reset:f.time, pieces:f.house.pieces.length,
      error:gl.getError(), colors:colors.size, lost:gl.isContextLost() };
  });
  assert.ok(state.t > .08 && state.reset===0);
  assert.equal(state.pieces,18);
  assert.ok(state.colors>12, 'Leeres Bild');
  assert.equal(state.error,0);
  assert.equal(state.lost,false);
  await page.screenshot({path:'.build/smoke.png'});
  console.log('Offline-Start, Szenenaufbau, Bild und Reset OK',state);
});

await withScene(async page => {
  const result = await page.evaluate(()=>{
    const f = window.firework;
    let bursts = 0;
    f.events.addEventListener('burst',()=>bursts++);
    f.flight.launch();
    f.flight.launch({type:1,size:2});
    f.frame(.5);
    const tails = f.sparks.stats.particles;
    f.frame(1.7);
    const active = {...f.sparks.stats};
    f.frame(4);
    return {tails,bursts,active,after:f.sparks.stats};
  });
  assert.equal(result.bursts,2);
  assert.equal(result.active.blooms,2);
  assert.ok(result.tails>0 && result.active.particles>result.tails && result.active.lights===2);
  assert.deepEqual(result.after,{particles:0,lights:0,blooms:0});
  console.log('Both effects rendered and expired');
});

await withScene(async page => {
  await page.keyboard.press('2');
  await page.click('#more');
  await page.mouse.click(755,430);
  await page.click('#camera');
  await page.click('#salvo');
  await page.keyboard.press('Space');
  const before = await page.evaluate(() => {
    const {flight, frame, rig, ui} = window.firework;
    frame(.31);
    return [flight.active.length,flight.pending.length,rig.mode,ui.state.size,ui.state.target.y];
  });
  assert.deepEqual(before.slice(0,4),[2,3,'follow',3]);
  assert.ok(before[4]<9 && before[4]>3);
  await page.keyboard.press('r');
  const after = await page.evaluate(() => {
    const {flight,frame,rig,ui} = window.firework;
    frame(1);
    return [flight.active.length,flight.pending.length,rig.mode,ui.state.size,ui.state.type,ui.state.salvo];
  });
  assert.deepEqual(after,[0,0,'overview',3,1,true]);
  await page.keyboard.press('h');
  assert.equal(await page.isVisible('#fire'),false);
  await page.keyboard.press('h');
  assert.equal(await page.isVisible('#fire'),true);
  console.log('UI, launch queue, follow, aim and reset OK');
});

await withScene(async page=>{
  await page.click('#damage');
  await page.keyboard.press('2');
  await page.click('#more');
  await page.click('#fire');
  const first = await page.evaluate(()=>{
    const f=window.firework;
    f.frame(2.4);
    return [f.ui.state.size,f.buildings[0].damage.broken,f.sparks.stats.blooms];
  });
  assert.deepEqual(first,[3,0,1]);
  await page.keyboard.press('x');
  await page.click('#fire');
  const last = await page.evaluate(()=>{
    const f=window.firework;
    f.frame(4.5);
    const broken=f.buildings[0].damage.broken;
    f.reset();
    return [broken,f.buildings[0].damage.broken,f.buildings[0].motes];
  });
  assert.deepEqual(last,[18,0,0]);
  console.log('Show mode, full collapse and recovery OK');
});

await withScene(async page=>{
  // Exercise the shipped entry point too, including the first animation loop.
  assert.equal(await page.evaluate(()=>window.firework===undefined),true);
  assert.equal(await page.isVisible('#error'),false);
  // Read the canvas in the same animation callback as the game.
  // This avoids a separate full-window capture on software-rendered CI hosts.
  const changed=await page.evaluate(async()=>{
    const gl=document.querySelector('#view').getContext('webgl2');
    const capture=()=>new Promise(resolve=>requestAnimationFrame(()=>{
      const sample=new Uint8Array(4*gl.drawingBufferWidth*gl.drawingBufferHeight);
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,sample);
      resolve(sample);
    }));
    const first=await capture();
    document.querySelector('#fire').click();
    await capture();
    const next=await capture();
    return next.some((v,i)=>Math.abs(v-first[i])>5);
  });
  assert.equal(changed,true);
  assert.equal(await page.isVisible('#error'),false);
  console.log('Normal startup, first launch and live render loop OK');
},{test:false,width:960,height:540});
