import { withScene } from '../tools/browser.mjs';
import assert from 'node:assert/strict';

await withScene(async page=>{
  await page.click('#choose');
  assert.equal(await page.locator('[data-type]').count(),12);
  await page.click('[data-type="11"]');
  assert.equal(await page.evaluate(()=>window.firework.ui.state.type),11);
  const result=await page.evaluate(()=>{
    const f=window.firework, gl=f.renderer.getContext();
    const pix=new Uint8Array(4*gl.drawingBufferWidth*gl.drawingBufferHeight);
    const read=()=>gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pix);
    f.ui.state.damage=false;
    const visible=[];
    let events=0;
    f.events.addEventListener('burst',()=>events++);
    for(let i=0;i<12;i++){
      f.reset();
      f.frame(2.4);
      read();
      const base=pix.slice();
      f.reset();
      f.flight.launch({type:i,size:2});
      f.frame(2.4);
      read();
      let changed=0;
      for(let n=pix.length/2;n<pix.length;n+=4) {
        if(Math.max(pix[n]-base[n],pix[n+1]-base[n+1],pix[n+2]-base[n+2])>38) changed++;
      }
      visible.push(changed);
      f.frame(5);
      if(f.flight.active.length || f.sparks.stats.blooms) throw Error('Effekt läuft weiter: '+i);
    }
    f.reset();
    for(let type=0; type<12; type++) f.flight.launch({type,delay:type*.04,size:1});
    f.frame(2.32);
    const mixed=f.sparks.stats.blooms;
    f.frame(6);
    return {visible,mixed,events,remaining:f.flight.active.length+f.flight.pending.length};
  });
  assert.equal(result.events,24);
  assert.equal(result.mixed,12);
  assert.equal(result.remaining,0);
  assert.ok(result.visible.every(n=>n>80),JSON.stringify(result.visible));
  console.log('Rendered brighter sky pixels, 12 variants',result.visible);
},{width:800,height:450});
